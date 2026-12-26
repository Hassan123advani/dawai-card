// Takes the labelled pictures for the report, straight from the running app.
// Start the site first: npm run build && npm run preview. Then: npm run screenshots
import { mkdirSync } from 'node:fs';
import { addPrescription, openBrowser, URL_BASE } from './browser.mjs';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });
const browser = await openBrowser();

async function open({ width = 1200, height = 800, phone = false, hour = 14, minute = 5 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  // A fixed clock, so a dose is due and the pictures look the same every time.
  const time = new Date();
  time.setHours(hour, minute, 0, 0);
  await page.clock.setFixedTime(time);
  // The alarm is its own picture. Here it would only cover the page.
  await page.addInitScript(() =>
    localStorage.setItem('nuskha:v1:settings', localStorage.getItem('nuskha:v1:settings') ?? JSON.stringify({ demoNoteClosed: true })),
  );
  return page;
}
const quietAlarm = (page) =>
  page.addInitScript(() => {
    const p = JSON.parse(localStorage.getItem('nuskha:v1:patient') ?? 'null');
    if (!p) return;
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const seen = {};
    for (const m of p.meds) for (const s of ['morning', 'noon', 'evening', 'night']) seen[`${m.id}|${today}|${s}`] = 0;
    localStorage.setItem('nuskha:rung', JSON.stringify(seen));
  });

/** Turns on the labels for one principle and hides the control box. */
async function label(page, principle) {
  await page.evaluate(() => sessionStorage.setItem('nuskha:inspector', '1'));
  await page.reload();
  await page.locator('.inspector .panel').waitFor();
  await pick(page, principle);
}
async function pick(page, principle) {
  if (!(await page.locator('.inspector .panel').count())) await page.keyboard.press('h');
  await page
    .locator('.inspector .panel')
    .getByRole('button', { name: new RegExp(`^${principle}`) })
    .click();
  await page.getByRole('button', { name: 'Hide this box' }).click();
  await page.waitForTimeout(700);
}
const shot = async (page, name, options = {}) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png`, ...options });
  console.log(`  ${name}.png`);
};
const go = async (page, path) => {
  await page.goto(URL_BASE + path);
  await page.waitForSelector('#main h1');
  await page.waitForTimeout(400);
};

console.log('Patient');
let page = await open();
await addPrescription(page, 'printed');
await quietAlarm(page);
await go(page, '/patient');
await label(page, 'Visibility');
await shot(page, '1-visibility-next-dose');
await pick(page, 'Visual hierarchy');
await shot(page, '6-visual-hierarchy-next-dose');
await pick(page, 'Affordance');
await shot(page, '3-affordance-medicine-strip');
await pick(page, 'Accessibility');
await shot(page, '8-accessibility-icons-and-urdu');
await page.keyboard.press('h');
await page
  .locator('.inspector .panel')
  .getByRole('button', { name: /^Accessibility/ })
  .click();
await page.locator('button.pill.due').first().click();
await page.locator('.toast').waitFor();
await pick(page, 'Feedback');
await shot(page, '2-feedback-dose-taken');
await go(page, '/patient/find');
await pick(page, 'Simplicity');
await shot(page, '5-simplicity-one-total', { fullPage: false });
await go(page, '/patient/medicines');
await pick(page, 'Consistency');
await shot(page, '4-consistency-same-icons');
await page.context().close();

page = await open({ height: 1000 });
await page.goto(`${URL_BASE}/patient/add?sample=handwritten`);
await page.waitForSelector('.check-row', { timeout: 90_000 });
await page.getByRole('button', { name: 'Design labels' }).click();
await pick(page, 'Error prevention');
await page.evaluate(() => window.scrollTo(0, 120));
await shot(page, '7-error-prevention-check-the-reading');
await page.context().close();

console.log('Store');
page = await open();
await go(page, '/store');
await label(page, 'Visual hierarchy');
await shot(page, '6-visual-hierarchy-dashboard');
await go(page, '/store/stock');
await pick(page, 'Consistency');
await shot(page, '4-consistency-status-colours');
await go(page, '/store/billing');
await pick(page, 'Simplicity');
await shot(page, '5-simplicity-billing');
await page.context().close();

console.log('Home and phone');
page = await open();
await go(page, '/');
await label(page, 'Affordance');
await shot(page, '3-affordance-press-the-numbers');
await page.context().close();

page = await open({ width: 390, height: 844, phone: true });
await page.addInitScript(() => localStorage.setItem('nuskha:v1:settings', JSON.stringify({ demoNoteClosed: true, lang: 'en' })));
await addPrescription(page, 'longterm');
await page.addInitScript(() => localStorage.setItem('nuskha:v1:settings', JSON.stringify({ demoNoteClosed: true, lang: 'ru' })));
await quietAlarm(page);
await go(page, '/patient');
await shot(page, 'phone-1-today-roman-urdu');
await go(page, '/patient/find');
await shot(page, 'phone-2-find-roman-urdu');
await go(page, '/patient/add');
await shot(page, 'phone-3-add-roman-urdu');
await page.context().close();

await browser.close();
