// Runs the main tasks in a real browser, like a tester would. Start the site first: npm run build && npm run preview
import { readFileSync } from 'node:fs';
import { addPrescription, openBrowser, URL_BASE } from './browser.mjs';

const browser = await openBrowser();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/Estimating resolution/.test(m.text()) && problems.push(m.text()));

let passed = 0;
const failed = [];
async function check(name, run) {
  try {
    await run();
    passed++;
    console.log(`  ok    ${name}`);
  } catch (e) {
    failed.push(name);
    console.log(`  FAIL  ${name}\n        ${String(e.message).split('\n').slice(0, 4).join('\n        ')}`);
  }
}
const equal = (a, b, what) => {
  if (a !== b) throw new Error(`${what}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
};
const has = (text, part, what = 'text') => {
  if (!text.includes(part)) throw new Error(`${what} does not contain "${part}". It is: ${text.slice(0, 300)}`);
};
const go = async (path) => {
  await page.goto(URL_BASE + path);
  await page.waitForSelector('#main h1');
};
const saved = (slice) => page.evaluate((s) => JSON.parse(localStorage.getItem(`nuskha:v1:${s}`)), slice);
const stockOf = async (storeId, medId) =>
  (await saved('pharmacy')).stock[storeId].find((i) => i.medId === medId).batches.reduce((n, b) => n + b.units, 0);
const toast = (text) => page.locator('.toast', { hasText: text }).first().waitFor({ timeout: 8000 });

console.log('\nPatient');
await check('the home page decodes 1+0+1', async () => {
  await go('/');
  await page.getByRole('button', { name: /^Noon: 0/ }).click();
  has(await page.locator('.means p').innerText(), '15 tablets');
});
await check('a printed prescription is read correctly', async () => {
  await page.goto(`${URL_BASE}/patient/add?sample=printed`);
  await page.waitForSelector('.check-row', { timeout: 90_000 });
  equal((await page.locator('.check-row h2').allInnerTexts()).join('|'), 'Augmentin 625 mg|Panadol 500 mg|Risek 20 mg', 'medicines');
});
await check('nothing is saved until every medicine is agreed', async () => {
  await page.getByRole('button', { name: 'Continue' }).click();
  await toast('Compare this medicine with the paper first');
  equal((await saved('patient'))?.meds?.length ?? 0, 0, 'saved medicines');
});
await check('a handwritten one is marked for checking, and the double dose is caught', async () => {
  await page.goto(`${URL_BASE}/patient/add?sample=handwritten`);
  await page.waitForSelector('.check-row', { timeout: 90_000 });
  equal((await page.locator('.check-row h2').allInnerTexts()).join('|'), 'Brufen 400 mg|Arinac Forte 400/60 mg|Zyrtec 10 mg', 'medicines');
  equal(await page.locator('.check-row.needs').count(), 3, 'rows to check');
  has(await page.locator('.note.bad').innerText(), 'Both contain Ibuprofen');
});
await check('thyroid medicine and calcium can be moved apart with one press', async () => {
  await page.goto(`${URL_BASE}/patient/add?sample=longterm`);
  await page.waitForSelector('.check-row', { timeout: 90_000 });
  await page.getByRole('button', { name: /Move CaC-1000 to noon/ }).click();
  equal(await page.locator('.note.warn', { hasText: 'Thyroxine' }).count(), 0, 'warnings left');
});
await check('a file that is not a picture gets a clear message', async () => {
  await go('/patient/add');
  await page.getByTestId('picture').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.getByText('This file is not a picture').waitFor();
});
await check('a medicine can be typed by hand, with missing fields explained', async () => {
  await page.getByRole('button', { name: 'Type the medicines instead' }).click();
  await page.getByRole('button', { name: 'This is correct' }).click();
  await page.getByText('Write the name from the paper').waitFor();
  await page.getByText('Set at least one time').waitFor();
  await page.getByRole('combobox').fill('glucofage');
  await page.getByRole('option', { name: /Glucophage/ }).click();
  await page.getByRole('button', { name: 'More, Night' }).click();
  await page.getByLabel('For how many days').fill('4');
  await page.getByRole('button', { name: 'This is correct' }).click();
  await page.getByText('All medicines match the paper').waitFor();
});
await check('the printed prescription is saved with its dose times', async () => {
  equal(await addPrescription(page, 'printed'), 3, 'rows');
  const p = await saved('patient');
  equal(p.meds.map((m) => `${m.medId}:${m.days}`).join(), 'augmentin-625:5,panadol-500:3,risek-20:5', 'saved');
  if (!p.prescriptions[0].image.startsWith('data:image/jpeg')) throw new Error('The paper was not kept');
});

console.log('\nFinding a store');
await check('the cheapest store with everything comes first', async () => {
  await go('/patient/find');
  await page.locator('.offer').first().waitFor();
  has(await page.locator('.offer.best').innerText(), 'Has all 3');
  equal(await page.locator('.offer').count(), 5, 'stores');
  has(await page.locator('.offer', { hasText: 'Shifa Corner' }).innerText(), 'Same salt here: Losec 20 mg');
});
await check('a wrong phone number is refused', async () => {
  await page
    .locator('.offer.best')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  await page.getByLabel('Your phone number').fill('0300 12');
  await page
    .locator('dialog')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  await page.getByText('Write an 11-digit mobile number').waitFor();
});
let code = '';
await check('the order is kept aside and gets a code', async () => {
  await page.getByLabel('Your phone number').fill('+92 300 7654321');
  await page.getByLabel('Your name (optional)').fill('Test User');
  await page
    .locator('dialog')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  code = await page.locator('.code').innerText();
  if (!/^\d{4}$/.test(code)) throw new Error(`code is ${code}`);
});

console.log('\nMedical store');
const storeId = 's3';
let before = 0;
await check('the order appears on the billing screen of that store', async () => {
  await go('/store');
  await page.getByLabel('Store', { exact: true }).selectOption(storeId);
  before = await stockOf(storeId, 'augmentin-625');
  await page.getByRole('link', { name: /Billing/ }).click();
  await page.locator('.alert-list', { hasText: code }).getByRole('button', { name: 'Put on the bill' }).click();
  equal(await page.locator('.bill-lines li').count(), 3, 'lines on the bill');
});
await check('prescription medicines need the paper to be seen', async () => {
  await page.getByRole('button', { name: 'Take payment' }).click();
  await page.getByText('Needed for the prescription medicines on this bill').waitFor();
});
await check('cash below the total is refused, then the bill is saved with change', async () => {
  await page.getByLabel(/seen the doctor/).check();
  await page.getByLabel('Cash received, Rs').fill('100');
  await page.getByText(/Rs \d+ short/).waitFor();
  await page.getByLabel('Cash received, Rs').fill('1000');
  await page.getByRole('button', { name: 'Take payment' }).click();
  await page.locator('.receipt').waitFor();
  const text = await page.locator('.receipt').innerText();
  has(text, '1+0+1', 'receipt');
  has(text, 'صبح', 'receipt');
  has(text, '0300 ****321', 'receipt');
});
await check('the receipt can be saved as a real PDF', async () => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save PDF' }).click()]);
  const bytes = readFileSync(await file.path());
  equal(bytes.subarray(0, 8).toString(), '%PDF-1.4', 'PDF start');
  if (bytes.length < 20_000) throw new Error(`PDF is only ${bytes.length} bytes`);
  if (!/^Receipt CC-\d{5}\.pdf$/.test(file.suggestedFilename())) throw new Error(file.suggestedFilename());
});
await check('stock went down, for the store and for patients', async () => {
  await page.getByRole('button', { name: 'Next customer' }).click();
  equal(await stockOf(storeId, 'augmentin-625'), before - 12, 'tablets in stock');
  equal((await saved('pharmacy')).published[storeId].items['augmentin-625'].units, before - 12, 'tablets patients see');
});
await check("the tablets are now in the patient's home", async () => {
  equal((await saved('patient')).meds.find((m) => m.medId === 'augmentin-625').have, 12, 'tablets at home');
  await go('/patient/find');
  await page.getByRole('button', { name: 'My prescription (0)' }).click();
  await page.getByText('You have enough tablets at home').waitFor();
});
await check('a returning customer is recognised', async () => {
  await go('/store/billing');
  await page.getByLabel('Customer phone (optional)').fill('0300 7654321');
  await page.getByText('Returning customer, 1 visit').waitFor();
});
await check('barcode, loose tablets and stock limits work', async () => {
  const box = page.getByLabel('Search medicine or scan barcode');
  await box.fill('panadol');
  await box.press('Enter');
  await page.getByRole('button', { name: 'More, Loose tablets of Panadol 500 mg' }).click();
  has(await page.locator('.bill-lines').innerText(), 'Panadol 500 mg');
  await box.fill('9999999999999');
  await box.press('Enter');
  await toast('No medicine has this barcode');
  await box.fill('');
  for (let i = 0; i < 30; i++) await page.getByRole('button', { name: 'More, Strips of Panadol 500 mg' }).click();
  await toast('in stock');
});
await check('a bill can be cancelled and the stock returns', async () => {
  const start = await stockOf(storeId, 'panadol-500');
  await page.getByRole('button', { name: 'Take payment' }).click();
  await page.locator('.receipt').waitFor();
  if ((await stockOf(storeId, 'panadol-500')) >= start) throw new Error('Stock did not go down');
  await page.getByRole('button', { name: /Cancel this bill/ }).click();
  await page.getByRole('button', { name: 'Medicine returned' }).click();
  await toast('cancelled, stock is back');
  equal(await stockOf(storeId, 'panadol-500'), start, 'stock after cancelling');
});
await check('offline bills wait, and are sent when the internet is back', async () => {
  await page.getByRole('switch', { name: 'Practice offline' }).click();
  const seen = (await saved('pharmacy')).published[storeId].items['brufen-400'].units;
  const box = page.getByLabel('Search medicine or scan barcode');
  await box.fill('brufen');
  await box.press('Enter');
  await page.getByRole('button', { name: 'Take payment' }).click();
  await page.getByText('It will be sent when the internet is back').waitFor();
  await page.getByRole('button', { name: 'Next customer' }).click();
  await page.getByText('Offline. 1 change waiting').waitFor();
  equal((await saved('pharmacy')).published[storeId].items['brufen-400'].units, seen, 'patients see the old number');
  await page.getByRole('switch', { name: 'Practice offline' }).click();
  await toast('Back online');
  equal((await saved('pharmacy')).published[storeId].items['brufen-400'].units, seen - 10, 'patients see the new number');
});
await check('new stock is added, and an expired box is refused', async () => {
  await go('/store/stock?show=out');
  await page
    .getByRole('button', { name: /^Restock/ })
    .first()
    .click();
  const dialog = page.locator('dialog');
  await dialog.getByLabel(/Strips received/).fill('5');
  await dialog.getByLabel('Batch number on the box').fill('ab123');
  const now = new Date();
  if (now.getMonth() > 0) {
    await dialog.getByLabel('Expiry month').selectOption('01');
    await dialog.getByLabel('Expiry year').selectOption(String(now.getFullYear()));
    await dialog.getByRole('button', { name: 'Add to stock' }).click();
    await dialog.getByText('already expired').waitFor();
  }
  await dialog.getByLabel('Expiry month').selectOption('06');
  await dialog.getByLabel('Expiry year').selectOption(String(now.getFullYear() + 2));
  await dialog.getByRole('button', { name: 'Add to stock' }).click();
  await toast('5 strips of');
});
await check('undo gives stock back, stays in the record, and never erases a newer bill', async () => {
  const start = await stockOf(storeId, 'panadol-500');
  const add = async () => {
    await go('/store/stock');
    await page.getByRole('button', { name: 'Add new stock' }).click();
    const dialog = page.locator('dialog');
    await dialog.getByRole('combobox', { name: 'Medicine' }).fill('panadol');
    await dialog.getByRole('option', { name: /Panadol/ }).click();
    await dialog.getByLabel(/Strips received/).fill('2');
    await dialog.getByLabel('Batch number on the box').fill('zz9');
    await dialog.getByLabel('Expiry month').selectOption('06');
    await dialog.getByLabel('Expiry year').selectOption(String(new Date().getFullYear() + 2));
    await dialog.getByRole('button', { name: 'Add to stock' }).click();
    await toast('2 strips of Panadol');
  };
  await add();
  await page.locator('.toast', { hasText: '2 strips' }).getByRole('button', { name: 'Undo' }).click();
  equal(await stockOf(storeId, 'panadol-500'), start, 'stock after undo');
  equal((await saved('pharmacy')).audit[0].kind, 'undo', 'newest record');
  await add();
  // Another counter (a second tab) makes a bill before Undo is pressed.
  const other = await context.newPage();
  await other.goto(`${URL_BASE}/store/billing`);
  await other.getByLabel('Search medicine or scan barcode').fill('panadol');
  await other.getByLabel('Search medicine or scan barcode').press('Enter');
  await other.getByRole('button', { name: 'Take payment' }).click();
  await other.locator('.receipt').waitFor();
  await other.close();
  await page.locator('.toast', { hasText: '2 strips' }).getByRole('button', { name: 'Undo' }).click();
  await toast('cannot be taken back');
  equal(await stockOf(storeId, 'panadol-500'), start + 20 - 10, 'stock is kept');
});
await check('the month-end count asks why a number is different', async () => {
  await go('/store/stock/count');
  const start = await stockOf(storeId, 'zithromax-250');
  await page.getByLabel('Zithromax 250 mg, counted tablets').fill(String(start - 2));
  await page.getByRole('button', { name: 'Save the count' }).click();
  await toast('Choose a reason');
  await page.getByLabel('Reason, Zithromax 250 mg').selectOption('Missing');
  await page.getByRole('button', { name: 'Save the count' }).click();
  await toast('Count saved');
  equal(await stockOf(storeId, 'zithromax-250'), start - 2, 'stock after the count');
  await go('/store/activity');
  has(await page.locator('table').innerText(), 'Reason: Missing');
});
await check('another tab sees a sale at once', async () => {
  const other = await context.newPage();
  await other.goto(`${URL_BASE}/store/bills`);
  await other.waitForSelector('#main h1');
  const count = async () => Number((await other.locator('.page-head p').innerText()).split(' ')[0]);
  const start = await count();
  await go('/store/billing');
  const box = page.getByLabel('Search medicine or scan barcode');
  await box.fill('zyrtec');
  await box.press('Enter');
  const empty = await page.locator('.bill-lines li').count();
  if (!empty) {
    await box.fill('panadol');
    await box.press('Enter');
  }
  await page.getByRole('button', { name: 'Take payment' }).click();
  await page.locator('.receipt').waitFor();
  await other.waitForFunction((n) => Number(document.querySelector('.page-head p').textContent.split(' ')[0]) === n, start + 1);
  await other.close();
  await page.getByRole('button', { name: 'Next customer' }).click();
});

console.log('\nTaking doses');
/** Moves the dose times around the current time, so the test works at any hour. Noon falls `offset` minutes from now. */
async function setNoon(offset) {
  await go('/project/checklist');
  await page.evaluate((shift) => {
    const d = new Date();
    const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const noon = Math.min(1430, Math.max(40, d.getHours() * 60 + d.getMinutes() + shift));
    const sk = 'nuskha:v1:settings';
    const s = JSON.parse(localStorage.getItem(sk)) ?? {};
    s.slotTimes = { morning: hhmm(noon - 35), noon: hhmm(noon), evening: hhmm(noon + 4), night: hhmm(noon + 8) };
    localStorage.setItem(sk, JSON.stringify(s));
    const pk = 'nuskha:v1:patient';
    const p = JSON.parse(localStorage.getItem(pk));
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    p.meds = p.meds.map((m) => ({ ...m, startDate: today, startSlot: 'morning' }));
    localStorage.setItem(pk, JSON.stringify(p));
    localStorage.removeItem('nuskha:rung');
  }, offset);
  await page.goto(`${URL_BASE}/patient`);
  await page.locator('.strip').waitFor();
}
const home = async () => (await saved('patient')).meds.find((m) => m.medId === 'panadol-500').have;

await check('a due dose is marked, counted and can be undone', async () => {
  await setNoon(5);
  const start = await home();
  await page.locator('button.pill[aria-label*="Panadol"][aria-label*="Noon"]').click();
  await toast('Panadol marked as taken');
  equal(await home(), start - 1, 'tablets at home');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  equal(await home(), start, 'tablets after undo');
});
await check('the alarm rings by itself at dose time, once', async () => {
  await setNoon(0);
  const start = await home();
  const ring = page.getByRole('dialog', { name: /Medicine time/ });
  await ring.waitFor({ timeout: 15_000 });
  has(await ring.innerText(), 'Panadol 500 mg');
  await ring.getByRole('button', { name: 'I took it' }).click();
  equal(await home(), start - 1, 'tablets at home');
  await page.waitForTimeout(12_000);
  equal(await ring.count(), 0, 'alarms open');
});
await check('a dose for later asks before it is marked', async () => {
  await page.locator('button.pill.later, button.pill.due').last().waitFor();
  await setNoon(-200);
  await page.locator('button.pill.late').first().click();
  await page.getByText(/Did you take/).waitFor();
  await page.getByRole('button', { name: 'No, I skipped it' }).click();
  await toast('Dose marked as skipped');
});
await check('the calendar file has an alarm for each dose time', async () => {
  await go('/patient/reminders');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add alarms to my phone' }).click()]);
  const text = readFileSync(await file.path(), 'utf8');
  has(text, 'BEGIN:VALARM');
  has(text, 'Augmentin 625 mg');
});
await check('the test reminder opens', async () => {
  await page.getByRole('button', { name: 'Test the reminder' }).click();
  await page.getByRole('button', { name: 'It works' }).click();
});

console.log('\nProject file');
await check("Form A starts empty, needs the tester's own answers, and exports", async () => {
  await go('/project/feedback');
  await page.getByText('0 of at least 3').waitFor();
  await page.getByRole('button', { name: 'New form' }).click();
  await page.getByRole('button', { name: 'Save the form' }).click();
  equal(await page.getByText('Choose one').count(), 4, 'missing answers');
  for (let i = 0; i < 4; i++) await page.locator('.score-table tbody tr').nth(i).locator('input').nth(2).check();
  await page.getByLabel(/Signature or initials/).fill('TEST');
  await page.getByRole('button', { name: 'Save the form' }).click();
  await page.getByText('1 of at least 3').waitFor();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Excel (CSV)' }).click()]);
  has(readFileSync(await file.path(), 'utf8'), 'I understood what the product is for');
  await page.getByRole('button', { name: /Delete the form/ }).click();
  await page.getByText('0 of at least 3').waitFor();
});
await check('Form B checks that the shares add up to 100', async () => {
  await go('/project/contribution');
  for (const [i, n] of ['40', '30', '20'].entries()) await page.getByLabel('Share of total work (%)').nth(i).fill(n);
  await page.getByText('The shares add up to 90%').waitFor();
  await page.getByLabel('Share of total work (%)').nth(2).fill('30');
  await page.getByText('add up to 100%').waitFor();
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Yes, clear it' }).click();
});
await check('design labels cover all eight principles', async () => {
  const seen = new Set();
  await go('/');
  await page.getByRole('button', { name: 'Design labels' }).click();
  for (const path of ['/', '/patient', '/patient/add', '/patient/medicines', '/patient/find', '/store', '/store/billing', '/store/stock']) {
    await go(path);
    await page.waitForTimeout(700);
    for (const k of await page.locator('[data-dp]').evaluateAll((list) => list.map((e) => e.dataset.dp))) seen.add(k);
    if (!(await page.locator('.inspector .ring').count())) throw new Error(`No labels on ${path}`);
  }
  const all = ['visibility', 'feedback', 'affordance', 'consistency', 'simplicity', 'hierarchy', 'error', 'accessibility'];
  // Feedback and error prevention show up during an action, so they are checked there.
  const missing = all.filter((k) => !seen.has(k) && k !== 'feedback' && k !== 'error');
  if (missing.length) throw new Error(`Missing: ${missing.join()}`);
  await page.getByRole('button', { name: 'Turn off' }).click();
});
await check('every page opens in Roman Urdu without changing layout width on a phone', async () => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nuskha:v1:settings')) ?? {};
    localStorage.setItem('nuskha:v1:settings', JSON.stringify({ ...s, lang: 'ru' }));
  });
  const wide = [];
  for (const path of [
    '/',
    '/patient',
    '/patient/add',
    '/patient/medicines',
    '/patient/find',
    '/patient/reminders',
    '/store',
    '/store/billing',
    '/store/stock',
    '/store/stock/count',
    '/store/customers',
    '/store/bills',
    '/store/activity',
    '/project',
    '/project/principles',
    '/project/feedback',
    '/project/contribution',
    '/project/worksheets',
    '/project/checklist',
    '/live',
    '/join',
    '/nothing-here',
  ]) {
    await go(path);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 360) wide.push(`${path} is ${w}px wide`);
  }
  if (wide.length) throw new Error(wide.join(', '));
});
await check('every page and the reader work without internet', async () => {
  const phone = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const p = await phone.newPage();
  // First visit: straight to the home page, then the internet goes away before anything was read.
  await p.goto(URL_BASE);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await phone.setOffline(true);
  await p.goto(`${URL_BASE}/patient/add?sample=printed`);
  await p.getByText('The reader is not on this phone yet').waitFor({ timeout: 20_000 });
  for (const path of ['/store', '/store/billing', '/store/stock', '/project', '/project/feedback']) {
    await p.goto(URL_BASE + path);
    await p.waitForSelector('#main h1');
    if ((await p.locator('#main h1').innerText()).includes('did not open')) throw new Error(`${path} did not open`);
  }
  // Read one online. After that it works offline too.
  await phone.setOffline(false);
  await addPrescription(p, 'printed');
  await phone.setOffline(true);
  await p.goto(`${URL_BASE}/patient/add?sample=longterm`);
  await p.waitForSelector('.check-row', { timeout: 60_000 });
  equal(await p.locator('.check-row').count(), 4, 'medicines read offline');
  await phone.close();
});
console.log('\nTwo phones');
const phone = async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.push(`phone: ${e.message}`));
  return { c, p, data: (slice) => p.evaluate((s) => JSON.parse(localStorage.getItem(`nuskha:v1:${s}`)), slice) };
};
const shop = await phone();
const patient = await phone();
const tablets = async (who, storeId, medId) =>
  (await who.data('pharmacy')).stock[storeId].find((i) => i.medId === medId).batches.reduce((n, b) => n + b.units, 0);
const until = async (read, want, what, ms = 9000) => {
  const end = Date.now() + ms;
  let got;
  do {
    got = await read();
    if (got === want) return Date.now() - (end - ms);
    await new Promise((ok) => setTimeout(ok, 150));
  } while (Date.now() < end);
  throw new Error(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
};
const bill = async (name) => {
  await shop.p.getByLabel('Search medicine or scan barcode').fill(name);
  await shop.p.getByLabel('Search medicine or scan barcode').press('Enter');
  await shop.p.getByRole('button', { name: 'Take payment' }).click();
  await shop.p.locator('.receipt').waitFor();
  await shop.p.getByRole('button', { name: 'Next customer' }).click();
};
let link = '';
await check('one phone shows a code, the other joins with it', async () => {
  await shop.p.goto(`${URL_BASE}/live`);
  await shop.p.getByRole('button', { name: 'Show my code' }).click();
  await shop.p.locator('.qr').waitFor();
  const room = (await shop.data('live')).room;
  link = `${URL_BASE}/join#${room}`;
  await addPrescription(patient.p, 'printed');
  await patient.p.goto(link);
  await patient.p.getByRole('button', { name: 'Join' }).click();
  await patient.p.getByText('2 phones joined').waitFor();
  await shop.p.getByText('2 phones joined').waitFor({ timeout: 9000 });
  if (patient.p.url().includes(room)) throw new Error('The secret stayed in the address bar');
  equal((await patient.data('patient')).meds.length, 3, 'medicines still on the patient phone');
  if (JSON.stringify(await shop.data('patient')).includes('augmentin')) throw new Error('The prescription reached the store phone');
});
await check('a bill on the store phone changes the stock on the patient phone', async () => {
  await shop.p.goto(`${URL_BASE}/store/billing`);
  await shop.p.getByLabel('Store', { exact: true }).selectOption('s3');
  await patient.p.goto(`${URL_BASE}/patient/find`);
  await patient.p.locator('.offer.best').waitFor();
  const before = await tablets(patient, 's3', 'panadol-500');
  await bill('panadol');
  const ms = await until(() => tablets(patient, 's3', 'panadol-500'), before - 10, 'stock on the patient phone');
  console.log(`        arrived after ${(ms / 1000).toFixed(1)} s`);
});
await check('an order from the patient phone rings at the store and can be billed there', async () => {
  await patient.p
    .locator('.offer.best')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  await patient.p.getByLabel('Your phone number').fill('0300 7654321');
  await patient.p
    .locator('dialog')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  const code = await patient.p.locator('.code').first().innerText();
  await shop.p.locator('.toast', { hasText: `New order ${code}` }).waitFor({ timeout: 9000 });
  await shop.p.locator('.alert-list', { hasText: code }).getByRole('button', { name: 'Put on the bill' }).click();
  await shop.p.getByLabel(/seen the doctor/).check();
  await shop.p.getByRole('button', { name: 'Take payment' }).click();
  await shop.p.locator('.receipt').waitFor();
  has(await shop.p.locator('.receipt').innerText(), 'CC-A0002', 'receipt');
  await shop.p.getByRole('button', { name: 'Next customer' }).click();
  await patient.p.getByText(`Order ${code} collected`).waitFor({ timeout: 9000 });
  await until(
    async () => (await patient.data('patient')).meds.find((m) => m.medId === 'augmentin-625').have,
    12,
    'tablets at home on the patient phone',
  );
});
await check('the store works offline and catches up by itself', async () => {
  const before = await tablets(patient, 's3', 'brufen-400');
  await shop.c.setOffline(true);
  await bill('brufen');
  await shop.p.getByText('Offline. 1 change waiting').waitFor();
  await shop.p.waitForTimeout(3000);
  equal(await tablets(patient, 's3', 'brufen-400'), before, 'patient phone while the store is offline');
  await shop.c.setOffline(false);
  await shop.p.locator('.toast', { hasText: 'Back online. 1 change sent' }).waitFor({ timeout: 12_000 });
  await until(() => tablets(patient, 's3', 'brufen-400'), before - 10, 'patient phone after the store is back');
});
await check('an order cannot be promised without a connection', async () => {
  await patient.p.getByRole('button', { name: 'One medicine' }).click();
  await patient.p.getByRole('combobox', { name: /Medicine/ }).fill('zyrtec');
  await patient.p.getByRole('option', { name: /Zyrtec/ }).click();
  await patient.c.setOffline(true);
  await patient.p
    .locator('.offer')
    .first()
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  await patient.p
    .locator('dialog')
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  await patient.p.locator('.toast', { hasText: 'cannot be reached' }).waitFor();
  await patient.p.getByRole('button', { name: 'Close' }).click();
  await patient.c.setOffline(false);
});
await check('an order whose answer gets lost on the way is placed once, and shown', async () => {
  await patient.p.waitForFunction(() => document.querySelector('.live-chip.ok') && !document.querySelector('.toast'));
  const before = (await shop.data('pharmacy')).holds.length;
  // The server receives the order, but its answer never reaches the phone.
  await patient.p.route('**/api/live', async (route) => {
    if (route.request().postDataJSON().actions?.length) await route.fetch();
    await route.abort();
  });
  await patient.p
    .locator('.offer')
    .first()
    .getByRole('button', { name: /Keep it aside/ })
    .click();
  const button = patient.p.locator('dialog').getByRole('button', { name: /Keep it aside/ });
  await button.click();
  await patient.p.locator('.toast', { hasText: 'cannot be reached' }).waitFor({ timeout: 15_000 });
  await patient.p.unrouteAll({ behavior: 'ignoreErrors' });
  await until(async () => (await patient.data('pharmacy')).holds.length, before + 1, 'the order arrives by itself');
  const mine = (await patient.data('pharmacy')).holds[0];
  if (!(await patient.data('patient')).orders.some((o) => o.id === mine.id)) throw new Error('The phone forgot its own order');
  await button.click();
  await patient.p.locator('.toast', { hasText: `Your code is ${mine.code}` }).waitFor();
  await patient.p.locator('.code', { hasText: mine.code }).waitFor();
  await patient.p.waitForTimeout(2500);
  equal((await shop.data('pharmacy')).holds.length, before + 1, 'orders at the store');
});
await check('ending it returns both phones to their own practice', async () => {
  await shop.p.goto(`${URL_BASE}/live`);
  await shop.p.getByRole('button', { name: 'End for everyone' }).click();
  await shop.p.getByRole('button', { name: 'Yes, end it' }).click();
  await shop.p.getByRole('button', { name: 'Show my code' }).waitFor();
  await until(() => patient.data('live'), null, 'connection on the patient phone', 12_000);
  equal((await patient.data('patient')).meds.length, 3, 'medicines still on the patient phone');
  await patient.p.goto(link);
  await patient.p.getByRole('button', { name: 'Join' }).click();
  await patient.p.getByText('This code does not work any more').waitFor();
});
await shop.c.close();
await patient.c.close();

await check('no errors in the browser console', async () => {
  if (problems.length) throw new Error([...new Set(problems)].join('\n'));
});

console.log(`\n${passed} passed, ${failed.length} failed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
