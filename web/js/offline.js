// Working without internet. The editor saves all its files in this browser by itself, a while after it has opened; the big 3D backgrounds
// only when somebody asks for them in Settings. offline.json (written by tools/stamp.mjs) lists every file with a fingerprint, so a later
// visit only fetches what has changed. sw.js hands the saved files over when there is no internet.
const FILES = 'circuitdynamix-files', LIST = new URL('offline.json', document.baseURI), KEPT = new URL('offline-saved.json', document.baseURI), AT_ONCE = 6;

const supported = () => 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
const isPlace = path => path.startsWith('assets/backdrops/') && !/\/(office|workshop|forest|fantasy)\.webp$/.test(path);
let busy = null;

/** what is still to be fetched: { cache, kept, todo: [path], bytes }. Without internet nothing is */
async function missing(places) {
  const cache = await caches.open(FILES), kept = await (await cache.match(KEPT))?.json() ?? {};
  const { files } = await (await fetch(LIST, { cache: 'no-store' })).json();
  const todo = Object.keys(files).filter(p => (places || !isPlace(p) || kept[p]) && kept[p] !== files[p][0]);
  return { cache, kept, files, todo, bytes: todo.reduce((n, p) => n + files[p][1], 0) };
}
/** saves what is missing; onStep(0 to 1) */
async function save(places, onStep = () => {}) {
  const { cache, kept, files, todo, bytes } = await missing(places);
  for (const gone of Object.keys(kept)) if (!files[gone]) { await cache.delete(new URL(gone, document.baseURI)); delete kept[gone]; }
  let got = 0, failed = 0;
  const note = () => cache.put(KEPT, new Response(JSON.stringify(kept), { headers: { 'Content-Type': 'application/json' } }));
  const queue = [...todo], work = async () => {
    for (let p; (p = queue.shift());) {
      try {
        const r = await fetch(new URL(`${p}?v=${files[p][0]}`, document.baseURI));
        if (!r.ok || r.redirected) throw new Error(`${p}: ${r.status}`);
        await cache.put(new URL(p, document.baseURI), r);
        kept[p] = files[p][0];
      } catch (err) { failed++; console.warn('[offline]', err); if (!navigator.onLine) queue.length = 0; }
      got += files[p][1]; onStep(bytes ? got / bytes : 1);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  await note();
  if (failed) throw new Error(`${failed} files could not be saved`);
}

/** the part of the Settings menu about this, and the message when the connection goes and comes back */
export function startOffline({ toast }) {
  const box = document.getElementById('offline-box'), state = document.getElementById('offline-state'), button = document.getElementById('btn-offline');
  const pill = document.getElementById('offline-pill'), here = () => { pill.hidden = navigator.onLine; };
  here();
  if (!supported()) return;
  box.hidden = false;
  let ready = false;
  const show = (text, share) => { state.textContent = text; box.style.setProperty('--saved', share ?? 0); };
  const tell = async () => {
    const cache = await caches.open(FILES), kept = await (await cache.match(KEPT))?.json() ?? {};
    ready = Object.keys(kept).length > 0;
    const places = Object.keys(kept).some(isPlace);
    show(!ready ? 'Not saved for offline use yet' : places ? 'Works offline, with the 3D backgrounds' : 'Works offline, without the 3D backgrounds');
    button.hidden = places; button.textContent = ready ? 'Save the 3D backgrounds too' : 'Save for offline use';
  };
  const run = places => busy ??= (async () => {
    button.disabled = true;
    try { await save(places, k => { if (k < 1) show('Saving for offline use…', k); }); return true; }
    catch (err) { console.warn('[offline]', err); return false; }
    finally { busy = null; button.disabled = false; await tell().catch(() => {}); }
  })();
  button.onclick = async () => {
    if (!navigator.onLine) { toast('Connect to the internet once to save the app for offline use.', 'warn'); return; }
    if (await run(ready)) toast('Saved. You can now use it without internet.', 'good');
    else toast('Not everything could be saved. Check your connection and the free space on this device, then try again.', 'warn');
  };
  window.addEventListener('offline', () => { here(); toast(ready ? 'You are offline. Building, simulating and the robot still work, and your circuit is saved in this browser.' : 'You are offline. Your circuit is saved in this browser. Do not close this tab: the app is not saved for offline use yet.', 'warn', 8000); });
  window.addEventListener('online', () => { here(); toast('You are back online.', 'good'); });
  tell().catch(() => {});
  navigator.serviceWorker.register('sw.js').then(() => {
    if (navigator.onLine && !navigator.connection?.saveData) setTimeout(() => run(false), 8000);      // when the editor has long been drawn
  }).catch(err => console.warn('[offline]', err));
}
