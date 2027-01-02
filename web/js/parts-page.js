// Parts page: a picture of every part, what it does and how to use it, with a search box and a list of the kinds.
import { INFO, PART_GROUPS } from './parts-catalog.js';
import { PART_ABOUT, PART_USE } from './parts-guide.js';
import { PINOUT, PIN_NOTE, NUMBERED } from './pinouts.js';
import { drawPinout } from './pinout-draw.js';
import { t } from './i18n.js';

const text = document.getElementById('text'), toc = document.getElementById('toc'), find = document.getElementById('find'), none = document.getElementById('none');
const fold = toc.querySelector('details'), small = matchMedia('(max-width: 900px)');
const el = (tag, cls, words) => { const e = document.createElement(tag); if (cls) e.className = cls; if (words) e.textContent = words; return e; };

/** the drawing of the pins, and under it what each one is for */
function pinout(type) {
  const box = el('div', 'pinout'), list = PINOUT[type];
  box.append(el('h4', '', 'Pinout'));
  if (PIN_NOTE[type]) box.append(el('p', '', PIN_NOTE[type]));
  const pic = el('div', 'pin-pic'), pins = el('ul', 'pins');
  pic.dataset.type = type;
  if (!list) { box.append(pic); return box; }
  list.forEach(([id, name, text], i) => {
    const li = el('li'), head = el('b'), num = NUMBERED.has(type) ? (type === 'sevenseg' ? i + 1 : id) : '';
    if (num) head.append(el('i', '', num));
    // a name that is only the number of the pin is not said twice
    if (String(num) !== name) head.append(el('span', '', name));
    li.append(head, el('span', '', text));
    pins.append(li);
  });
  box.append(pic, pins);
  return box;
}
/** the names inside a drawing are not on the page as text, so it is drawn again in a new language */
const draw = () => { for (const pic of document.querySelectorAll('.pin-pic')) pic.innerHTML = drawPinout(pic.dataset.type, t).join(''); };
const plain = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

const done = new Set();
const groups = PART_GROUPS.map(([name, types]) => {
  const box = el('section'), list = el('ul', 'pg'), link = el('a', '', name);
  box.id = plain(name).replace(/[^a-z0-9]+/g, '-');
  link.href = '#' + box.id;
  const items = types.filter(t => !done.has(t) && done.add(t)).map(type => {      // the breadboard supply is listed under two headings
    // closed at first: a click on the row opens the rest
    const li = el('li'), more = el('details'), row = el('summary'), pic = el('img'), name = el('div'), body = el('div', 'pg-more'), what = el('div'), how = el('div');
    li.id = type;
    pic.src = `assets/thumbs/${type}.png?v=28`; pic.alt = ''; pic.loading = 'lazy'; pic.width = 120; pic.height = 90;
    name.append(el('h3', '', INFO[type].name), el('p', 'spec', INFO[type].spec));
    row.append(pic, name);
    what.append(el('h4', '', 'What it does'), el('p', '', PART_ABOUT[type]));
    how.append(el('h4', '', 'How to use it'), el('p', '', PART_USE[type]));
    body.append(what, how, pinout(type));
    more.append(row, body);
    li.append(more);
    list.append(li);
    return li;
  });
  box.append(el('h2', '', name), list);
  text.insertBefore(box, none);
  toc.querySelector('.grp').append(link);
  return { box, link, items, name };
});

// the number of parts in the library, under the title
const partsCount = document.getElementById('parts-count');
const showPartsCount = () => { partsCount.textContent = done.size === 1 ? t('1 part') : t('{0} parts', done.size); };
showPartsCount();

draw();
addEventListener('circuitdynamix:lang', () => { draw(); showPartsCount(); });

const fit = () => { fold.open = !small.matches; };
small.addEventListener('change', fit); fit();
fold.addEventListener('click', e => { if (small.matches && e.target.closest('a')) fold.open = false; });

/** marks the kind that is being read */
function follow() {
  const shown = groups.filter(g => !g.box.hidden), end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const now = end ? shown.at(-1) : shown.filter(g => g.box.getBoundingClientRect().top < 140).at(-1) ?? shown[0];
  for (const g of groups) g === now ? g.link.setAttribute('aria-current', 'true') : g.link.removeAttribute('aria-current');
}
addEventListener('scroll', follow, { passive: true }); follow();

find.addEventListener('input', () => {
  const words = plain(find.value).split(/\s+/).filter(Boolean);
  for (const g of groups) {
    // the words on the page are searched, so a translated page is searched in its own language
    for (const li of g.items) { const hay = plain(`${g.box.firstChild.textContent} ${g.name} ${li.id} ${INFO[li.id].name} ${li.textContent}`); li.hidden = !words.every(w => hay.includes(w)); }
    g.box.hidden = g.link.hidden = g.items.every(li => li.hidden);
  }
  none.hidden = groups.some(g => !g.box.hidden);
  follow();
});

// the list is built after the page opened, so a link to one part has to be followed here
function followLink() {
  const to = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!to) return;
  const part = to.matches('.pg > li') && to.querySelector('details');
  if (part) part.open = true;
  to.scrollIntoView({ behavior: 'instant' });
}
followLink();
addEventListener('hashchange', followLink);
