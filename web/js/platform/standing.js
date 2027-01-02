// Tells somebody that an admin muted, timed out or banned them, on whatever page they are, and takes the message away when it ends.
// It only informs: firestore.rules is what stops them.
import { fb, toMillis } from './firebase.js';
import { h } from './ui.js';
import { t, getLang } from '../i18n.js';

let stop = null, bar = null, timer = 0;
const clear = () => { clearTimeout(timer); bar?.remove(); bar = null; };
const TEXT = {
  mute: 'You are muted: you cannot write comments, chat or talk.',
  timeout: 'You are timed out until {0}. Until then you cannot comment, chat, like, publish or save online.',
  ban: 'You are banned: you cannot comment, chat, like, publish or save online.',
};
function show(x) {
  clear();
  const until = toMillis(x?.until), left = until - Date.now();
  if (!x || !TEXT[x.kind] || (x.until && left <= 0)) return;
  const when = until ? new Date(until).toLocaleString(getLang(), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '';
  const close = h('button', { type: 'button', style: { flex: 'none', minHeight: '40px', padding: '0 14px', border: '0', borderRadius: '5px', background: '#17191b', color: '#fff', font: '600 15px/1 "Hanken Grotesk", Arial, sans-serif', cursor: 'pointer' }, onclick: clear }, t('Close'));
  bar = h('div', { id: 'standing', class: 'notranslate', translate: 'no', role: 'alert', style: { position: 'fixed', zIndex: 60, left: '50%', top: '84px', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '16px', boxSizing: 'border-box', width: 'max-content', maxWidth: 'min(640px, calc(100vw - 24px))', padding: '12px 16px', borderRadius: '6px', background: '#ffd9d4', color: '#17191b', border: '1.5px solid #b3261e', font: '400 16px/1.45 "Hanken Grotesk", Arial, sans-serif' } },
    h('div', {}, h('div', {}, t(TEXT[x.kind], when)), x.reason ? h('div', {}, `${t('Reason:')} `, x.reason) : null,
      x.kind === 'mute' ? null : h('div', {}, t('To keep a circuit, use Save file in the editor.'))), close);
  document.body.append(bar);
  if (until) timer = setTimeout(clear, Math.min(left, 2 ** 31 - 1));
}
/** user: who is signed in now, or null */
export async function watchStanding(user) {
  stop?.(); stop = null; clear();
  const m = user && await fb();
  if (!m) return;
  const end = m.onSnapshot(m.doc(m.db, 'restrictions', user.uid), d => show(d.exists() ? d.data() : null), () => {});
  stop = end;
}
