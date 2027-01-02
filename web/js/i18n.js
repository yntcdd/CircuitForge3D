// Translations for the whole interface.
//
// A language pack is a plain object whose keys are the English strings of the app
// and whose values are the translations, so a missing entry simply stays English.
// The page is translated by walking the DOM: text nodes, the usual tooltip
// attributes, and sentences that are split by inline markup (a key may contain
// [#] where a <b>, <i> or <kbd> sits, and {0}, {1}… where a value is filled in).

const STORE = 'circuitdynamix.lang';
const MARK = '\u0001';
const INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'SPAN', 'SMALL', 'KBD', 'CODE', 'A', 'BR', 'SUB', 'SUP', 'U', 'MARK', 'S']);
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
const SKIP = 'svg,canvas,script,style,textarea,code,pre,[translate="no"],.notranslate';

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'pl', name: 'Polski' },
  { code: 'ru', name: 'Русский' },
  { code: 'uk', name: 'Українська' },
  { code: 'cs', name: 'Čeština' },
  { code: 'sk', name: 'Slovenčina' },
  { code: 'hu', name: 'Magyar' },
  { code: 'ro', name: 'Română' },
  { code: 'bg', name: 'Български' },
  { code: 'hr', name: 'Hrvatski' },
  { code: 'sr', name: 'Српски' },
  { code: 'sl', name: 'Slovenščina' },
  { code: 'el', name: 'Ελληνικά' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'sv', name: 'Svenska' },
  { code: 'da', name: 'Dansk' },
  { code: 'nb', name: 'Norsk' },
  { code: 'fi', name: 'Suomi' },
  { code: 'et', name: 'Eesti' },
  { code: 'lv', name: 'Latviešu' },
  { code: 'lt', name: 'Lietuvių' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'th', name: 'ไทย' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Bahasa Melayu' },
  { code: 'fil', name: 'Filipino' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-TW', name: '繁體中文' },
];

let dict = {};
let patterns = [];
let lang = 'en';
let busy = false;

const textStore = new Map();   // text node -> { from, to }
const attrStore = new Map();   // element -> { attr: { from, to } }

const tidy = s => s.replace(/\s+/g, ' ').trim();
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildPatterns() {
  const out = [];
  for (const [key, value] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(key)) continue;
    const parts = key.split(/(\{\d+\})/);
    const order = new Map();
    let src = '';
    parts.forEach((part, i) => {
      if (!/^\{\d+\}$/.test(part)) { src += escapeRe(part); return; }
      if (!order.has(part)) order.set(part, order.size);
      // the last value may be empty (a plural ending), the others may not
      src += i === parts.length - 2 ? '(.*?)' : '(.+?)';
    });
    const to = value.replace(/\{\d+\}/g, p => `{${order.get(p) ?? 0}}`);
    out.push({ re: new RegExp(`^${src}$`), to, weight: key.replace(/\{\d+\}/g, '').length, colon: key.includes(': ') });
  }
  return out.sort((a, b) => b.weight - a.weight);          // the most exact sentence first
}

/** the translation of one English string, or null when the pack has none */
function lookup(text, depth = 0) {
  const hit = Object.hasOwn(dict, text) ? dict[text] : null;
  if (hit != null) return hit;
  for (const p of patterns) {
    if (p.weight < 12 && text.length > 60 && !p.colon) continue;      // "{0} of {1}" is for a label, not for a word inside a sentence
    const m = p.re.exec(text);
    // a value can be a word of its own, such as the part in "Place the {0}"
    if (m) return p.to.replace(/\{(\d+)\}/g, (_, i) => { const v = m[Number(i) + 1] ?? ''; return depth < 2 && v ? inner(v, depth + 1) : v; });
  }
  return null;
}

function inner(value, depth) {
  const core = value.trim();
  if (!core) return value;
  let out = lookup(core, depth);
  if (out == null && /^[A-Z][a-z]/.test(core)) {          // "Slide switch" at the start of a label is "slide switch"
    out = lookup(core[0].toLowerCase() + core.slice(1), depth);
    if (out != null) out = out[0].toUpperCase() + out.slice(1);
  }
  return value.replace(core, () => out ?? core);
}

function writeText(node, value) {
  const rec = textStore.get(node);
  const from = rec && node.nodeValue === rec.to ? rec.from : node.nodeValue;
  textStore.set(node, { from, to: value });
  node.nodeValue = value;
}

function writeAttr(el, attr, value) {
  const recs = attrStore.get(el) ?? {};
  const rec = recs[attr];
  const current = el.getAttribute(attr);
  const from = rec && current === rec.to ? rec.from : current;
  recs[attr] = { from, to: value };
  attrStore.set(el, recs);
  el.setAttribute(attr, value);
}

function translateText(node) {
  const parent = node.parentElement;
  if (!parent || parent.closest(SKIP)) return;
  const rec = textStore.get(node);
  if (rec && node.nodeValue === rec.to) return;
  const raw = node.nodeValue;
  const lead = /^\s*/.exec(raw)[0];
  const trail = /\s*$/.exec(raw)[0];
  const core = raw.slice(lead.length, raw.length - trail.length);
  if (!core.trim()) return;
  const out = lookup(tidy(core));
  if (out == null) return;
  writeText(node, lead + out + trail);
}

function translateAttrs(el) {
  if ((el.localName === 'textarea' && !el.matches('.notranslate,[translate="no"]') ? el.parentElement ?? el : el).closest(SKIP)) return;   // what somebody types stays, but the hint in the box is ours
  for (const attr of ATTRS) {
    const value = el.getAttribute(attr);
    if (!value || !value.trim()) continue;
    const recs = attrStore.get(el);
    if (recs?.[attr] && el.getAttribute(attr) === recs[attr].to) continue;
    const out = lookup(tidy(value));
    if (out != null) writeAttr(el, attr, out);
  }
}

/** a sentence cut into pieces by inline markup is translated as one string */
function translateSkeleton(el) {
  const kids = [...el.childNodes];
  const els = kids.filter(c => c.nodeType === 1);
  if (!els.length || !els.every(e => INLINE.has(e.tagName))) return;
  const segs = [[]];
  for (const c of kids) {
    if (c.nodeType === 1) segs.push([]);
    else if (c.nodeType === 3 && c.nodeValue.trim()) segs[segs.length - 1].push(c);
  }
  if (segs.some(s => s.length > 1)) return;
  const key = tidy(segs.map(s => s[0]?.nodeValue ?? '').join(MARK)).replace(new RegExp(MARK, 'g'), '[#]');
  const out = lookup(key);
  if (out == null) return;
  const parts = out.split('[#]');
  if (parts.length !== segs.length) return;
  segs.forEach((seg, i) => {
    const node = seg[0];
    if (!node) return;
    const rec = textStore.get(node);
    if (rec && node.nodeValue === rec.to) return;
    const raw = node.nodeValue;
    const lead = /^\s*/.exec(raw)[0];
    const trail = /\s*$/.exec(raw)[0];
    writeText(node, lead + parts[i].trim() + trail);
  });
}

function translateTree(node) {
  if (node.nodeType === 3) { translateText(node); return; }
  if (node.nodeType !== 1) return;
  if (node.matches?.(SKIP)) { if (node.localName === 'textarea') translateAttrs(node); return; }
  translateAttrs(node);
  translateSkeleton(node);
  for (const child of node.childNodes) translateTree(child);
}

function restoreEnglish() {
  for (const [node, rec] of textStore) {
    if (node.isConnected && node.nodeValue === rec.to) node.nodeValue = rec.from;
    textStore.delete(node);
  }
  for (const [el, recs] of attrStore) {
    if (el.isConnected) {
      for (const [attr, rec] of Object.entries(recs)) if (el.getAttribute(attr) === rec.to) el.setAttribute(attr, rec.from);
    }
    attrStore.delete(el);
  }
}

const observer = new MutationObserver(records => {
  if (busy) return;
  busy = true;
  try {
    for (const r of records) {
      if (r.type === 'childList') for (const n of r.addedNodes) translateTree(n);
      else if (r.type === 'characterData') translateText(r.target);
      else if (r.type === 'attributes') translateAttrs(r.target);
    }
  } finally { busy = false; }
});

async function loadPack(code) {
  if (code === 'en') return {};
  try { return (await import(`./i18n/${code}.js`)).default ?? {}; }
  catch (err) { console.warn(`[i18n] no pack for ${code}`, err); return null; }
}

function detect() {
  let saved = null;
  try { saved = localStorage.getItem(STORE); } catch { /* private mode */ }
  if (saved && LANGS.some(l => l.code === saved)) return saved;
  for (const tag of navigator.languages ?? [navigator.language]) {
    if (!tag) continue;
    const exact = LANGS.find(l => l.code.toLowerCase() === tag.toLowerCase());
    if (exact) return exact.code;
    const base = tag.split('-')[0].toLowerCase();
    if (base === 'zh') return /tw|hk|mo|hant/i.test(tag) ? 'zh-TW' : 'zh-CN';
    const loose = LANGS.find(l => l.code.toLowerCase() === base);
    if (loose) return loose.code;
  }
  return 'en';
}

/** translate one string right away, filling {0}, {1}… with the values given */
export function t(text, ...values) {
  const out = lookup(tidy(String(text))) ?? String(text);
  return values.length ? out.replace(/\{(\d+)\}/g, (_, i) => values[Number(i)] ?? '') : out;
}

export const getLang = () => lang;

export async function setLang(code) {
  if (!LANGS.some(l => l.code === code)) return;
  const pack = await loadPack(code);
  if (pack == null) return;
  busy = true;
  try {
    restoreEnglish();
    dict = pack;
    patterns = buildPatterns();
    lang = code;
    document.documentElement.lang = code;
    try { localStorage.setItem(STORE, code); } catch { /* private mode */ }
    translateTree(document.body);
    for (const sel of pickers()) if (sel.value !== code) sel.value = code;
  } finally { busy = false; }
  window.dispatchEvent(new CustomEvent('circuitdynamix:lang', { detail: { lang: code } }));
}

// a page can have two: one in the top bar and one in the phone menu
const pickers = () => document.querySelectorAll('#lang-select, .lang-pick');
const buildPicker = () => pickers().forEach(fillPicker);
function fillPicker(sel) {
  sel.replaceChildren(...LANGS.map(l => {
    const o = document.createElement('option');
    o.value = l.code;
    o.textContent = l.name;
    return o;
  }));
  sel.value = lang;
  sel.addEventListener('change', () => setLang(sel.value));
}

window.addEventListener('storage', e => { if (e.key === STORE && e.newValue && e.newValue !== lang) setLang(e.newValue); });     // chosen in another tab

/** translate what is on the page now and keep translating what the app adds later */
export async function startI18n() {
  buildPicker();
  await setLang(detect());
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  window.circuitdynamix = { ...(window.circuitdynamix ?? {}), i18n: { t, setLang, getLang, LANGS } };
}
