// Builds the circuits in projects.mjs in the real app: wires them, tidies the wires, runs the sketches, checks that
// each one does what it says, and writes web/js/gallery_projects.js plus the gallery pictures.
//   node tools/gallery/build.mjs [id ...]        (the app must be running on http://localhost:8000; PAGES=3 is quicker on a fast computer)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECTS } from './projects.mjs';
import { layBoards } from './boards.mjs';
import { reordered, hasHole, hasRails, HALF_RAILS, RAILS_NOW } from '../../web/js/schematic/geom.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = process.env.APP ?? 'http://localhost:8000';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const only = process.argv.slice(2);
const list = PROJECTS.filter(p => !only.length || only.includes(p.id));
const wait = ms => new Promise(r => setTimeout(r, ms));
const HOLES = JSON.parse(readFileSync(join(ROOT, 'web/assets/models/parts.json'), 'utf8')).breadboard.holes.concat(HALF_RAILS);
const RED = '#e53935', DARK = '#222222', COLORS = ['#1e6fd9', '#2e9e44', '#ff7f00', '#f0b400', '#8e44ad', '#00acc1', '#e91e63', '#7cb342'];
const COLS = { breadboard: [1, 60], halfboard: [16, 45], miniboard: [22, 38] };

const open = [];
class Page {
  static async open(port) {
    const dir = mkdtempSync(join(tmpdir(), 'cf-gallery-'));
    const pg = new Page();
    open.push(pg);
    pg.dir = dir;
    pg.chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--ignore-gpu-blocklist', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
    let t;
    for (let i = 0; i < 50 && !t; i++) { await wait(250); try { t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(); } catch { /* not up yet */ } }
    pg.ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise(r => { pg.ws.onopen = r; });
    pg.n = 0; pg.waiting = new Map(); pg.errors = [];
    pg.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') pg.errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); pg.waiting.get(m.id)?.(m.result ?? m); };
    await pg.send('Runtime.enable');
    await pg.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    return pg;
  }
  send(method, params = {}) { return new Promise(r => { this.waiting.set(++this.n, r); this.ws.send(JSON.stringify({ id: this.n, method, params })); }); }
  async run(body) {
    const r = await this.send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, userGesture: true, expression: `(async () => { ${body} })()` });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error');
    return r.result?.value;
  }
  async go(url, ready) { await this.send('Page.navigate', { url }); for (let i = 0; i < 360; i++) { await wait(250); try { if (await this.run(`return !!(${ready})`)) return; } catch { /* loading */ } } throw new Error('page did not load: ' + url); }
  close() { this.ws?.close(); this.chrome.kill(); setTimeout(() => { try { rmSync(this.dir, { recursive: true, force: true }); } catch { /* Chrome is still letting go of it */ } }, 700); }
}

const turn = ([x, z], rot) => [[x, z], [z, -x], [-x, -z], [-z, x]][((rot % 4) + 4) % 4];

/** a project as a circuit file: every part seated, every wire end in a free hole */
function layOut(p, PINS) {
  const problems = [], parts = [], where = new Map(), ids = new Map();
  const [c1, c2] = COLS[p.base] ?? [0, 0];
  const holes = HOLES.filter(h => p.base && hasHole(p.base, h.key, h));
  const at = (x, z) => holes.find(h => Math.abs(h.x - x) < 0.3 && Math.abs(h.z - z) < 0.3);
  const used = new Set();
  if (p.base) parts.push({ id: 1, type: p.base, x: 0, z: 0, rot: 0, props: hasRails(p.base) ? { rails: RAILS_NOW } : {} });
  let id = 2;
  for (const [name, type, x, z, rot = 0, props = {}] of p.off ?? []) { ids.set(name, id); where.set(name, { x, z }); parts.push({ id: id++, type, x, z, rot, props }); }
  for (const [name, type, row, col, rot = 0, props = {}] of p.on ?? []) {
    const legs = Object.entries(PINS[type]).map(([pin, o]) => [pin, turn(o, rot)]);
    const left = Math.min(...legs.map(l => l[1][0])), front = Math.max(...legs.map(l => l[1][1]));
    const x = col - 30.5 - left, z = HOLES.find(h => h.key.startsWith(row)).z - front;
    const lean = {};
    for (const [pin, [dx, dz]] of legs) {
      let h = at(x + dx, z + dz);
      // the holes of a rail stand half a step beside the columns: a leg that goes there leans over
      if (!h && (h = at(x + dx + 0.5, z + dz))) { const [lx, lz] = turn([0.5, 0], 4 - rot); lean[pin] = { dx: lx || 0, dz: lz || 0, auto: true }; }
      if (!h) { problems.push(`${name}.${pin} has no hole`); continue; }
      if (used.has(h.key)) problems.push(`${name}.${pin} shares hole ${h.key}`);
      used.add(h.key); where.set(`${name}.${pin}`, h);
    }
    ids.set(name, id); parts.push({ id: id++, type, x: +x.toFixed(3), z: +z.toFixed(3), rot, props: { ...props, ...(reordered(type) && { pinout: 2 }), ...(Object.keys(lean).length && { legs: lean }) } });
  }
  const board = parts.find(q => ids.get(p.off?.find(o => o[0] && q.id === ids.get(o[0]))?.[0]) && p.sketch && /arduino|m2560|leonardo/.test(q.type)) ?? parts.find(q => /arduino|m2560|leonardo|nano|esp|pico/.test(q.type));
  if (p.sketch) board.props = { modes: {}, sketch: p.sketch };
  const free = (list, x, z) => {
    const h = list.filter(q => !used.has(q.key)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!h) return null;
    used.add(h.key);
    return { kind: 'hole', board: 1, hole: h.key };
  };
  const rails = new Set();
  const rail = (sign, near, side) => { const g = side + (sign === '+' ? 'p' : 'n'); rails.add(g); return free(holes.filter(h => h.group === g), near.x, near.z); };
  const end = (spec, other) => {
    if (spec === '+' || spec === '-') { const o = where.get(other) ?? where.get(other.split('.')[0]); return rail(spec, o, o.key && o.z > 0 ? 'N' : 'F'); }
    const [name, pin] = spec.split('.'), h = where.get(spec);
    if (h) { const e = /^[FN]/.test(h.key) ? null : free(holes.filter(q => q.group === h.group), h.x, h.z * 1.2); if (!e) problems.push(`no free hole beside ${spec}`); return e; }
    if (!ids.has(name) || !PINS[parts.find(q => q.id === ids.get(name)).type][pin]) { problems.push(`there is no ${spec}`); return null; }
    return { kind: 'pin', part: ids.get(name), pin };
  };
  const wires = [];
  let hue = 0;
  const wire = (a, b, color) => { if (a && b) wires.push({ id: 200 + wires.length, a, b, color }); };
  if (p.feed) p.feed.forEach((spec, k) => wire(end(spec, spec), rail('+-'[k], where.get(spec) ?? where.get(spec.split('.')[0]), 'F'), [RED, DARK][k]));
  for (const w of p.wires) {
    const [a, b] = w.split(' ');
    const minus = b === '-' || /gnd|neg/.test(a) && /gnd|neg/.test(b), plus = b === '+' || /5v|vcc|bat\.pos/.test(a + b);
    wire(end(a, b), end(b, a), minus ? DARK : plus ? RED : COLORS[hue++ % COLORS.length]);
  }
  for (const s of ['p', 'n']) if (rails.has('N' + s)) { const x = c1 - 30 + (s === 'p' ? 1 : 0); wire(free(holes.filter(h => h.group === 'F' + s), x, -8), free(holes.filter(h => h.group === 'N' + s), x, 8), s === 'p' ? RED : DARK); }
  if (rails.has('Np') !== rails.has('Nn') && !rails.has('Fp')) problems.push('only one rail is fed');
  return { state: { version: 3, parts, wires }, ids, problems };
}

const APP = 'window.circuitdynamix?.parts && (!document.getElementById("loading") || getComputedStyle(document.getElementById("loading")).display === "none" || document.getElementById("load-pct").textContent === "100%")';
const results = new Map();
let failed = 0;
async function worker(port, jobs) {
  const pg = await Page.open(port);
  try {
    await pg.go(`${BASE}/app.html?new=1`, APP);
    await wait(1500);
    await pg.run("localStorage.setItem('circuitdynamix.lang', 'en')");
    const types = [...new Set(PROJECTS.filter(p => !p.circuit).flatMap(p => [...(p.on ?? []), ...(p.off ?? [])].map(x => x[1])))];
    const PINS = await pg.run(`const q = window.circuitdynamix; q.loadState({ version: 3, parts: ${JSON.stringify(types)}.map((type, i) => ({ id: i + 1, type, x: (i % 8) * 70, z: 300 + Math.floor(i / 8) * 70, rot: 0, props: { pinout: 2 } })), wires: [] });
      return Object.fromEntries([...q.parts.values()].map(p => { p.group.updateMatrixWorld(true); const g = p.group.position; return [p.type, Object.fromEntries(Object.entries(p.pins).map(([n, o]) => { const v = o.getWorldPosition(g.clone()); return [n, [+(v.x - g.x).toFixed(2), +(v.z - g.z).toFixed(2)]]; }))]; }))`);
    for (let p; (p = jobs.shift());) {
      const { state, ids, problems } = p.circuit ? layBoards(p.circuit, p) : layOut(p, PINS);
      const seated = p.circuit ? p.circuit.parts.filter(q => q.name && !p.off?.[q.name]).map(q => q.name) : (p.on ?? []).map(o => o[0]);
      pg.errors.length = 0;
      const got = await pg.run(`const q = window.circuitdynamix, st = ${JSON.stringify(state)}, names = ${JSON.stringify([...ids])};
        const wait = ms => new Promise(r => setTimeout(r, ms));
        document.getElementById('toasts').replaceChildren();
        q.loadState(structuredClone(st));
        const loose = names.filter(([n, id]) => ${JSON.stringify(seated)}.includes(n) && !q.parts.get(id)?.mount).map(n => n[0]);
        const moved = st.parts.filter(s => { const g = q.parts.get(s.id).group; const v = g.getWorldPosition(g.position.clone()); return Math.hypot(v.x - s.x, v.z - s.z) > 0.35; }).map(s => s.type);
        document.getElementById('btn-tidy').click();
        await wait(300);
        const tidy = q.serialize();
        const board = ${JSON.stringify(!!p.sketch)} && [...q.parts.values()].find(x => x.props.sketch);
        q.setSimMode(true);
        await wait(${p.id === 'reaction-timer' ? 4200 : p.id === 'led-matrix-pulse' || p.id === 'motor-speed' ? 2600 : 1900});
        const P = Object.fromEntries(names.map(([n, id]) => { const x = q.parts.get(id); return [n, { ...x.reading, shown: x.shown ?? null, burnt: !!x.burnt, blown: !!x.blown }]; }));
        const live = q.serialize();
        for (const s of live.parts) { const x = q.parts.get(s.id); if (x.shown != null) s.props.text = x.shown.split('\\n').map(l => l.trimEnd()).join('\\n').trimEnd(); }
        const toasts = [...document.querySelectorAll('#toasts > *')].map(t => t.innerText).filter(t => /short|burn|blown|overheat|error/i.test(t));
        const status = document.querySelector('.code-status.error')?.textContent ?? '';
        q.setSimMode(false);
        return { P: JSON.parse(JSON.stringify(P)), live, tidy, loose, moved, toasts, status };`);
      if (got.loose.length) problems.push('not plugged in: ' + got.loose.join(', '));
      if (got.moved.length) problems.push('moved: ' + got.moved.join(', '));
      problems.push(...got.toasts, ...pg.errors, ...(got.status ? [got.status] : []));
      for (const [n, r] of Object.entries(got.P)) if (r.burnt || r.blown || r.shorted || r.hot) problems.push(`${n} is in trouble`);
      let ok = false;
      try { ok = !!p.check(got.P); } catch (e) { problems.push(e.message); }
      if (!ok) problems.push('CHECK FAILED ' + JSON.stringify(Object.fromEntries(Object.entries(got.P).map(([n, r]) => [n, Object.fromEntries(Object.entries(r).filter(([k, v]) => v != null && k !== 'pins' && k !== 'cells' && v !== false))]))).slice(0, 1500));
      console.log(problems.length ? 'BAD ' : 'ok  ', p.id, `${state.parts.length} parts ${state.wires.length} wires`, problems.join(' | '));
      if (problems.length) failed++;
      // the picture shows the circuit in the middle of running; the pins it had then travel with it
      const parts = got.live.parts.map(({ comments, burnt, ...x }) => x);
      results.set(p.id, { version: got.live.version, parts, wires: got.live.wires });
    }
    // the older examples only need pictures, taken while their sketches run
    for (let e; (e = older.shift());) {
      const live = await pg.run(`const q = window.circuitdynamix; q.loadState(${JSON.stringify(e.state)});
        if (${e.arduino}) { document.getElementById('btn-tidy').click(); await new Promise(r => setTimeout(r, 300)); }
        const board = [...q.parts.values()].find(x => x.props.sketch);
        q.setSimMode(true);
        await new Promise(r => setTimeout(r, 1300));
        const live = q.serialize();
        q.setSimMode(false);
        return live;`);
      results.set(e.id, live);
      if (e.arduino) tidied[e.id] = live.wires;
    }
    // pictures, through the same renderer the gallery uses
    await pg.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false });
    await pg.go(`${BASE}/app.html?embed=snapshot`, 'document.documentElement.dataset.snapshotReady === "1" && window.circuitdynamix?.gallery');
    await wait(500);
    return pg;
  } catch (e) { pg.close(); throw e; }
}

globalThis.RAW_EXAMPLES = true;
const tidied = {};
const older = only.length ? [] : (await import('../../web/js/gallery_examples.js')).GALLERY_EXAMPLES.filter(e => !PROJECTS.some(p => p.id === e.id));
const jobs = [...list];
const shots = [...list, ...older];
const pages = await Promise.all([9361, 9362, 9363].slice(0, Math.min(+(process.env.PAGES ?? 1), Math.ceil(list.length / 2))).map(port => worker(port, jobs))).catch(async e => { console.error(e); open.forEach(p => p.close()); await wait(1000); process.exit(1); });
const round = v => (typeof v === 'number' ? +v.toFixed(3) : v);
const compact = s => JSON.stringify(s, (k, v) => round(v));
const file = join(ROOT, 'web/js/gallery_projects.js');
const before = existsSync(file) ? await import('file:///' + file.replaceAll('\\', '/')) : {}, old = before.PROJECTS ?? [];
const all = PROJECTS.map(p => {
  const state = results.get(p.id) ?? old.find(o => o.id === p.id)?.state;
  return state && { id: p.id, title: p.title, brief: p.brief, description: p.about, category: p.category, arduino: !!p.sketch, state };
}).filter(Boolean);
writeFileSync(file, `// Written by tools/gallery/build.mjs from tools/gallery/projects.mjs. Change those, not this file.\nexport const PROJECTS = [\n${all.map(p => compact(p)).join(',\n')},\n];\n// the wires of the Arduino examples in gallery_examples.js, tidied\nexport const EXAMPLE_WIRES = ${compact({ ...before.EXAMPLE_WIRES, ...tidied })};\n`);

const out = join(ROOT, 'web/assets/gallery');
mkdirSync(out, { recursive: true });
await Promise.all(pages.map(async pg => {
  for (let p; (p = shots.shift());) {
    const d = await pg.run(`return await window.circuitdynamix.gallery.snapshot(${compact(results.get(p.id))})`);
    if (!d?.startsWith('data:image/webp')) { console.log('no picture of', p.id); failed++; continue; }
    writeFileSync(join(out, `${p.id}.webp`), Buffer.from(d.split(',')[1], 'base64'));
  }
  pg.close();
}));
console.log(failed ? `${failed} problems` : 'all good');
setTimeout(() => process.exit(failed ? 1 : 0), 900);
