// The parts of the page that belong to accounts, saving, sharing and the
// 2D view: the account menu, the circuit name, the save state, the people who
// are here, and opening a shared link.
import { h, avatar } from './ui.js';
import { pictureOf } from './pictures.js';
import { authDialog, importDialog, libraryDialog, shareDialog, togetherDialog, publishDialog, profileDialog } from './panels.js';
import { createPeople } from './people.js';
import { createGroup } from './group.js';
import { createProjectPanel } from './project.js';
import { linkRole } from './collab.js';
import { watchAuth, ensureProfile, signOutNow } from './account.js';
import { listLocal } from './local.js';
import { cloudEnabled } from './firebase.js';
import { galleryExampleById } from '../gallery_examples.js';
import { t } from '../i18n.js';

const DEFAULT_TITLE = 'Untitled circuit';

export function createShell(app, session) {
  const $ = id => document.getElementById(id);
  const titleEl = $('doc-title'), saveEl = $('save-state'), presenceEl = $('presence');
  const accountBtn = $('btn-account');
  const viewButtons = [...document.querySelectorAll('#view-switch button')];
  const copyBar = $('copy-bar'), copyBtn = $('copy-make');
  const people = createPeople(presenceEl, session);
  const group = createGroup(app, session);
  createProjectPanel(app, session);
  let menu = null, offeredCopy = false;

  const shownTitle = info => (info.title === DEFAULT_TITLE ? t(DEFAULT_TITLE) : info.title);
  const paintTitle = info => {
    if (document.activeElement !== titleEl) titleEl.value = shownTitle(info);
    document.title = `${shownTitle(info)} · Circuit Dynamix`;
  };
  window.addEventListener('circuitdynamix:lang', () => paintTitle(session.info()));

  const closeMenu = () => { menu?.remove(); menu = null; };
  window.addEventListener('pointerdown', e => {
    if (menu && !menu.contains(e.target) && !accountBtn.contains(e.target)) closeMenu();
  }, true);

  function openMenu() {
    closeMenu();
    const info = session.info();
    const items = [];
    if (info.user) {
      const name = info.profile?.displayName || info.user.displayName || 'Signed in';
      items.push(h('a', { class: 'menu-head', href: 'profile.html', title: 'Open my profile' },
        avatar(name, pictureOf(info.profile, info.user)),
        h('div', {}, h('b', {}, name), h('span', {}, info.user.email || `@${info.profile?.username ?? ''}`))));
      items.push(h('a', { class: 'menu-link', href: 'profile.html' }, 'My profile'));
      items.push(h('button', { type: 'button', onclick: () => { closeMenu(); profileDialog(app, session); } }, 'Account settings'));
      items.push(h('button', { type: 'button', onclick: () => { closeMenu(); libraryDialog(app, session, { tab: 'cloud' }); } }, 'My circuits'));
      items.push(h('button', { type: 'button', onclick: () => { closeMenu(); app.signOut(); } }, 'Sign out'));
    } else {
      items.push(h('p', { class: 'menu-note' }, 'Building, sharing and editing need no account. Sign in to keep your circuits on every device and publish to the gallery.'));
      items.push(h('button', { type: 'button', class: 'primary', onclick: () => { closeMenu(); authDialog(app, { onDone: () => {} }); } }, 'Sign in'));
      items.push(h('button', { type: 'button', onclick: () => { closeMenu(); authDialog(app, { mode: 'signup' }); } }, 'Create an account'));
    }
    menu = h('div', { class: 'menu' }, items);
    document.body.append(menu);
    const r = accountBtn.getBoundingClientRect();
    menu.style.top = `${r.bottom + 6}px`;
    menu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  }

  function statusText(i) {
    if (i.saving) return 'Saving…';
    if (i.error) return /offline|network|unavailable|failed/i.test(i.error) ? 'Offline — will retry' : `Not saved: ${i.error}`;
    if (i.role === 'viewer') return 'View only';
    if (i.role === 'commenter') return 'View and chat';
    if (i.kind === 'none') return 'Draft in this browser';
    if (i.dirty) return 'Unsaved changes';
    return i.kind === 'local' ? 'Saved in this browser' : i.user ? 'Saved to your account' : 'Saved online';
  }

  session.on(info => {
    paintTitle(info);
    saveEl.textContent = statusText(info);
    saveEl.classList.toggle('warn', !!info.error);
    saveEl.classList.toggle('ok', !info.error && !info.dirty && info.kind !== 'none');
    people.set(info);
    group.set(info);
    const name = info.profile?.displayName || info.user?.displayName;
    accountBtn.replaceChildren(...(info.user
      ? [avatar(name, pictureOf(info.profile, info.user)), h('span', { class: `acc-name${name ? ' notranslate' : ''}` }, name || 'Account')]
      : [h('span', {}, 'Sign in')]));
    accountBtn.classList.toggle('primary', !info.user);
    $('btn-share').disabled = false;
    $('btn-publish').hidden = $('menu-publish').hidden = !(info.kind === 'cloud' && info.role === 'owner');
    app.setReadOnlyUI?.(info.readOnly);
    copyBar.hidden = info.kind !== 'gallery';
    document.body.classList.toggle('from-gallery', info.kind === 'gallery');
  });

  accountBtn.addEventListener('click', openMenu);
  titleEl.addEventListener('change', () => session.rename(titleEl.value).catch(e => {
    app.toast(e.message ?? String(e), 'warn');
    titleEl.value = shownTitle(session.info());
  }));
  titleEl.addEventListener('keydown', e => { if (e.key === 'Enter') titleEl.blur(); });
  $('btn-share').addEventListener('click', async () => {
    if (session.info().kind !== 'gallery') { shareDialog(app, session); return; }
    try { await navigator.clipboard.writeText(location.href); app.toast('The link to this gallery circuit was copied.', 'good'); }
    catch { app.toast('Copy the link from the address bar to share this gallery circuit.'); }
  });
  copyBtn.addEventListener('click', async () => {
    copyBtn.disabled = true;
    try { await session.makeCopy(); app.toast('This is your own copy. Change anything you like: the original stays as it is.', 'good'); }
    catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    copyBtn.disabled = false;
  });
  $('btn-add-circuit').addEventListener('click', () => importDialog(app, session));
  $('btn-publish').addEventListener('click', () => publishDialog(app, session));
  for (const b of viewButtons) b.addEventListener('click', () => app.setView(b.dataset.view));
  $('btn-back3d').addEventListener('click', () => app.setView('3d'));
  app.onView(view => {
    $('btn-back3d').hidden = view === '3d' || app.isSplit();
    for (const b of viewButtons) b.classList.toggle('on', b.dataset.view === (app.isSplit() ? 'split' : view));
    $('btn-split').classList.toggle('on', app.isSplit());
    $('btn-split').setAttribute('aria-pressed', app.isSplit());
    $('split-bench').textContent = view === 'flat' ? '2D' : '3D';
    $('sim-hints').classList.toggle('sch', view === '2d');
  });

  /** sign-in state; resolves once the first answer has arrived */
  async function startAuth(onSignedIn) {
    const together = new URLSearchParams(location.search).has('together');
    if (together) history.replaceState(null, '', location.pathname);
    if (!cloudEnabled()) {
      if (together) app.toast('Accounts are unavailable because the cloud could not be reached.', 'warn');
      accountBtn.disabled = true;
      accountBtn.title = 'Accounts are unavailable because the cloud could not be reached.';
      return;
    }
    let first = true;
    const ready = new Promise(resolve => {
      watchAuth(async user => {
        if (!user) { session.setUser(null, null); if (first) resolve(); first = false; return; }
        const profile = await ensureProfile(user).catch(() => null);
        await session.setUser(user, profile);
        if (!offeredCopy) {
          offeredCopy = true;
          listLocal().then(list => {
            if (list.length) app.toast(`You have ${list.length} circuit${list.length === 1 ? '' : 's'} saved in this browser. Open Circuits to copy them to your account.`, 'good', 9000);
          }).catch(() => {});
        }
        if (first) resolve();
        first = false;
        onSignedIn?.(user);
      }, guest => session.setGuest(guest)).catch(err => {
        console.warn('[accounts]', err);
        if (first) resolve();
        first = false;
      });
    });
    await ready;
    if (together) togetherDialog(app, session);
    // the landing page's Sign in button opens this page with ?signin=1
    if (new URLSearchParams(location.search).has('signin') && !session.info().user) {
      history.replaceState(null, '', location.pathname);
      authDialog(app, {});
    }
  }

  const BOARD_TYPES = new Set(['arduino', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico']);
  /** ?example=<id> opens one of the built-in gallery examples; an Arduino one brings its sketch editor */
  async function openExampleLink() {
    const eid = new URLSearchParams(location.search).get('example');
    if (!eid) return false;
    const ex = galleryExampleById(eid);
    const own = new URLSearchParams(location.search).has('copy');         // from “Try it in the editor”: straight to a copy
    if (own || !ex) history.replaceState(null, '', location.pathname);
    if (!ex) { app.toast('That example circuit could not be found.', 'warn'); return true; }
    try {
      if (own) await session.openExample(ex); else await session.openGallery(ex);
      app.frameAll?.();
      const board = ex.state.parts.find(p => BOARD_TYPES.has(p.type));
      if (board && !own && window.innerWidth <= 1100) app.runAllCode?.();      // no room for the project panel, the circuit and the code side by side
      else if (board) {
        app.openCode?.(board.id);
        app.frameAll?.();      // again, now that the code editor has taken its space
        setTimeout(() => app.runCode?.(), 140);
      }
      if (own) app.toast(!board ? `Opened “${ex.title}”.` : `Opened “${ex.title}” — the Arduino sketch is running. Edit it and press Run sketch.`, 'good', 6500);
    } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    return true;
  }

  /** ?c=<circuit>&k=<key>&r=<role> opens a circuit somebody shared or published */
  async function openShareLink() {
    const q = new URLSearchParams(location.search);
    const cid = q.get('c'), key = q.get('k');
    if (!cid) return false;
    const role = linkRole(q.get('r'));
    const open = async () => {
      try {
        const got = await session.openCloud(cid, { key, role });
        if (got === 'gallery') { app.frameAll?.(); return; }                 // the address stays, so a refresh opens it again
        app.toast(got === 'owner' ? 'Opened your circuit.' : 'You joined the shared circuit.', 'good');
        history.replaceState(null, '', location.pathname);
      } catch (e) {
        if (e.message === 'SIGN_IN_REQUIRED') {
          history.replaceState(null, '', location.pathname);
          authDialog(app, { message: 'Sign in to open the circuit that was shared with you.', onDone: open });
        } else app.toast(e.message ?? String(e), 'warn');
      }
    };
    await open();
    return true;
  }

  return {
    startAuth, openShareLink, openExampleLink,
    async signOut() {
      if (session.info().kind === 'cloud') await session.leave();
      await signOutNow().catch(e => app.toast(e.message ?? String(e), 'warn'));
    },
  };
}
