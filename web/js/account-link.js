// The home and course pages: turns their "Sign in" links into your picture and name while you are signed in.
// What was shown last time is kept in this browser, so the right thing is there at once and is then checked.
import { h, avatar } from './platform/ui.js';
import { pictureOf } from './platform/pictures.js';
import { nameFor } from './platform/names.js';
import { presenceColor } from './platform/collab.js';
import { SIGNED_IN_KEY as KEY } from './platform/config.js';

const links = [...document.querySelectorAll('a[href="app.html?signin=1"]')];
const remembered = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

function show(me) {
  for (const a of links) {
    a.href = me ? 'profile.html' : 'app.html?signin=1';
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
async function check() {
  const me = remembered();
  show(me);
  if (watching) return;
  // someone who never signed in or shared here has no Firebase storage: do not download it just to find that out
  const dbs = me ? null : await indexedDB.databases?.().catch(() => null);
  if (!me && dbs && !dbs.some(d => d.name === 'firebaseLocalStorageDb')) return;
  watching = true;
  try {
    const { watchAuth, getProfile } = await import('./platform/account.js');
    await watchAuth(async user => {
      if (!user) return show(null);
      if (!remembered()?.name) show({});
      const profile = await getProfile(user.uid);
      const now = { uid: user.uid, name: profile?.displayName || nameFor(user.uid), photo: pictureOf(profile, user), color: presenceColor(user.uid) };
      if (remembered()?.uid !== user.uid) return;                        // signed out while the profile was loading
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* storage is off: it is looked up again next time */ }
      show(now);
    });
  } catch (e) { watching = false; console.warn('[account] could not check who is signed in:', e); }
}
check();
addEventListener('pageshow', e => { if (e.persisted) check(); });                  // back button after signing in
addEventListener('storage', e => { if (e.key === KEY) check(); });                 // signed in or out in another tab
