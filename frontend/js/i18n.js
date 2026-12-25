// Do zubanein: Urdu asal hai, English lughat (en.js) se banti hai. Screens sirf Urdu mein likhi jati hain.
import { EN } from './en.js';

export let lang = 'ur';
export const isEn = () => lang === 'en';
const URDU = /[\u0600-\u06FF]/;
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exact = new Map(); const patterns = [];
for (const [ur, en] of Object.entries(EN)) {
  const k = norm(ur);
  if (k.includes('{}')) patterns.push({ re: new RegExp(`^${k.split('{}').map(quote).join('(.+?)')}$`, 's'), en, size: k.length }); else exact.set(k, en);
}
patterns.sort((a, b) => b.size - a.size);
export const missing = new Set();

function find(key) {
  if (exact.has(key)) return exact.get(key);
  for (const p of patterns) { const m = key.match(p.re); if (m) { let i = 0; return p.en.replace(/\{(\d?)\}/g, (_, d) => t(m[d ? Number(d) + 1 : ++i] ?? '')); } }
  return null;
}
/** Ek jumla ya lafz. Urdu mode mein waisa hi wapas. Naam jaisi cheez lughat mein na ho to waisi hi rehti hai. */
export function t(s) {
  if (lang === 'ur' || !URDU.test(s)) return s;
  const key = norm(s); const hit = find(key); if (hit !== null) return hit;
  if (String(s).includes('\n')) return String(s).split('\n').map(t).join('\n');
  const parts = key.split('، '); if (parts.length > 1) { const all = parts.map((x) => (URDU.test(x) ? find(x) : x)); if (all.every((x) => x !== null)) return all.join(', '); }
  missing.add(key); return s;
}

/** Jumle ka tukra jis ke aage ya peeche nishan laga ho, jaise "پیر، جمعہ،" */
function soft(k) {
  const [, a, mid, b] = k.match(/^([،۔:\s]*)(.*?)([،۔:\s]*)$/s); const hit = !mid ? '' : find(k) ?? find(mid) ?? (mid.includes('، ') && !URDU.test(t(mid)) ? t(mid) : null);
  return hit === null ? null : (mid && find(k)) || `${a}${hit}${b}`.replaceAll('،', ',').replaceAll('۔', '.');
}
/* DOM: ek jumla jis ke beech <b> ya number ho, poora ek saath badalta hai taake English ki tarteeb theek rahe */
const ATTRS = ['aria-label', 'placeholder', 'alt', 'data-say', 'title'];
function one(el) {
  for (const a of ATTRS) if (el.hasAttribute(a) && URDU.test(el.getAttribute(a))) el.setAttribute(a, t(el.getAttribute(a)));
  const nodes = [...el.childNodes].filter((c) => c.nodeType !== 8);
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || !nodes.some((c) => c.nodeType === 3 && URDU.test(c.data))) return;
  const kids = nodes.filter((c) => c.nodeType === 1);
  const key = norm(nodes.map((c) => (c.nodeType === 3 ? c.data : `<${kids.indexOf(c)}>`)).join(''));
  const en = find(key);
  if (en === null) {
    const texts = nodes.filter((c) => c.nodeType === 3 && URDU.test(c.data)); const got = texts.map((c) => { if (el.style.whiteSpace === 'pre-wrap') return t(c.data); return soft(norm(c.data)); });
    texts.forEach((c, i) => { if (got[i] !== null) c.data = c.data.replace(/\S[\s\S]*\S|\S/, () => got[i]); });
    if (got.some((x) => x === null)) missing.add(key);
    return;
  }
  const used = new Set();
  const out = en.split(/(<\d+>)/).filter(Boolean).map((p) => { const m = p.match(/^<(\d+)>$/); if (!m) return document.createTextNode(p); used.add(Number(m[1])); return kids[m[1]]; }).filter(Boolean);
  // Jo tasveer ya nishan jumle mein nahi likha wo apni jagah (shuru mein) rahe.
  el.replaceChildren(...kids.filter((_, i) => !used.has(i)), ...out);
}
function tree(root) { if (root.nodeType !== 1) return; one(root); for (const el of root.querySelectorAll('*')) one(el); }
let watcher;
export function setLang(next) {
  lang = next === 'en' ? 'en' : 'ur';
  const h = document.documentElement; h.lang = lang; h.dir = isEn() ? 'ltr' : 'rtl';
  if (!isEn()) { watcher?.disconnect(); watcher = null; return; }
  if (watcher) return;
  watcher = new MutationObserver((list) => {
    const todo = new Set();
    for (const m of list) if (m.type === 'characterData') { if (m.target.parentElement) todo.add(m.target.parentElement); } else { if ([...m.addedNodes].some((x) => x.nodeType === 3)) todo.add(m.target); for (const x of m.addedNodes) if (x.nodeType === 1) todo.add(x); }
    for (const el of todo) if (el.isConnected) tree(el);
    watcher.takeRecords();
  });
  watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
}
