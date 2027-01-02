// The home, course, parts and documentation pages: "Sign in" opens the sign-in box right there, so you stay on the page you were
// reading, and the links turn into your picture and name while you are signed in.
// What was shown last time is kept in this browser, so the right thing is there at once and is then checked.
import { h, avatar, showMyLinks } from './platform/ui.js';
import { pictureOf } from './platform/pictures.js';
import { nameFor } from './platform/names.js';
import { presenceColor } from './platform/collab.js';
import { SIGNED_IN_KEY as KEY } from './platform/config.js';

const links = [...document.querySelectorAll('a[data-signin]')];
const remembered = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

function show(me) {
  showMyLinks(!!me);
  for (const a of links) {
    a.href = me ? 'profile.html' : 'profile.html?signin=1';
    a.classList.toggle('me', !!me);
    if (me?.name && a.closest('.acts, .sh-acts')) {
      const pic = avatar(me.name, me.photo, me.color);
      pic.removeAttribute('title');
      if (pic.tagName === 'IMG') pic.alt = ''; else pic.setAttribute('aria-hidden', 'true');
      a.title = 'My profile';
      a.replaceChildren(pic, h('span', { class: 'acc-name notranslate' }, me.name));
    } else {
      a.removeAttribute('title');
      a.textContent = me ? 'My profile' : 'Sign in';
    }
  }
}

let watching = false;
async function check(now = false) {
  const me = remembered();
  show(me);
  if (watching) return;
  // someone who never signed in or shared here has no Firebase storage: do not download it just to find that out
  const dbs = me || now ? null : await indexedDB.databases?.().catch(() => null);
  if (!me && dbs && !dbs.some(d => d.name === 'firebaseLocalStorageDb')) return;
  watching = true;
  try {
    const { watchAuth, ensureProfile } = await import('./platform/account.js');
    await watchAuth(async user => {
      if (!user) return show(null);
      if (!remembered()?.name) show({});
      const profile = await ensureProfile(user).catch(() => null);        // the first time, this makes the profile
      const now = { uid: user.uid, name: profile?.displayName || nameFor(user.uid), photo: pictureOf(profile, user), color: presenceColor(user.uid) };
      if (remembered()?.uid !== user.uid) return;                        // signed out while the profile was loading
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* storage is off: it is looked up again next time */ }
      show(now);
    });
  } catch (e) { watching = false; console.warn('[account] could not check who is signed in:', e); }
}
check();

function note(text) {
  const el = h('div', { class: 'sign-note', role: 'status' }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 5000);
}
let opening = false;
for (const a of links) a.addEventListener('click', async e => {
  if (a.classList.contains('me') || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (opening) return;
  opening = true;
  try {
    const { authDialog } = await import('./platform/panels.js');
    const m = authDialog({ toast: note }, { onDone: () => { check(true); note('You are signed in.'); } });
    m.el.querySelector('button.google:not([hidden]), input')?.focus({ preventScroll: true });
  } catch (err) { console.warn('[account] could not open the sign-in box:', err); location.href = a.href; }
  opening = false;
});
addEventListener('pageshow', e => { if (e.persisted) check(); });                  // back button after signing in
addEventListener('storage', e => { if (e.key === KEY) check(); });                 // signed in or out in another tab
