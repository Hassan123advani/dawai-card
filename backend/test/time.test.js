import test from 'node:test';
import assert from 'node:assert/strict';
import { medDay, plan, toUtc, todayStatus } from '../src/time.js';

const tz = 'Asia/Karachi';
const at = (d, t) => toUtc(d, t, tz);
const all = [0, 1, 2, 3, 4, 5, 6];
const device = (x = {}) => ({ tz, grace: 60, watchers: [], done: {}, sent: {}, reminders: [{ t: '08:00', slot: 'subah', days: all }], ...x });

test('Karachi waqt sahi UTC banta hai', () => {
  assert.equal(new Date(at('2026-12-25', '01:30')).toISOString(), '2026-12-24T20:30:00.000Z');
});
test('raat 12 se 3 tak pichla din, 3 ke baad naya din', () => {
  assert.equal(medDay(at('2026-12-25', '00:30'), tz), '2026-12-24');
  assert.equal(medDay(at('2026-12-25', '03:00'), tz), '2026-12-25');
  assert.equal(medDay(at('2026-12-25', '04:30'), tz), '2026-12-25');
});
test('waqt par yaad dehani, phir dobara', () => {
  const p = plan(device(), at('2026-12-25', '08:00'));
  assert.deepEqual(p.due.map((j) => j.kind), ['waqt']);
  assert.equal(p.nextAt, at('2026-12-25', '08:15'));
});
test('li hui dawai par kuch nahi, agla kal', () => {
  const p = plan(device({ done: { '2026-12-25|subah': 1 } }), at('2026-12-25', '08:20'));
  assert.equal(p.due.length, 0);
  assert.equal(p.nextAt, at('2026-12-26', '08:00'));
});
test('server so raha tha to sirf ek yaad dehani', () => {
  const p = plan(device(), at('2026-12-25', '08:20'));
  assert.deepEqual(p.due.map((j) => j.kind), ['dobara']);
  assert.equal(p.skip.length, 1);
});
test('bohat purani yaad dehani nahi jati', () => {
  assert.equal(plan(device(), at('2026-12-25', '14:00')).due.length, 0);
});
test('ghar walon ko grace ke baad', () => {
  const d = device({ watchers: ['w'], sent: { '2026-12-25|subah|waqt': 1, '2026-12-25|subah|dobara': 1 } });
  assert.deepEqual(plan(d, at('2026-12-25', '09:00')).due.map((j) => j.kind), ['ghar']);
});
test('khaas din aur aakhri din ka khayal', () => {
  const fri = device({ reminders: [{ t: '08:00', slot: 'subah', days: [5], until: '2026-12-25' }] });
  assert.equal(plan(fri, at('2026-12-25', '08:00')).due.length, 1);
  assert.equal(plan(fri, at('2026-12-25', '09:30')).nextAt, null);
});
test('raat 12:30 ki yaad dehani pichle din ki hai', () => {
  const d = device({ reminders: [{ t: '00:30', slot: 'raat', days: all }] });
  assert.equal(plan(d, at('2026-12-26', '00:30')).due[0].day, '2026-12-25');
  assert.equal(todayStatus({ ...d, done: { '2026-12-25|raat': 7 } }, at('2026-12-26', '00:40'))[0].doneAt, 7);
});
