// The Group panel beside a shared circuit: who is here and who is not, the chat, talking,
// and, for the organizer (the owner of the circuit), what everyone else may do.
import { h, avatar, confirmDialog } from './ui.js';
import * as collabApi from './collab.js';
import { getProfile } from './account.js';
import { createVoice } from './voice.js';

const svg = d => { const s = document.createElement('span'); s.className = 'g-ico'; s.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return s; };
const MIC = '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>';
const MIC_OFF = `${MIC}<path d="M3 3l18 18"/>`;
const ROLE_NAMES = { editor: 'Editor', commenter: 'Commenter', viewer: 'Viewer' };

export function createGroup(app, session, collab = collabApi, loadProfile = getProfile) {
  const btn = document.getElementById('btn-group');
  const badge = h('b', { class: 'g-badge', hidden: true });
  btn.append(badge);
  const profiles = new Map();                 // uid -> profile, or null for a guest
  let info = session.info(), cid = null, isOpen = false, managing = null, stopChat = null, messages = [], readTo = Date.now(), drawnPeople = '', drawnChat = '';

  // ---------------------------------------------------------------- the panel
  const voiceBar = h('div', { class: 'g-voice' });
  const peopleBox = h('div', { class: 'g-people' });
  const log = h('div', { class: 'g-log', role: 'log', 'aria-label': 'Group chat', tabindex: '0' });
  const input = h('input', { type: 'text', class: 'field', maxlength: collabApi.MAX_MESSAGE, placeholder: 'Message the group', 'aria-label': 'Message the group', autocomplete: 'off', enterkeyhint: 'send' });
  const sendBtn = h('button', { type: 'submit', class: 'primary' }, 'Send');
  const cannot = h('p', { class: 'g-note', hidden: true });
  const form = h('form', { class: 'g-form' }, input, sendBtn);
  const panel = h('aside', { id: 'group-panel', 'aria-label': 'Group', hidden: true },
    h('header', {}, h('h2', {}, 'Group'), h('button', { type: 'button', class: 'g-close', 'aria-label': 'Close the group panel', onclick: () => show(false) }, svg('<path d="M5 5l14 14M19 5L5 19"/>'))),
    voiceBar, peopleBox, h('h3', { class: 'g-chat-title' }, 'Chat'), log, cannot, form);
  document.body.append(panel);

  // ---------------------------------------------------------------- people
  const ownerId = () => info.meta?.ownerId;
  const meId = () => info.me?.uid;
  const allowed = uid => collabApi.mayTalk(ownerId(), info.members, uid);
  const isOwner = () => info.role === 'owner';
  const known = uid => {
    if (!profiles.has(uid)) {
      profiles.set(uid, undefined);
      loadProfile(uid).then(p => { profiles.set(uid, p); draw(); }, () => profiles.delete(uid));
    }
    return profiles.get(uid);
  };
  /** everyone in the group: the owner first, then the members, with what is known about them right now */
  function everyone() {
    const now = new Map((info.others ?? []).map(p => [p.uid, p])), rows = new Map();
    const add = (uid, base) => {
      const p = now.get(uid), prof = known(uid), you = uid === meId();
      const guest = prof ? false : you ? !info.user : p?.guest ?? base.guest ?? prof === null;
      rows.set(uid, {
        ...base, uid, you, guest, here: you || !!p, profile: !!prof,
        name: String((you ? session.myName() : prof?.displayName || p?.name || base.name) || 'Someone').slice(0, 60),
        photo: p?.photoURL ?? prof?.photoURL ?? '', color: p?.color ?? collabApi.presenceColor(uid),
        voice: you ? (voice.joined ? { mic: voice.mic } : null) : p?.voice ?? null,
      });
    };
    if (ownerId()) add(ownerId(), { name: info.meta.ownerName, role: 'owner' });
    for (const m of info.members) if (m.uid !== ownerId()) add(m.uid, m);
    for (const uid of now.keys()) if (!rows.has(uid)) add(uid, { role: 'editor' });
    return [...rows.values()];
  }

  const run = fn => async () => { try { await fn(); } catch (e) { app.toast(e.message ?? String(e), 'warn'); } };
  function controls(p) {
    const sel = h('select', { class: 'field', 'aria-label': `What ${p.name} may do`, onchange: run(() => collab.setMemberRole(cid, p.uid, sel.value)) },
      Object.entries(ROLE_NAMES).map(([value, label]) => h('option', { value, selected: p.role === value }, `${label}: ${collabApi.ROLES[value]}`)));
    return h('div', { class: 'g-manage' }, sel, h('div', {},
      h('button', { type: 'button', disabled: p.role === 'viewer', onclick: run(() => collab.setMemberMuted(cid, p.uid, !p.muted)) }, p.muted ? 'Unmute' : 'Mute'),
      h('button', { type: 'button', class: 'danger', onclick: run(async () => {
        if (!await confirmDialog(`Kick ${p.name} out? They cannot come back with the link unless you let them back in.`, { title: 'Kick out of the group', ok: 'Kick out' })) return;
        managing = null;
        await collab.kickMember(cid, p.uid);
      }) }, 'Kick out')));
  }
  function row(p) {
    const pic = avatar(p.name, p.photo, p.color);
    pic.removeAttribute('title');
    if (pic.tagName === 'IMG') pic.alt = ''; else pic.setAttribute('aria-hidden', 'true');
    const line = p.role === 'owner' ? 'Organizer' : ROLE_NAMES[p.role] ?? '';
    const link = !p.you && voice.joined && p.voice ? voice.statusOf(p.uid) : null;
    const facts = [line, p.muted ? 'Muted' : '', p.voice ? (link === 'failed' ? 'Voice could not connect' : link === 'connecting' ? 'Connecting voice…' : 'In voice') : ''].filter(Boolean).join(' · ');
    const canManage = isOwner() && !p.you;
    return h('li', { class: `g-person${p.here ? '' : ' away'}`, 'data-uid': p.uid },
      h('div', { class: 'g-row' }, h('span', { class: 'g-face' }, pic, h('i', { class: 'g-dot' })),
        h('div', { class: 'g-who' },
          h('span', { class: 'g-name' }, p.profile ? h('a', { href: p.you ? 'profile.html' : `profile.html?u=${encodeURIComponent(p.uid)}`, target: '_blank', rel: 'noopener', class: 'notranslate' }, p.name) : h('span', { class: 'notranslate' }, p.name),
            p.guest ? h('em', {}, 'Guest') : null, p.you ? h('em', {}, 'You') : null),
          h('span', { class: 'g-line' }, facts)),
        p.voice ? svg(p.voice.mic && !p.muted ? MIC : MIC_OFF) : null,
        canManage ? h('button', { type: 'button', class: 'g-more', 'aria-expanded': String(managing === p.uid), onclick: () => { managing = managing === p.uid ? null : p.uid; draw(true); } }, 'Manage') : null),
      canManage && managing === p.uid ? controls(p) : null);
  }
  function drawPeople(force) {
    const all = everyone(), inside = all.filter(p => p.role !== 'removed');
    const key = JSON.stringify([all, managing, voice.joined, isOwner(), all.map(p => voice.statusOf(p.uid))]);
    if (force || key !== drawnPeople) {
      if (!force && peopleBox.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;     // not while choosing
      drawnPeople = key;
      const focus = document.activeElement?.closest?.('.g-more') && document.activeElement.closest('.g-person')?.dataset.uid;
      const list = (title, cls, rows) => (rows.length ? [h('h3', {}, `${title} (${rows.length})`), h('ul', { class: cls }, rows)] : []);
      peopleBox.replaceChildren(
        ...list('Active now', 'g-list', inside.filter(p => p.here).map(row)),
        ...list('Not active', 'g-list', inside.filter(p => !p.here).map(row)),
        ...(isOwner() ? list('Kicked out', 'g-list', all.filter(p => p.role === 'removed').map(p => h('li', { class: 'g-person away' }, h('div', { class: 'g-row' },
          h('div', { class: 'g-who' }, h('span', { class: 'g-name' }, h('span', { class: 'notranslate' }, p.name), p.guest ? h('em', {}, 'Guest') : null)),
          h('button', { type: 'button', class: 'g-more', onclick: run(() => collab.letBack(cid, p.uid)) }, 'Let back in'))))) : []));
      if (focus) peopleBox.querySelector(`[data-uid="${CSS.escape(focus)}"] .g-more`)?.focus();
    }
    for (const li of peopleBox.querySelectorAll('[data-uid]')) li.classList.toggle('talking', voice.speaking(li.dataset.uid));
  }

  // ---------------------------------------------------------------- voice
  const voice = createVoice({
    me: () => info.me ?? {}, others: () => info.others ?? [], allowed,
    send: (to, msg) => collab.sendSignal(cid, meId(), to, msg),
    listen: (uid, fn) => collab.subscribeSignals(cid, uid, fn),
    announce: v => session.setVoice(v),
    onChange: () => { if (info.kind === 'cloud') draw(); },
    onWarn: msg => app.toast(msg, 'warn', 7000),
  });
  let drawnVoice = '';
  function drawVoice() {
    const talkers = (info.others ?? []).filter(p => p.voice?.id).length, can = allowed(meId());
    const key = JSON.stringify([voice.joined, voice.joining, voice.mic, talkers, can]);
    if (key === drawnVoice) return;
    const had = voiceBar.contains(document.activeElement);
    drawnVoice = key;
    voiceBar.replaceChildren(...(!voice.joined
      ? [h('button', { type: 'button', class: 'primary', onclick: () => voice.join() }, svg(MIC), can ? 'Join voice' : 'Listen in'),
        h('span', {}, talkers ? `${talkers} ${talkers === 1 ? 'person is' : 'people are'} talking` : 'Nobody is in voice yet')]
      : [h('button', { type: 'button', class: voice.mic ? 'primary' : '', disabled: !can || voice.joining, 'aria-pressed': String(voice.mic), onclick: () => voice.setMic(!voice.mic) }, svg(voice.mic ? MIC : MIC_OFF), voice.mic ? 'Mic is on' : 'Mic is off'),
        h('button', { type: 'button', class: 'danger', onclick: () => voice.leave() }, 'Leave voice')]));
    if (had) voiceBar.querySelector('button:not(:disabled)')?.focus();
  }

  // ---------------------------------------------------------------- chat
  function drawChat() {
    const names = new Map(everyone().map(p => [p.uid, p]));
    const key = JSON.stringify([messages, isOwner(), meId(), [...names.values()].map(p => [p.uid, p.name, p.photo, p.guest])]);
    if (key !== drawnChat) {
      drawnChat = key;
      const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      let last = null;
      log.replaceChildren(...(messages.length ? messages.map(m => {
        const p = names.get(m.uid), same = last && last.uid === m.uid && m.at - last.at < 180000;
        last = m;
        const name = p?.name ?? m.name, mineToo = m.uid === meId();
        const pic = avatar(name, p?.photo ?? '', collabApi.presenceColor(m.uid));
        pic.removeAttribute('title');
        if (pic.tagName === 'IMG') pic.alt = ''; else pic.setAttribute('aria-hidden', 'true');
        return h('div', { class: `g-msg${same ? ' same' : ''}` }, same ? null : pic,
          h('div', {}, same ? null : h('div', { class: 'g-by' }, h('b', { class: 'notranslate' }, name), (p?.guest ?? m.guest) ? h('em', {}, 'Guest') : null,
            h('time', {}, new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))),
          h('p', { class: 'notranslate' }, m.text)),
          mineToo || isOwner() ? h('button', { type: 'button', class: 'g-del', 'aria-label': `Delete this message from ${name}`, title: 'Delete', onclick: run(() => collab.deleteMessage(cid, m.id)) }, svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')) : null);
      }) : [h('p', { class: 'g-empty' }, 'No messages yet.')]));
      if (atEnd || messages.at(-1)?.uid === meId()) log.scrollTop = log.scrollHeight;
    }
    const can = allowed(meId());
    form.hidden = !can;
    cannot.hidden = can;
    cannot.textContent = info.muted ? 'The organizer muted you, so you can read and listen but not write or talk.' : 'You are a viewer here, so you can read and listen but not write or talk.';
    if (isOpen && !document.hidden) readTo = Math.max(readTo, messages.at(-1)?.at ?? 0);
    const unread = messages.filter(m => m.at > readTo && m.uid !== meId()).length;
    badge.hidden = !unread;
    badge.textContent = unread > 9 ? '9+' : unread;
    btn.setAttribute('aria-label', unread ? `Group, ${unread} new message${unread === 1 ? '' : 's'}` : 'Group');
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try { await collab.sendMessage(cid, { uid: meId(), name: session.myName(), guest: !info.user, text }); }
    catch (err) {
      input.value ||= text;
      app.toast(err?.code === 'permission-denied' ? 'You cannot write in this chat right now.' : 'That message was not sent. Try again.', 'warn');
    }
  });
  for (const type of ['keydown', 'keyup']) panel.addEventListener(type, e => { if (type === 'keydown' && e.key === 'Escape') show(false); e.stopPropagation(); });    // letters typed here are not shortcuts

  // ---------------------------------------------------------------- showing it
  function draw(force) {
    drawVoice();
    if (isOpen) drawPeople(force);
    drawChat();
  }
  function show(on) {
    if (on === isOpen) return;
    if (on && document.body.classList.contains('code-open')) document.getElementById('code-close')?.click();     // they share the same side
    isOpen = on;
    panel.hidden = !on;
    document.body.classList.toggle('group-open', on);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-expanded', String(on));
    if (on) { draw(true); log.scrollTop = log.scrollHeight; } else if (panel.contains(document.activeElement) || document.activeElement === document.body) btn.focus();
  }
  btn.addEventListener('click', () => show(!isOpen));
  new MutationObserver(() => { if (isOpen && document.body.classList.contains('code-open')) show(false); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cid) drawChat(); });
  addEventListener('pagehide', () => voice.leave());

  return {
    set(next) {
      const before = cid;
      info = next;
      cid = next.kind === 'cloud' ? next.id : null;
      if (before !== cid) {
        voice.leave();
        stopChat?.(); stopChat = null;
        messages = []; managing = null; readTo = Date.now();
        if (cid) {
          const mine = cid;
          collab.subscribeChat(cid, list => { if (cid === mine) { messages = list; draw(); } })
            .then(stop => { if (cid === mine) stopChat = stop; else stop(); }, () => {});
        }
      }
      const shared = !!cid && (next.meta?.share?.enabled || next.role !== 'owner' || next.members.length > 0);
      btn.hidden = !shared;
      if (!shared) { voice.leave(); show(false); return; }
      voice.sync();
      draw();
    },
    show,
  };
}
