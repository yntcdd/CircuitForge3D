// The people in the top bar of a shared circuit: one round button each, with a small
// card on hover, on a tap, or from the keyboard: name, username and the way to their profile. "See more"
// opens the rest (what they are doing, when they joined, their circuits). A click opens their profile page.
import { h, avatar, thumbEl } from './ui.js';
import { getProfile } from './account.js';
import { listPublishedBy } from './gallery.js';
import { PREBUILT_3D } from '../gallery-3d-map.js';

const WAIT = { '2d': 'Looking at the circuit diagram', flat: 'Looking at the board from above', '3d': 'Looking around' };

export function createPeople(host, session, loadProfile = getProfile, loadCircuits = listPublishedBy) {
  const profiles = new Map();                 // uid -> profile, or null for a guest
  const circuits = new Map();                 // uid -> what they published, newest first
  let people = [], drawn = '', open = null, pinned = false, timer = 0, shown = '', ownerId = null, more = false;
  const card = h('div', { class: 'person-card', role: 'group', 'aria-label': 'Who this is', hidden: true });
  document.body.append(card);

  const when = v => {
    const ms = v?.toMillis?.() ?? Number(v);
    return ms > 0 ? new Date(ms).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
  };
  const buttonOf = uid => [...host.children].find(b => b.dataset.uid === uid);

  // everything opens beside the shared circuit, not over it
  const link = (href, cls, ...kids) => h('a', { href, class: cls, target: '_blank', rel: 'noopener' }, kids);
  /** their newest public circuits */
  function publicCircuits(uid) {
    const list = circuits.get(uid);
    return [
      list?.length ? h('div', { class: 'person-circuits' }, h('b', {}, 'Public circuits'), list.slice(0, 3).map(c =>
        link(`app.html?c=${encodeURIComponent(c.id)}`, 'person-circuit',
          PREBUILT_3D[c.id] ? h('img', { class: 'thumb', src: PREBUILT_3D[c.id], alt: '' }) : thumbEl(c.thumb),
          h('span', {}, c.title || 'Untitled circuit')))) : null,
      list && !list.length ? h('p', {}, 'No public circuits yet') : null,
    ].filter(Boolean);
  }

  function paint() {
    const p = people.find(o => o.uid === open), btn = p && buttonOf(open);
    if (!btn) { close(); return; }
    const prof = profiles.get(p.uid), known = profiles.has(p.uid);
    const name = String(prof?.displayName || p.name || 'Someone').slice(0, 60);
    const joined = prof && when(prof.createdAt);
    const doing = String(p.doing || '').slice(0, 40);
    const key = JSON.stringify([p.uid, name, prof?.username, known, p.guest, joined, doing, p.view, p.photoURL, p.color, ownerId, more, circuits.get(p.uid)?.length]);
    if (!card.hidden && key === shown) return;      // only their pointer moved
    shown = key;
    const pic = avatar(name, p.photoURL, p.color);
    pic.classList.add('big');
    pic.style.borderColor = p.color;
    card.style.setProperty('--who', p.color);
    card.replaceChildren(
      h('div', { class: 'person-top' }, pic, h('div', {},
        h('strong', { class: 'notranslate' }, name),
        h('span', {}, prof?.username ? `@${prof.username}` : known || p.guest ? 'Guest, no account' : 'Loading profile…'))),
      ...(prof ? [link(`profile.html?u=${encodeURIComponent(p.uid)}`, 'person-more', 'Visit profile')] : []),
      ...(more ? [
        h('p', { class: 'person-now' }, doing ? `${doing[0].toUpperCase()}${doing.slice(1)}` : WAIT[p.view] ?? WAIT['3d']),
        p.uid === ownerId ? h('p', {}, 'Owns this circuit') : null,
        joined ? h('p', {}, `Joined ${joined}`) : null,
        ...(prof ? publicCircuits(p.uid) : []),
      ].filter(Boolean) : []),
      h('button', { type: 'button', class: 'person-see', 'aria-expanded': String(more), onclick: () => { more = !more; pinned = pinned || more; paint(); card.querySelector('.person-see')?.focus({ preventScroll: true }); } }, more ? 'See less' : 'See more'));
    card.hidden = false;
    const r = btn.getBoundingClientRect(), w = card.offsetWidth;
    card.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    card.style.top = `${r.bottom + 8}px`;
    for (const b of host.children) b.setAttribute('aria-expanded', String(b === btn));
  }
  function show(uid, pin = false) {
    clearTimeout(timer);
    if (uid !== open) more = false;
    open = uid; pinned = pin;
    paint();
    if (!profiles.has(uid)) {
      loadProfile(uid).then(p => { profiles.set(uid, p); if (open === uid) paint(); }, () => { /* offline: the next look tries again */ });
    }
    if (!circuits.has(uid)) loadCircuits(uid).then(l => { circuits.set(uid, l); if (open === uid) paint(); }, () => {});
  }
  function close() {
    clearTimeout(timer);
    open = null; pinned = more = false; card.hidden = true;
    for (const b of host.children) b.setAttribute('aria-expanded', 'false');
  }
  const closeSoon = () => { if (!pinned) { clearTimeout(timer); timer = setTimeout(close, 180); } };
  card.addEventListener('pointerenter', () => clearTimeout(timer));
  card.addEventListener('pointerleave', closeSoon);
  addEventListener('pointerdown', e => { if (open && !card.contains(e.target) && !host.contains(e.target)) close(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) close(); }, true);
  addEventListener('resize', close);

  function button(p) {
    const face = avatar(p.name, p.photoURL, p.color);
    face.removeAttribute('title');            // the card says it, and more
    if (face.tagName === 'IMG') face.alt = '';
    const b = h('button', { type: 'button', class: 'person', 'aria-label': `${p.name || 'Someone'}${p.guest ? ', guest' : ''}, here now`, 'aria-expanded': 'false' }, face);
    b.dataset.uid = p.uid;
    b.style.setProperty('--who', p.color);
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && !pinned) show(p.uid); });
    b.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') closeSoon(); });
    b.addEventListener('click', e => {
      // with a mouse the card is already there on hover, so a click goes to the whole profile page;
      // a finger, the keyboard and guests (who have no page) get the card, which has the button to it
      if (e.pointerType === 'mouse' && profiles.get(p.uid)) { window.open(`profile.html?u=${encodeURIComponent(p.uid)}`, '_blank', 'noopener'); return; }
      if (open === p.uid && pinned) close(); else show(p.uid, true);
    });
    return b;
  }

  // what someone is doing changes all the time; their button is only rebuilt when they themselves change
  session.onPeers(list => { people = list; if (open) paint(); });
  return {
    set(info) {
      people = info.others ?? [];
      ownerId = info.meta?.ownerId ?? null;
      const now = JSON.stringify(people.map(p => [p.uid, p.name, p.photoURL, p.color]));
      if (now !== drawn) { drawn = now; host.replaceChildren(...people.map(button)); }
      if (open) paint();
    },
  };
}
