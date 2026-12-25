import test from 'node:test';
import assert from 'node:assert/strict';
import { EN } from '../frontend/js/en.js';
globalThis.document = { documentElement: {}, body: {} };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
const { setLang, t } = await import('../frontend/js/i18n.js');
const { doseWords, sentence } = await import('../frontend/js/core.js');

test('har tarjume mein wohi khane: number, naam ya link gum na ho', () => {
  for (const [ur, en] of Object.entries(EN)) {
    assert.ok(en && !/[\u0600-\u06FF]/.test(en), ur);
    const slots = (s) => (s.match(/<\d+>/g) ?? []).sort().join();
    assert.equal(slots(en), slots(ur), ur);
    assert.equal((en.match(/\{\d?\}/g) ?? []).length, (ur.match(/\{\}/g) ?? []).length, ur);
  }
});
test('Urdu mein kuch nahi badalta, English mein badalta hai', () => {
  setLang('ur'); assert.equal(t('کارڈ بنائیں'), 'کارڈ بنائیں');
  setLang('en'); assert.equal(t('کارڈ بنائیں'), 'Make a card');
  assert.equal(t('کل 6 میں سے 2 لی۔'), '2 of 6 taken.');
  assert.equal(t('صبح، Demo: چھوٹ گئی (بھول گئے)'), 'Morning, Demo: missed (Forgot)');
  assert.equal(t('بشریٰ'), 'بشریٰ', 'mareez ka naam waisa hi');
});
test('English miqdar bilkul wohi number', () => {
  setLang('en'); const m = { form: 'goli', food: 'baad', doses: { raat: 0.5, subah: 1.5 } };
  assert.equal(doseWords(m, 0.5), 'half a tablet'); assert.equal(doseWords(m, 2), '2 tablets');
  assert.equal(sentence(m, 'raat', {}).text, 'Night: half a tablet, after food.');
  assert.equal(sentence(m, 'subah', {}).text, 'Morning: 1 and a half tablets, after food.');
  setLang('ur'); assert.equal(sentence(m, 'raat', {}).text, 'رات، آدھی گولی، کھانے کے بعد۔');
});
