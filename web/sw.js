// Lets the app open without internet. js/offline.js saves every file of the app in this browser; this worker hands the saved copy over when
// the network does not answer. With internet the network always goes first, so nobody is left with an old version.
const AI = 'circuitdynamix-ai', FILES = 'circuitdynamix-files', FONTS = 'circuitdynamix-fonts', PATIENCE = 6000;      // ms before a saved copy steps in on a dead connection

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => /^circuit/.test(n) && n !== FILES && n !== FONTS && n !== AI).map(n => caches.delete(n)))).then(() => self.clients.claim())));

/** the saved copy of a file, whatever version stands behind its name */
async function saved(url) {
  const path = url.origin + (url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname);
  return (await (await caches.open(FILES)).match(path)) ?? (await caches.open(AI)).match(path);          // AI: the engine of the robot's AI, saved by js/robot-brain.js. Its model is in the caches of WebLLM, which stay
}
async function answer(request, url) {
  if (!self.navigator.onLine) { const copy = await saved(url); if (copy) return copy; }
  const net = fetch(request);
  net.catch(() => {});
  try {
    const slow = new Promise(done => setTimeout(done, PATIENCE)).then(() => saved(url));
    return (await Promise.race([net, slow])) ?? await net;
  } catch (err) {
    const copy = await saved(url);
    if (copy) return copy;
    if (request.mode === 'navigate') return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Offline</title><body style="font:18px/1.5 system-ui;margin:3rem;max-width:34rem"><h1>You are offline</h1><p>This page has not been saved in this browser. <a href="/app.html">Open the editor</a></p>', { status: 503, headers: { 'Content-Type': 'text/html' } });
    throw err;
  }
}
/** the letters come from Google Fonts: they never change, so the saved copy goes first */
async function font(request) {
  const kept = await caches.open(FONTS), copy = await kept.match(request);
  if (copy) return copy;
  const got = await fetch(request);
  if (got.ok || got.type === 'opaque') kept.put(request, got.clone());
  return got;
}
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) { e.respondWith(font(request)); return; }
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/__/')) return;      // /__/ is Firebase: the sign-in window
  e.respondWith(answer(request, url));
});
