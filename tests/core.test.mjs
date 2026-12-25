import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../frontend/js/core.js';

const med = (x = {}) => ({ ...c.emptyMed(), name: 'Demo goli A', form: 'goli', freq: 'roz', forever: true, food: 'baad', doses: { subah: 1 }, start: '2026-12-01', ...x });
const D = (s) => new Date(s);

test('nayi dawai mein miqdar, waqt aur khana hamesha khali', () => {
  const m = c.emptyMed();
  assert.deepEqual([m.doses, m.prn, m.food, m.freq, m.days, m.form], [{}, null, null, null, null, null]);
  assert.deepEqual(new Set(c.problems(m).map((p) => p[0])), new Set(['dawai', 'waqt', 'khana', 'din']));
  assert.equal(c.problems(med()).length, 0);
});
test('raat 12 se 5 ke darmiyan din theek', () => {
  assert.equal(c.dateStr(D('2026-12-25T01:00:00')), '2026-12-25');
  assert.equal(c.medDay(D('2026-12-25T00:30:00')), '2026-12-24');
  assert.equal(c.medDay(D('2026-12-25T04:00:00')), '2026-12-25');
  assert.equal(c.currentSlot({}, D('2026-12-25T00:30:00')), 'raat');
});
test('abhi ka waqt helper ke waqt se', () => {
  assert.equal(c.currentSlot({}, D('2026-12-25T08:00:00')), 'subah');
  const p = { times: { dopahar: { t: '14:00' } } };
  assert.equal(c.currentSlot(p, D('2026-12-25T12:30:00')), 'subah');
  assert.equal(c.currentSlot(p, D('2026-12-25T13:00:00')), 'dopahar');
});
test('course aakhri din ke baad khud band', () => {
  const m = med({ forever: false, days: 5, start: '2026-12-20' });
  assert.equal(c.lastDay(m), '2026-12-24');
  assert.equal(c.runsOn(m, '2026-12-24'), true);
  assert.equal(c.runsOn(m, '2026-12-25'), false);
  assert.equal(c.isDone(m, '2026-12-25'), true);
});
test('hafte ke khaas din', () => {
  const m = med({ freq: 'hafta', weekdays: [5] });
  assert.equal(c.runsOn(m, '2026-12-25'), true);
  assert.equal(c.runsOn(m, '2026-12-26'), false);
});
test('card shaam ko bana to subah wali chhooti nahi ginte', () => {
  const m = med({ addedAt: +D('2026-12-25T17:00:00'), doses: { subah: 1, shaam: 1 } });
  const s = (slot, now, day = '2026-12-25') => c.doseState({ med: m, slot, day, patient: {}, now: D(now) });
  assert.equal(s('subah', '2026-12-25T17:05:00'), 'na');
  assert.equal(s('shaam', '2026-12-25T17:05:00'), 'abhi');
  assert.equal(s('subah', '2026-12-26T12:00:00', '2026-12-26'), 'chhooti');
  assert.equal(s('shaam', '2026-12-26T12:00:00', '2026-12-26'), 'baad');
});
test('dawai khatam hone ki ginti', () => {
  const m = med({ doses: { subah: 1, raat: 1 }, stock: 7 });
  assert.equal(c.daysLeft(m, {}), 3);
  assert.equal(c.daysLeft(med({ form: 'sharbat', stock: 10 }), {}), null);
});
test('aadhi goli ke lafz aur clip', () => {
  assert.equal(c.numText(0.5), '½'); assert.equal(c.numText(1.5), '1½');
  assert.equal(c.doseWords(med(), 0.5), 'آدھی گولی');
  assert.deepEqual(c.sentence(med({ doses: { subah: 2 } }), 'subah', {}).clips, ['subah', 'do-goli', 'khane-ke-baad']);
  assert.equal(c.doseClip(med(), 11), null);
});
test('GS1 barcode', () => {
  assert.deepEqual(c.parseGS1(']d2010896123456789017280600' + '10AB12\x1d21XYZ'), { gtin: '08961234567890', expiry: '2028-06-30', batch: 'AB12' });
  assert.deepEqual(c.parseGS1('(01)08961234567890(17)270115(10)B9'), { gtin: '08961234567890', expiry: '2027-01-15', batch: 'B9' });
  assert.deepEqual(c.parseGS1('\x1d0108961234567890' + '21S1\x1d10LOT\x1d17270229'), { gtin: '08961234567890', batch: 'LOT' });
  assert.deepEqual(c.parseGS1('https://example.com/x'), {});
});
test('QR mein naam, photo aur awaaz nahi', () => {
  const list = [med({ box: 'photo-id', voice: 'v', doctor: 'Dr X', tips: ['pani'] }), med({ freq: 'prn', prn: 1, doses: {}, name: 'بخار والی' })];
  const code = c.packMeds(list);
  const text = Buffer.from(code, 'base64url').toString();
  assert.ok(!/photo-id|Dr X/.test(text));
  const back = c.unpackMeds(code);
  assert.deepEqual([back.meds[0].doses, back.meds[0].tips, back.meds[1].prn, back.meds[1].name], [{ subah: 1 }, ['pani'], 1, 'بخار والی']);
  assert.equal(c.unpackMeds('kachra'), null);
});
test('calendar mein sirf "Dawai ka waqt"', () => {
  const p = { times: { subah: { t: '08:00' }, raat: { t: '00:30' } } };
  const plan = c.reminderPlan([med({ doses: { subah: 1 }, forever: false, days: 3, start: '2026-12-25' }), med({ doses: { raat: 1 }, freq: 'hafta', weekdays: [5] })], p, '2026-12-25');
  assert.equal(plan.length, 2);
  const text = c.ics(c.medEvents(plan, '2026-12-25'));
  assert.match(text, /DTSTART:20261225T080000/); assert.match(text, /UNTIL=20261227T235900/);
  assert.match(text, /DTSTART:20261226T003000/); assert.match(text, /BYDAY=SA/);
  assert.deepEqual(new Set(text.match(/SUMMARY:.*/g).map((s) => s.trim())), new Set(['SUMMARY:Dawai ka waqt']));
  assert.ok(!text.includes('Demo goli'));
});
test('Ramzan mein sirf helper ki likhi miqdar', () => {
  const p = { ramzan: true };
  assert.deepEqual(c.slotsOf(p), ['sehri', 'iftar', 'raat']);
  assert.equal(c.onCard(med(), 'sehri', p, '2026-12-25'), false);
  assert.equal(c.onCard(med({ ramzan: { sehri: 1 } }), 'sehri', p, '2026-12-25'), true);
});
test('test ke 3 sawal, ek dawai ho tab bhi', () => {
  const three = c.quiz([med(), med({ doses: { raat: 1 } }), med({ doses: { shaam: 2 } })], {});
  assert.equal(three.length, 3);
  for (const q of three) assert.equal(q.options.filter((o) => q.right.includes(o)).length, 1);
  assert.equal(c.quiz([med({ food: 'koi' })], {}).length, 2);
  assert.equal(c.quiz([med()], {}).length, 3);
});
test('teekon ki tareekhein', () => {
  assert.deepEqual(c.EPI.map((e) => e.at('2026-01-31')), ['2026-01-31', '2026-03-14', '2026-04-11', '2026-05-09', '2026-10-31', '2027-04-30']);
});
