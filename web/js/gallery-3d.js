// Gallery 3D previews. One hidden, chrome-free Circuit Dynamix frame renders every card's
// real breadboard scene through the same Three.js models and solver as the editor.
// Jobs run one at a time and thumbnails are cached per circuit + updatedAt.
const WIDTH = 720;
const HEIGHT = 480;
const PREFIX = 'circuitdynamix.gallery3d.6.';
const memory = new Map();
const waiting = new Map();
const jobs = [];
let frame = null;
let apiPromise = null;
let pumping = false;

function fromSession(key) {
  try { return sessionStorage.getItem(PREFIX + key) || ''; } catch { return ''; }
}
function toSession(key, value) {
  try { sessionStorage.setItem(PREFIX + key, value); } catch { /* quota — memory cache still works */ }
}

/** A cached 3D board image, if this tab has rendered this circuit version before. */
export function cached(key) {
  if (memory.has(key)) return memory.get(key);
  const saved = fromSession(key);
  if (saved) { memory.set(key, saved); return saved; }
  return '';
}

/** Ask for a 3D board image. getState() may fetch the published circuit if it is not in memory. */
export function load(key, getState) {
  const hit = cached(key);
  if (hit) return Promise.resolve(hit);
  if (waiting.has(key)) return waiting.get(key);
  const promise = new Promise(resolve => {
    jobs.push({ key, getState, resolve });
    pump();
  });
  waiting.set(key, promise);
  return promise;
}

/** Start loading the renderer frame early so the first visible card does not wait for it. */
export function warm() {
  return getApi();
}

function getApi() {
  if (apiPromise) return apiPromise;
  frame = document.createElement('iframe');
  frame.className = 'gal-render-frame';
  frame.title = '3D preview renderer';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.width = `${WIDTH}px`;
  frame.style.height = `${HEIGHT}px`;
  frame.src = 'app.html?embed=snapshot';
  document.body.appendChild(frame);
  apiPromise = new Promise(resolve => {
    const started = Date.now();
    const check = () => {
      try {
        const win = frame.contentWindow;
        if (win?.document?.documentElement?.dataset.snapshotReady === '1' && win.circuitdynamix?.gallery) return resolve(win.circuitdynamix);
      } catch { /* the iframe is still navigating */ }
      if (Date.now() - started > 30000) return resolve(null);
      setTimeout(check, 150);
    };
    check();
  });
  return apiPromise;
}

async function pump() {
  if (pumping) return;
  pumping = true;
  const api = await getApi();
  while (jobs.length) {
    const job = jobs.shift();
    try {
      if (!api) { job.resolve(''); continue; }
      const state = await job.getState();
      const data = await api.gallery.snapshot(state);
      if (data) {
        memory.set(job.key, data);
        toSession(job.key, data);
      }
      job.resolve(data || '');
    } catch (err) {
      console.warn('Gallery preview failed', err);
      job.resolve('');
    } finally {
      waiting.delete(job.key);
    }
  }
  pumping = false;
}
