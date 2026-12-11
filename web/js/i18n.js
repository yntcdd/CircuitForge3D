// Translations for the whole interface.
//
// A language pack is a plain object whose keys are the English strings of the app
// and whose values are the translations, so a missing entry simply stays English.
// The page is translated by walking the DOM: text nodes, the usual tooltip
// attributes, and sentences that are split by inline markup (a key may contain
// [#] where a <b>, <i> or <kbd> sits, and {0}, {1}… where a value is filled in).

const STORE = 'circuitforge.lang';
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
    out.push({ re: new RegExp(`^${src}$`), to });
  }
  return out;
}

/** the translation of one English string, or null when the pack has none */
function lookup(text) {
  const hit = dict[text];
  if (hit != null) return hit;
  for (const p of patterns) {
    const m = p.re.exec(text);
    if (m) return p.to.replace(/\{(\d+)\}/g, (_, i) => m[Number(i) + 1] ?? '');
  }
  return null;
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
  if (el.closest(SKIP)) return;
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
  if (node.matches?.(SKIP)) return;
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
    const sel = document.getElementById('lang-select');
    if (sel && sel.value !== code) sel.value = code;
  } finally { busy = false; }
  window.dispatchEvent(new CustomEvent('circuitforge:lang', { detail: { lang: code } }));
}

function buildPicker() {
  const sel = document.getElementById('lang-select');
  if (!sel) return;
  sel.replaceChildren(...LANGS.map(l => {
    const o = document.createElement('option');
    o.value = l.code;
    o.textContent = l.name;
    return o;
  }));
  sel.value = lang;
  sel.addEventListener('change', () => setLang(sel.value));
}

/** translate what is on the page now and keep translating what the app adds later */
export async function startI18n() {
  buildPicker();
  await setLang(detect());
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  window.circuitforge = { ...(window.circuitforge ?? {}), i18n: { t, setLang, getLang, LANGS } };
}
