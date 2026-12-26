// The people in the top bar of a shared circuit: one round button each, with a small
// profile card on hover, on a tap, or from the keyboard.
import { h, avatar } from './ui.js';
import { getProfile } from './account.js';

const WAIT = { '2d': 'Looking at the circuit diagram', flat: 'Looking at the board from above', '3d': 'Looking around' };

export function createPeople(host, session, loadProfile = getProfile) {
  const profiles = new Map();                 // uid -> profile, or null for a guest
  let people = [], drawn = '', open = null, pinned = false, timer = 0, shown = '', ownerId = null;
  const card = h('div', { class: 'person-card', role: 'group', 'aria-label': 'Who this is', hidden: true });
  document.body.append(card);

  const when = v => {
    const ms = v?.toMillis?.() ?? Number(v);
    return ms > 0 ? new Date(ms).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
  };
  const buttonOf = uid => [...host.children].find(b => b.dataset.uid === uid);

  function paint() {
    const p = people.find(o => o.uid === open), btn = p && buttonOf(open);
    if (!btn) { close(); return; }
    const prof = profiles.get(p.uid), known = profiles.has(p.uid);
    const name = String(prof?.displayName || p.name || 'Someone').slice(0, 60);
    const joined = prof && when(prof.createdAt);
    const doing = String(p.doing || '').slice(0, 40);
    const key = JSON.stringify([p.uid, name, prof?.username, known, joined, doing, p.view, p.photoURL, p.color, ownerId]);
    if (!card.hidden && key === shown) return;      // only their pointer moved
    shown = key;
    const pic = avatar(name, prof?.photoURL || p.photoURL, p.color);
    pic.classList.add('big');
    pic.style.borderColor = p.color;
    card.style.setProperty('--who', p.color);
    card.replaceChildren(
      h('div', { class: 'person-top' }, pic, h('div', {},
        h('strong', {}, name),
        h('span', {}, prof?.username ? `@${prof.username}` : known ? 'Guest, no account' : 'Loading profile…'))),
      h('p', { class: 'person-now' }, doing ? `${doing[0].toUpperCase()}${doing.slice(1)}` : WAIT[p.view] ?? WAIT['3d']),
      ...(p.uid === ownerId ? [h('p', {}, 'Owns this circuit')] : []),
      ...(joined ? [h('p', {}, `Joined ${joined}`)] : []),
      ...(prof ? [h('a', { href: `profile.html?u=${encodeURIComponent(p.uid)}`, target: '_blank', rel: 'noopener' }, 'See profile')] : []));
    card.hidden = false;
    const r = btn.getBoundingClientRect(), w = card.offsetWidth;
    card.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    card.style.top = `${r.bottom + 8}px`;
    for (const b of host.children) b.setAttribute('aria-expanded', String(b === btn));
  }
  function show(uid, pin = false) {
    clearTimeout(timer);
    open = uid; pinned = pin;
    paint();
    if (!profiles.has(uid)) {
      loadProfile(uid).then(p => { profiles.set(uid, p); if (open === uid) paint(); }, () => { /* offline: the next look tries again */ });
    }
  }
  function close() {
    clearTimeout(timer);
    open = null; pinned = false; card.hidden = true;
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
    const b = h('button', { type: 'button', class: 'person', 'aria-label': `${p.name || 'Someone'}, here now`, 'aria-expanded': 'false' }, face);
    b.dataset.uid = p.uid;
    b.style.setProperty('--who', p.color);
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && !pinned) show(p.uid); });
    b.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') closeSoon(); });
    b.addEventListener('click', () => { if (open === p.uid && pinned) close(); else show(p.uid, true); });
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
