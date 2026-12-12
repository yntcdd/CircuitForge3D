// The dialogs: sign in, the circuit library (this browser / account / shared),
// sharing, publishing to the gallery, and the profile.
import { h, modal, confirmDialog, promptDialog, spinner, timeAgo, thumbEl, field, errorBox } from './ui.js';
import * as account from './account.js';
import * as cloud from './cloud.js';
import * as collab from './collab.js';
import * as gallery from './gallery.js';
import { listLocal, getLocal, renameLocal, duplicateLocal, deleteLocal } from './local.js';
import { GALLERY_CATEGORIES } from './config.js';

const download = (name, data) => {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fileName = title => `${String(title || 'circuit').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'circuit'}.json`;

// ------------------------------------------------------------------ sign in
export function authDialog(app, { message, onDone } = {}) {
  let mode = 'signin';
  const err = errorBox();
  const email = h('input', { type: 'email', class: 'field', autocomplete: 'email', placeholder: 'you@example.com', required: true });
  const pass = h('input', { type: 'password', class: 'field', autocomplete: 'current-password', required: true });
  const name = h('input', { type: 'text', class: 'field', maxLength: 40, placeholder: 'Your name' });
  const submit = h('button', { type: 'submit', class: 'primary' });
  const form = h('form', { class: 'form', onsubmit: e => { e.preventDefault(); run(); } });

  const m = modal({ title: 'Sign in to CircuitForge', sub: message ?? 'You can build and save circuits without an account. Signing in adds cloud saving, sharing and the gallery.' });

  async function run() {
    err.show('');
    m.setBusy(true);
    try {
      if (mode === 'reset') {
        await account.sendPasswordReset(email.value.trim());
        app.toast('Check your email for the link to choose a new password.', 'good');
        mode = 'signin';
        draw();
      } else if (mode === 'signup') {
        await account.createAccount(name.value.trim(), email.value.trim(), pass.value);
        m.close();
        onDone?.();
      } else {
        await account.signInWithEmail(email.value.trim(), pass.value);
        m.close();
        onDone?.();
      }
    } catch (e) {
      err.show(account.authMessage(e));
    }
    m.setBusy(false);
  }

  async function google() {
    err.show('');
    m.setBusy(true);
    try { await account.signInWithGoogle(); m.close(); onDone?.(); }
    catch (e) { err.show(account.authMessage(e)); }
    m.setBusy(false);
  }

  function draw() {
    submit.textContent = mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in';
    pass.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    form.replaceChildren(...[
      mode === 'signup' ? field('Name', name) : null,
      field('Email', email),
      mode === 'reset' ? null : field('Password', pass),
      err,
      h('div', { class: 'dbtns' }, h('span', { style: { flex: '1' } }), submit),
    ].filter(Boolean));
    m.setBody(
      h('button', { type: 'button', class: 'google', onclick: google }, h('span', { class: 'g' }, 'G'), 'Continue with Google'),
      h('div', { class: 'or' }, h('span', {}, mode === 'reset' ? 'reset with email' : 'or with email')),
      form,
      h('div', { class: 'links' },
        mode === 'signin' ? h('button', { type: 'button', class: 'link', onclick: () => { mode = 'signup'; draw(); } }, 'Create an account') : null,
        mode === 'signin' ? h('button', { type: 'button', class: 'link', onclick: () => { mode = 'reset'; draw(); } }, 'Forgot your password?') : null,
        mode !== 'signin' ? h('button', { type: 'button', class: 'link', onclick: () => { mode = 'signin'; draw(); } }, 'Back to sign in') : null),
    );
  }
  draw();
  return m;
}

// ------------------------------------------------------------------ library
export async function libraryDialog(app, session, { tab, onChanged } = {}) {
  const m = modal({ title: 'Circuits', wide: true, body: spinner() });
  const info = session.info();
  let active = tab ?? (info.user ? 'cloud' : 'local');

  const tabs = [
    ['local', 'This browser'],
    ['cloud', 'My account'],
    ['shared', 'Shared with me'],
  ];

  async function openItem(item) {
    m.setBusy(true);
    try {
      if (active === 'local') await session.openLocal(item.id);
      else await session.openCloud(item.id);
      app.toast(`Opened “${esc(item.title ?? 'Untitled circuit')}”.`, 'good');
      m.close();
    } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    m.setBusy(false);
  }

  async function saveCurrent() {
    m.setBusy(true);
    try {
      if (active === 'local') await session.saveAsLocal(session.info().title);
      else await session.saveToCloud(session.info().title);
      app.toast(active === 'local' ? 'Saved in this browser.' : 'Saved to your account.', 'good');
      await draw();
      onChanged?.();
    } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    m.setBusy(false);
  }

  async function itemActions(item) {
    const buttons = [h('button', { type: 'button', class: 'primary', onclick: () => openItem(item) }, 'Open')];
    const mine = active !== 'shared';
    if (mine) {
      buttons.push(h('button', { type: 'button', onclick: async () => {
        const title = await promptDialog('Circuit name', item.title);
        if (!title) return;
        try {
          if (active === 'local') await renameLocal(item.id, title);
          else await cloud.updateCircuitMeta(item.id, { title });
          if (session.info().id === item.id) session.rename(title).catch(() => {});
          await draw();
          onChanged?.();
        } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, 'Rename'));
      buttons.push(h('button', { type: 'button', onclick: async () => {
        try {
          if (active === 'local') await duplicateLocal(item.id);
          else await cloud.duplicateCircuit(item.id, { uid: info.user.uid, name: session.info().profile?.displayName });
          app.toast('Copy made.', 'good');
          await draw();
        } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, 'Duplicate'));
    }
    buttons.push(h('button', { type: 'button', onclick: async () => {
      try {
        const data = active === 'local' ? (await getLocal(item.id))?.state : (await cloud.getCircuit(item.id)).state;
        if (data) download(fileName(item.title), data);
      } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    } }, 'Export'));
    if (mine) {
      buttons.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
        if (!await confirmDialog(`Delete “${item.title}”? This cannot be undone.`)) return;
        try {
          if (active === 'local') { if (session.info().id === item.id) await session.leave(); await deleteLocal(item.id); }
          else await cloud.deleteCircuit(item.id);
          app.toast('Circuit deleted.');
          await draw();
          onChanged?.();
        } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, 'Delete'));
    }
    return buttons;
  }

  async function draw() {
    const now = session.info();
    const list = h('div', { class: 'lib-list' });
    let items = [], note = null;
    if (active === 'local') {
      items = await listLocal();
    } else if (!now.user) {
      note = h('p', { class: 'sub' }, 'Sign in to see the circuits saved in your account.');
    } else {
      try {
        items = active === 'cloud' ? await cloud.listMyCircuits(now.user.uid) : await cloud.listSharedWithMe(now.user.uid);
      } catch (e) { note = h('p', { class: 'form-error' }, e.message ?? String(e)); }
    }
    if (note) list.append(note);
    else if (!items.length) list.append(h('p', { class: 'sub' }, active === 'local' ? 'Nothing saved in this browser yet.' : active === 'cloud' ? 'Your account has no circuits yet.' : 'Nobody has shared a circuit with you yet.'));
    for (const item of items) {
      list.append(h('div', { class: 'lib-item' },
        thumbEl(item.thumb),
        h('div', { class: 'lib-meta' },
          h('b', {}, item.title || 'Untitled circuit'),
          h('span', {}, `${item.partCount ?? 0} parts · ${item.wireCount ?? 0} wires · ${timeAgo(item.updatedAt)}`),
          active === 'shared' ? h('span', {}, `by ${item.ownerName ?? 'someone'} · you can ${item.myRole === 'viewer' ? 'view' : 'edit'}`) : null,
          item.published ? h('span', { class: 'tag' }, `In the gallery · ${item.likeCount ?? 0} ♥`) : null),
        h('div', { class: 'lib-actions' }, await itemActions(item))));
    }

    const bar = h('div', { class: 'lib-bar' },
      h('div', { class: 'tabs' }, tabs.map(([id, label]) => h('button', {
        type: 'button', class: `tab${id === active ? ' sel' : ''}`,
        onclick: () => { active = id; draw(); },
      }, label))),
      h('div', { class: 'lib-tools' },
        active !== 'shared' ? h('button', { type: 'button', class: 'primary', onclick: saveCurrent }, active === 'local' ? 'Save current circuit here' : 'Save current circuit to my account') : null,
        active === 'local' ? h('button', { type: 'button', onclick: () => app.importFile() }, 'Import a file…') : null,
        active === 'local' && now.user ? h('button', { type: 'button', onclick: async () => {
          m.setBusy(true);
          try { const n = await session.copyLocalToCloud(); app.toast(n ? `Copied ${n} circuit${n === 1 ? '' : 's'} to your account.` : 'There is nothing here to copy.', 'good'); active = 'cloud'; await draw(); }
          catch (e) { app.toast(e.message ?? String(e), 'warn'); }
          m.setBusy(false);
        } }, 'Copy all to my account') : null,
        !now.user && active !== 'local' ? h('button', { type: 'button', class: 'primary', onclick: () => { m.close(); authDialog(app, { onDone: () => libraryDialog(app, session, { tab: active }) }); } }, 'Sign in') : null));
    m.setBody(bar, list);
  }

  await draw();
  return m;
}

// ------------------------------------------------------------------ sharing
export async function shareDialog(app, session) {
  const info = session.info();
  if (info.kind !== 'cloud') {
    const m = modal({
      title: 'Share this circuit',
      sub: 'Sharing needs the circuit saved in your account, so other people can open it from any device.',
      actions: [
        h('span', { style: { flex: '1' } }),
        h('button', { type: 'button', onclick: () => m.close() }, 'Not now'),
        h('button', { type: 'button', class: 'primary', onclick: async () => {
          if (!session.info().user) { m.close(); authDialog(app, { message: 'Sign in to save this circuit to your account and share it.', onDone: () => shareDialog(app, session) }); return; }
          try { await session.saveToCloud(session.info().title); m.close(); shareDialog(app, session); }
          catch (e) { app.toast(e.message ?? String(e), 'warn'); }
        } }, 'Save to my account'),
      ],
    });
    return m;
  }

  const m = modal({ title: 'Share and collaborate', wide: true, body: spinner() });
  const cid = info.id;

  async function draw() {
    const now = session.info();
    const meta = now.meta ?? {};
    const share = meta.share ?? { enabled: false, key: '', role: 'editor' };
    const members = await collab.listMembers(cid).catch(() => []);
    const isOwner = now.role === 'owner';
    const body = [];

    if (isOwner) {
      const roleSel = h('select', { class: 'field', onchange: async () => {
        try { await collab.setLinkRole(cid, share.key, roleSel.value); app.toast('Link permissions updated.', 'good'); }
        catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, h('option', { value: 'editor', selected: share.role !== 'viewer' }, 'can edit'), h('option', { value: 'viewer', selected: share.role === 'viewer' }, 'can view and simulate only'));
      const link = h('input', { class: 'field', readonly: true, value: share.enabled ? collab.shareLink(cid, share.key, share.role) : '' });
      body.push(
        h('div', { class: 'share-row' },
          h('button', { type: 'button', class: `toggle${share.enabled ? ' on' : ''}`, onclick: async () => {
            try {
              if (share.enabled) {
                if (!await confirmDialog('Stop sharing? The link stops working and everyone who joined loses access.', { ok: 'Stop sharing' })) return;
                await collab.stopSharing(cid);
              } else await collab.enableSharing(cid, 'editor');
              await draw();
            } catch (e) { app.toast(e.message ?? String(e), 'warn'); }
          } }, share.enabled ? 'Link sharing is on' : 'Link sharing is off'),
          share.enabled ? h('label', { class: 'inline' }, 'People with the link ', roleSel) : null),
        share.enabled ? h('div', { class: 'share-row' },
          link,
          h('button', { type: 'button', class: 'primary', onclick: async () => {
            try { await navigator.clipboard.writeText(link.value); app.toast('Link copied.', 'good'); }
            catch { link.select(); app.toast('Press Ctrl+C to copy the link.'); }
          } }, 'Copy link'),
          h('button', { type: 'button', onclick: async () => {
            if (!await confirmDialog('Make a new link? The old link stops working for everyone.', { ok: 'New link', danger: false })) return;
            try { await collab.resetShareLink(cid, share.role); app.toast('A new link is ready.', 'good'); await draw(); }
            catch (e) { app.toast(e.message ?? String(e), 'warn'); }
          } }, 'New link')) : null,
        share.enabled ? h('p', { class: 'dfoot' }, 'Anyone who opens the link and signs in joins with the permission chosen here. You can change or remove them at any time.') : null,
      );
    } else {
      body.push(h('p', { class: 'sub' }, `You can ${now.role === 'viewer' ? 'view and simulate' : 'edit'} this circuit. It belongs to ${meta.ownerName ?? 'someone else'}.`));
    }

    if (members.length) {
      body.push(h('div', { class: 'saved-group' }, 'People with access'));
      const rows = members.map(mem => {
        const roleSelect = h('select', { class: 'field small', onchange: async () => {
          try { await collab.setMemberRole(cid, mem.uid, roleSelect.value); app.toast('Permission updated.', 'good'); }
          catch (e) { app.toast(e.message ?? String(e), 'warn'); }
        } }, h('option', { value: 'editor', selected: mem.role !== 'viewer' }, 'can edit'), h('option', { value: 'viewer', selected: mem.role === 'viewer' }, 'can view'));
        return h('div', { class: 'member' },
          h('span', { class: 'avatar', style: { background: collab.presenceColor(mem.uid) } }, (mem.name ?? '?').slice(0, 1).toUpperCase()),
          h('span', { class: 'member-name' }, mem.name ?? 'Someone'),
          isOwner ? roleSelect : h('span', { class: 'tag' }, mem.role === 'viewer' ? 'can view' : 'can edit'),
          isOwner
            ? h('button', { type: 'button', class: 'danger', onclick: async () => {
              if (!await confirmDialog(`Remove ${mem.name ?? 'this person'}? They will no longer be able to open the circuit.`, { ok: 'Remove' })) return;
              try { await collab.removeMember(cid, mem.uid); await draw(); }
              catch (e) { app.toast(e.message ?? String(e), 'warn'); }
            } }, 'Remove')
            : null);
      });
      body.push(h('div', { class: 'members' }, rows));
    }
    const here = now.others ?? [];
    if (here.length) body.push(h('p', { class: 'dfoot' }, `Here right now: ${here.map(o => o.name).join(', ')}`));

    const actions = [];
    if (isOwner && share.enabled) {
      actions.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
        if (!await confirmDialog('Stop sharing? The link stops working and everyone who joined loses access.', { ok: 'Stop sharing' })) return;
        try { await collab.stopSharing(cid); app.toast('Sharing stopped.'); m.close(); }
        catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, 'Stop sharing'));
    }
    if (!isOwner) {
      actions.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
        if (!await confirmDialog('Leave this shared circuit? You will need the link again to rejoin.', { ok: 'Leave' })) return;
        try { await collab.removeMember(cid, now.user.uid); await session.leave(); m.close(); app.toast('You left the shared circuit.'); }
        catch (e) { app.toast(e.message ?? String(e), 'warn'); }
      } }, 'Leave'));
    }
    actions.push(h('span', { style: { flex: '1' } }), h('button', { type: 'button', onclick: () => m.close() }, 'Done'));
    m.foot.replaceChildren(...actions);
    m.setBody(...body);
  }

  await draw();
  return m;
}

// ------------------------------------------------------------------ gallery publishing
export async function publishDialog(app, session) {
  const info = session.info();
  if (info.kind !== 'cloud' || info.role !== 'owner') {
    app.toast('Save the circuit in your own account before publishing it.', 'warn');
    return null;
  }
  const meta = info.meta ?? {};
  const cat = h('select', { class: 'field' }, GALLERY_CATEGORIES.map(c => h('option', { value: c, selected: c === meta.category }, c)));
  const desc = h('textarea', { class: 'field', rows: 4, maxLength: 600, placeholder: 'What does it do? How do you use it?' }, meta.description ?? '');
  const err = errorBox();
  const m = modal({
    title: meta.published ? 'Published in the gallery' : 'Publish to the gallery',
    sub: 'Anyone can look at a published circuit, with or without an account. Your own copy stays private.',
    body: h('div', { class: 'form' }, field('Category', cat), field('Description', desc), err),
  });
  const publish = async () => {
    m.setBusy(true);
    try {
      await gallery.publishCircuit(info.id, { category: cat.value, description: desc.value });
      app.toast('Published. It is in the gallery now.', 'good');
      m.close();
    } catch (e) { err.show(e.message ?? String(e)); }
    m.setBusy(false);
  };
  const actions = [];
  if (meta.published) {
    actions.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
      if (!await confirmDialog('Remove this circuit from the gallery? People who saved a copy keep it.', { ok: 'Unpublish' })) return;
      try { await gallery.unpublishCircuit(info.id); app.toast('Removed from the gallery.'); m.close(); }
      catch (e) { app.toast(e.message ?? String(e), 'warn'); }
    } }, 'Unpublish'));
  }
  actions.push(h('span', { style: { flex: '1' } }), h('button', { type: 'button', onclick: () => m.close() }, 'Cancel'),
    h('button', { type: 'button', class: 'primary', onclick: publish }, meta.published ? 'Save changes' : 'Publish'));
  m.foot.replaceChildren(...actions);
  return m;
}

// ------------------------------------------------------------------ profile
export function profileDialog(app, session) {
  const { user, profile } = session.info();
  if (!user) return authDialog(app);
  const name = h('input', { class: 'field', value: profile?.displayName ?? user.displayName ?? '', maxLength: 40 });
  const uname = h('input', { class: 'field', value: profile?.username ?? '', maxLength: 20 });
  const oldPass = h('input', { type: 'password', class: 'field', autocomplete: 'current-password' });
  const newPass = h('input', { type: 'password', class: 'field', autocomplete: 'new-password' });
  const err = errorBox();
  const emailUser = !!user.email && user.providerData?.some(p => p.providerId === 'password');
  const m = modal({
    title: 'Your account',
    body: h('div', { class: 'form' },
      field('Display name', name, 'Shown on your circuits and in the gallery'),
      field('Username', uname, 'Letters, numbers and underscores'),
      user.email ? field('Email', h('input', { class: 'field', value: user.email, readonly: true })) : null,
      emailUser ? h('div', { class: 'saved-group' }, 'Change password') : null,
      emailUser ? field('Current password', oldPass) : null,
      emailUser ? field('New password', newPass) : null,
      err),
  });
  const save = async () => {
    err.show('');
    m.setBusy(true);
    try {
      const p = await account.saveProfile(user, { displayName: name.value, username: uname.value });
      session.setUser(user, { ...profile, ...p });
      if (emailUser && newPass.value) {
        await account.changePassword(oldPass.value, newPass.value);
        oldPass.value = newPass.value = '';
        app.toast('Password changed.', 'good');
      } else app.toast('Profile saved.', 'good');
      m.close();
    } catch (e) { err.show(account.authMessage(e)); }
    m.setBusy(false);
  };
  m.foot.replaceChildren(
    h('button', { type: 'button', class: 'danger', onclick: async () => {
      if (!await confirmDialog('Sign out of CircuitForge? Circuits saved in this browser stay here.', { ok: 'Sign out', danger: false })) return;
      m.close();
      await app.signOut();
    } }, 'Sign out'),
    h('span', { style: { flex: '1' } }),
    h('button', { type: 'button', onclick: () => m.close() }, 'Cancel'),
    h('button', { type: 'button', class: 'primary', onclick: save }, 'Save'));
  return m;
}
