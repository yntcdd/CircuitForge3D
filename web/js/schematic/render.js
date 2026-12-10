// Draws a circuit as a flat schematic from the same data the 3D editor uses:
// one symbol per part, placed where the part really is, and one line per wire.
// It is used for the 2D editor and for the thumbnails in the library and gallery.

let GEOM = { pins: {}, boxes: {}, holes: new Map() };

/** pins: { type: { pin: {x, z} } }, boxes: { type: {minX, maxX, minZ, maxZ} }, holes: Map(key -> {x, z, group}) */
export function initGeom(geom) { GEOM = geom; }

export const LIGHT = { ink: '#1f2a37', dim: '#7b8a9c', fill: '#ffffff', board: '#f3f6fa', strip: '#cfe3f8', accent: '#1e78d6', paper: '#f6f9fc' };

const f = n => +n.toFixed(2);
const pt = p => `${f(p.x)},${f(p.y)}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const dir = (a, b) => { const d = dist(a, b) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; };
const perp = d => ({ x: -d.y, y: d.x });
const off = (p, n, k) => ({ x: p.x + n.x * k, y: p.y + n.y * k });

/** the same turn the 3D scene applies: rot is in quarter turns about the up axis */
export function turn(p, r) {
  const a = r * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: -p.x * s + p.z * c };
}

export function pinPos(part, pin) {
  const o = GEOM.pins[part.type]?.[pin];
  if (!o) return null;
  const t = turn({ x: o.x, z: o.z }, part.rot ?? 0);
  return { x: part.x + t.x, y: part.z + t.y };
}

export function holePos(board, key) {
  const h = GEOM.holes.get(key);
  if (!h) return null;
  const t = turn({ x: h.x, z: h.z }, board.rot ?? 0);
  return { x: board.x + t.x, y: board.z + t.y };
}

/** the breadboard hole under a point, if there is one */
export function holeNear(board, p, tol = 0.45) {
  const local = turn({ x: p.x - board.x, z: p.y - board.z }, -(board.rot ?? 0));
  let best = null, bestD = tol;
  for (const [key, h] of GEOM.holes) {
    const d = Math.hypot(local.x - h.x, local.z - h.z);
    if (d < bestD) { best = key; bestD = d; }
  }
  return best;
}

export function endpointPos(byId, ep) {
  if (!ep) return null;
  if (ep.kind === 'hole') { const b = byId.get(ep.board); return b ? holePos(b, ep.hole) : null; }
  const p = byId.get(ep.part);
  return p ? pinPos(p, ep.pin) : null;
}

/** every hole that has a wire on it or a part leg in it, as "boardId:holeKey" */
export function usedHoles(state) {
  const used = new Set();
  const boards = state.parts.filter(p => p.type === 'breadboard');
  for (const w of state.wires) for (const ep of [w.a, w.b]) if (ep.kind === 'hole') used.add(`${ep.board}:${ep.hole}`);
  for (const p of state.parts) {
    if (p.type === 'breadboard') continue;
    for (const pin of Object.keys(GEOM.pins[p.type] ?? {})) {
      const pos = pinPos(p, pin);
      if (!pos) continue;
      for (const b of boards) {
        const key = holeNear(b, pos, 0.3);
        if (key) { used.add(`${b.id}:${key}`); break; }
      }
    }
  }
  return used;
}

/** a schematic-style path: straight along the first axis, then across */
export function route(a, b) {
  if (Math.abs(a.x - b.x) < 0.01 || Math.abs(a.y - b.y) < 0.01) return [a, b];
  const mx = (a.x + b.x) / 2;
  return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
}

// ---------------------------------------------------------------- drawing helpers
const ln = (a, b, extra = '') => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" ${extra}/>`;
const pl = (pts, extra = '') => `<polyline points="${pts.map(pt).join(' ')}" ${extra}/>`;
const pg = (pts, extra = '') => `<polygon points="${pts.map(pt).join(' ')}" ${extra}/>`;
const ci = (c, r, extra = '') => `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(r)}" ${extra}/>`;
const tx = (p, s, size, extra = '') => `<text x="${f(p.x)}" y="${f(p.y)}" font-size="${size}" text-anchor="middle" dominant-baseline="middle" ${extra}>${esc(s)}</text>`;

function zigzag(a, b, amp = 0.6, n = 6) {
  const d = dir(a, b), nn = perp(d);
  const pts = [a];
  for (let i = 1; i <= n; i++) {
    const p = off(along(a, b, i / (n + 1)), nn, (i % 2 ? 1 : -1) * amp);
    pts.push(p);
  }
  pts.push(b);
  return pts;
}

/** an arrow head pointing from a towards b */
function arrowHead(a, b, size, extra) {
  const d = dir(a, b), nn = perp(d);
  const tip = b, base = off(b, d, -size);
  return pg([tip, off(base, nn, size * 0.45), off(base, nn, -size * 0.45)], extra);
}

export function partBox(type, part) {
  const b = GEOM.boxes[type];
  if (!b) return null;
  const cs = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]].map(([x, z]) => turn({ x, z }, part.rot ?? 0));
  const xs = cs.map(c => c.x), ys = cs.map(c => c.y);
  return { x: part.x + Math.min(...xs), y: part.z + Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

const rect = (b, pad, extra) => `<rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${f(b.w + pad * 2)}" height="${f(b.h + pad * 2)}" rx="0.4" ${extra}/>`;

// ---------------------------------------------------------------- symbols
// Each symbol is drawn from where its pins really are, so it always lines up
// with the wires and with the 3D model.
const SYMBOLS = {
  resistor(P, th, part) {
    const [a, b] = [P.p1, P.p2];
    return pl(zigzag(a, b), `fill="none" stroke="${th.ink}" stroke-width="0.28" stroke-linejoin="round"`)
      + (part.props?.label ? tx(off(mid(a, b), perp(dir(a, b)), -1.2), part.props.label, 1.1, `fill="${th.dim}"`) : '');
  },
  led(P, th, part, live) {
    const [a, b] = [P.anode, P.cathode];
    const d = dir(a, b), n = perp(d);
    const base = along(a, b, 0.3), apex = along(a, b, 0.68), bar = along(a, b, 0.74);
    const lit = live?.on;
    const body = `fill="${lit ? th.accent : th.fill}" stroke="${th.ink}" stroke-width="0.28" stroke-linejoin="round"`;
    return ln(a, base, `stroke="${th.ink}" stroke-width="0.28"`)
      + pg([off(base, n, 0.85), apex, off(base, n, -0.85)], body)
      + ln(off(bar, n, 0.85), off(bar, n, -0.85), `stroke="${th.ink}" stroke-width="0.34"`)
      + ln(apex, b, `stroke="${th.ink}" stroke-width="0.28"`)
      + [0.9, 1.6].map(k => {
        const s = off(along(a, b, 0.45), n, -1.1 - k * 0.2), e = off(s, { x: d.x * 0.5 + n.x * 0.9, y: d.y * 0.5 + n.y * 0.9 }, 1.2);
        return ln(s, e, `stroke="${th.dim}" stroke-width="0.18"`) + arrowHead(s, e, 0.5, `fill="${th.dim}"`);
      }).join('');
  },
  diode(P, th) {
    const [a, b] = [P.anode, P.cathode];
    const n = perp(dir(a, b));
    const base = along(a, b, 0.3), apex = along(a, b, 0.68), bar = along(a, b, 0.74);
    return ln(a, base, `stroke="${th.ink}" stroke-width="0.28"`)
      + pg([off(base, n, 0.85), apex, off(base, n, -0.85)], `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28" stroke-linejoin="round"`)
      + ln(off(bar, n, 0.85), off(bar, n, -0.85), `stroke="${th.ink}" stroke-width="0.34"`)
      + ln(apex, b, `stroke="${th.ink}" stroke-width="0.28"`);
  },
  battery(P, th) {
    const [a, b] = [P.pos, P.neg];
    const n = perp(dir(a, b));
    const p1 = along(a, b, 0.42), p2 = along(a, b, 0.58);
    return ln(a, p1, `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(p1, n, 1.1), off(p1, n, -1.1), `stroke="${th.ink}" stroke-width="0.26"`)
      + ln(off(p2, n, 0.55), off(p2, n, -0.55), `stroke="${th.ink}" stroke-width="0.6"`)
      + ln(p2, b, `stroke="${th.ink}" stroke-width="0.28"`)
      + tx(off(p1, n, -1.9), '+', 1.2, `fill="${th.dim}"`);
  },
  supply(P, th, part) {
    const [a, b] = [P.pos, P.neg];
    const m = mid(a, b), d = dir(a, b), r = 1.3;
    return ln(a, off(m, d, -r), `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(m, d, r), b, `stroke="${th.ink}" stroke-width="0.28"`)
      + ci(m, r, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + tx(off(m, d, -0.5), '+', 1.1, `fill="${th.ink}"`) + tx(off(m, d, 0.5), '−', 1.1, `fill="${th.ink}"`)
      + tx(off(m, perp(d), -2.1), `${part.props?.volts ?? 5} V`, 1.1, `fill="${th.dim}"`);
  },
  isource(P, th, part) {
    const [a, b] = [P.pos, P.neg];
    const m = mid(a, b), d = dir(a, b), r = 1.3;
    const s = off(m, d, -0.8), e = off(m, d, 0.6);
    return ln(a, off(m, d, -r), `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(m, d, r), b, `stroke="${th.ink}" stroke-width="0.28"`)
      + ci(m, r, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + ln(s, e, `stroke="${th.ink}" stroke-width="0.26"`) + arrowHead(s, e, 0.6, `fill="${th.ink}"`)
      + tx(off(m, perp(d), -2.1), `${part.props?.amps ?? 0.02} A`, 1.1, `fill="${th.dim}"`);
  },
  capacitor(P, th, part) {
    const [a, b] = [P.pos, P.neg];
    const n = perp(dir(a, b));
    const p1 = along(a, b, 0.46), p2 = along(a, b, 0.54);
    return ln(a, p1, `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(p1, n, 0.95), off(p1, n, -0.95), `stroke="${th.ink}" stroke-width="0.34"`)
      + ln(off(p2, n, 0.95), off(p2, n, -0.95), `stroke="${th.ink}" stroke-width="0.34"`)
      + ln(p2, b, `stroke="${th.ink}" stroke-width="0.28"`)
      + tx(off(mid(a, b), n, -1.8), `${part.props?.uf ?? 100} µF`, 1, `fill="${th.dim}"`);
  },
  buzzer(P, th) {
    const [a, b] = [P.pos, P.neg];
    const m = mid(a, b), d = dir(a, b), r = 1.2;
    return ln(a, off(m, d, -r), `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(m, d, r), b, `stroke="${th.ink}" stroke-width="0.28"`)
      + ci(m, r, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + tx(m, '♪', 1.5, `fill="${th.ink}"`);
  },
  motor(P, th) {
    const [a, b] = [P.pos, P.neg];
    const m = mid(a, b), d = dir(a, b), r = 1.4;
    return ln(a, off(m, d, -r), `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(off(m, d, r), b, `stroke="${th.ink}" stroke-width="0.28"`)
      + ci(m, r, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + tx(m, 'M', 1.4, `fill="${th.ink}"`);
  },
  switch(P, th, part) {
    const on = part.props?.slide === 'right';
    const c = P.common, t = on ? P.right : P.left;
    return ln(P.left, P.right, `stroke="${th.dim}" stroke-width="0.16" stroke-dasharray="0.4 0.4"`)
      + ln(c, t, `stroke="${th.ink}" stroke-width="0.34"`)
      + ci(c, 0.35, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.26"`)
      + ci(t, 0.35, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.26"`);
  },
  pushbutton(P, th, part) {
    const pressed = part.props?.pressed;
    return ln(P['1a'], P['1b'], `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(P['2a'], P['2b'], `stroke="${th.ink}" stroke-width="0.28"`)
      + ln(P['1a'], P['2a'], `stroke="${pressed ? th.ink : th.dim}" stroke-width="${pressed ? 0.3 : 0.16}" ${pressed ? '' : 'stroke-dasharray="0.4 0.4"'}`)
      + ci(P['1a'], 0.3, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.24"`)
      + ci(P['2a'], 0.3, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.24"`);
  },
  pot(P, th, part) {
    const m = mid(P.end1, P.end2);
    const w = P.wiper ?? m;
    const d = dir(w, m);
    return pl(zigzag(P.end1, P.end2, 0.5, 6), `fill="none" stroke="${th.ink}" stroke-width="0.26" stroke-linejoin="round"`)
      + ln(w, off(m, d, -0.4), `stroke="${th.ink}" stroke-width="0.26"`)
      + arrowHead(w, off(m, d, -0.4), 0.6, `fill="${th.ink}"`)
      + tx(off(w, perp(d), 1.2), `${Math.round((part.props?.turn ?? 0.5) * 100)}%`, 0.9, `fill="${th.dim}"`);
  },
  npn: transistor, pnp: transistor,
  servo(P, th) {
    const b = pinsBox(P);
    return rect(b, 0.8, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + tx(mid({ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }), 'servo', 1, `fill="${th.ink}"`);
  },
  ic14: chip, ic16: chip,
  sevenseg(P, th, part, live) {
    const b = pinsBox(P);
    const r = { x: b.x - 0.8, y: b.y - 0.8, w: b.w + 1.6, h: b.h + 1.6 };
    const seg = (x1, y1, x2, y2, on) => ln({ x: r.x + r.w * x1, y: r.y + r.h * y1 }, { x: r.x + r.w * x2, y: r.y + r.h * y2 },
      `stroke="${on ? '#e8231c' : th.dim}" stroke-width="${Math.min(r.w, r.h) * 0.07}" stroke-linecap="round" opacity="${on ? 1 : 0.45}"`);
    const lit = live?.segs ?? {};
    const s = { a: [0.3, 0.16, 0.7, 0.16], b: [0.72, 0.2, 0.72, 0.46], c: [0.72, 0.54, 0.72, 0.8], d: [0.3, 0.84, 0.7, 0.84],
      e: [0.28, 0.54, 0.28, 0.8], f: [0.28, 0.2, 0.28, 0.46], g: [0.3, 0.5, 0.7, 0.5] };
    return rect(r, 0, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
      + Object.entries(s).map(([k, v]) => seg(...v, !!lit[k])).join('');
  },
  dipswitch: dip, dipswitch8: dip,
};

function pinsBox(P) {
  const ps = Object.values(P).filter(Boolean);
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

function transistor(P, th, part) {
  const pts = [P.e, P.b, P.c].filter(Boolean);
  const m = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  const r = 1.7;
  const pnp = part.type === 'pnp';
  const stub = (p) => ln(p, off(m, dir(p, m), r), `stroke="${th.ink}" stroke-width="0.28"`);
  const eIn = off(m, dir(P.e, m), r * 0.55), eOut = off(m, dir(P.e, m), r * 1.05);
  return ci(m, r, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.28"`)
    + pts.map(stub).join('')
    + ln(off(m, dir(P.b, m), r * 0.55), off(m, dir(P.c, m), r * 0.55), `stroke="${th.ink}" stroke-width="0.28"`)
    + arrowHead(pnp ? eIn : eOut, pnp ? eOut : eIn, 0.7, `fill="${th.ink}"`);
}

function chip(P, th, part) {
  const b = pinsBox(P);
  const name = part.props?.chip ?? 'IC';
  const pins = Object.entries(P).filter(([, p]) => p).map(([k, p]) =>
    ci(p, 0.28, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.2"`) + tx(off(p, { x: 0, y: p.y < b.y + b.h / 2 ? 1 : -1 }, 0.75), k, 0.7, `fill="${th.dim}"`));
  return rect(b, 0.55, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.3"`)
    + pins.join('')
    + tx(mid({ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }), name, Math.min(1.5, Math.max(0.9, b.h * 0.3)), `fill="${th.ink}" font-weight="600"`);
}

function dip(P, th, part) {
  const b = pinsBox(P);
  const n = Object.keys(P).length / 2;
  const on = part.props?.on ?? [];
  const cells = [];
  for (let k = 0; k < n; k++) {
    const x = b.x + (b.w * (k + 0.5)) / n;
    const y = b.y + b.h / 2;
    const s = Math.min(b.w / n, b.h) * 0.36;
    cells.push(`<rect x="${f(x - s)}" y="${f(y - s)}" width="${f(s * 2)}" height="${f(s * 2)}" rx="0.15" fill="${on[k] ? th.accent : th.fill}" stroke="${th.ink}" stroke-width="0.2"/>`);
  }
  return rect(b, 0.5, `fill="${th.fill}" stroke="${th.ink}" stroke-width="0.3"`) + cells.join('');
}

function boardMarkup(board, used, th, selected) {
  const holes = [...GEOM.holes.entries()];
  if (!holes.length) return '';
  const cs = holes.map(([, h]) => turn({ x: h.x, z: h.z }, board.rot ?? 0));
  const xs = cs.map(c => c.x), ys = cs.map(c => c.y);
  const b = { x: board.x + Math.min(...xs), y: board.z + Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  // every strip that carries something, so the hidden links inside the board are visible
  const strips = new Map();
  for (const [key, h] of holes) {
    if (!used.has(`${board.id}:${key}`)) continue;
    const p = turn({ x: h.x, z: h.z }, board.rot ?? 0);
    const g = strips.get(h.group) ?? { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
    g.x1 = Math.min(g.x1, board.x + p.x); g.y1 = Math.min(g.y1, board.z + p.y);
    g.x2 = Math.max(g.x2, board.x + p.x); g.y2 = Math.max(g.y2, board.z + p.y);
    strips.set(h.group, g);
  }
  let out = rect(b, 1.6, `fill="${th.board}" stroke="${selected ? th.accent : th.dim}" stroke-width="${selected ? 0.4 : 0.22}" data-kind="part" data-id="${board.id}"`);
  for (const g of strips.values()) {
    out += `<rect x="${f(g.x1 - 0.45)}" y="${f(g.y1 - 0.45)}" width="${f(g.x2 - g.x1 + 0.9)}" height="${f(g.y2 - g.y1 + 0.9)}" rx="0.45" fill="${th.strip}"/>`;
  }
  for (const [key, h] of holes) {
    if (!used.has(`${board.id}:${key}`)) continue;
    const p = turn({ x: h.x, z: h.z }, board.rot ?? 0);
    out += ci({ x: board.x + p.x, y: board.z + p.y }, 0.32, `fill="${th.ink}" data-kind="hole" data-board="${board.id}" data-hole="${key}"`);
  }
  return out;
}

// ---------------------------------------------------------------- scene
function partMarkup(part, th, opts) {
  const P = {};
  for (const pin of Object.keys(GEOM.pins[part.type] ?? {})) P[pin] = pinPos(part, pin);
  const draw = SYMBOLS[part.type];
  const sel = opts.selected?.kind === 'part' && opts.selected.id === part.id;
  const box = partBox(part.type, part);
  let out = `<g data-kind="part" data-id="${part.id}">`;
  if (box) out += rect(box, 0.5, `fill="transparent" stroke="${sel ? th.accent : 'none'}" stroke-width="0.3" stroke-dasharray="0.5 0.4"`);
  out += draw ? draw(P, th, part, opts.live?.[part.id]) : rect(box ?? { x: part.x - 1, y: part.z - 1, w: 2, h: 2 }, 0, `fill="${th.fill}" stroke="${th.ink}"`);
  for (const [pin, p] of Object.entries(P)) {
    if (p) out += ci(p, 0.5, `fill="transparent" stroke="${th.accent}" stroke-width="0.14" opacity="0.55" data-kind="pin" data-part="${part.id}" data-pin="${pin}"`);
  }
  return out + '</g>';
}

function wireMarkup(w, byId, th, selected, colorOf) {
  const a = endpointPos(byId, w.a), b = endpointPos(byId, w.b);
  if (!a || !b) return '';
  const pts = route(a, b).map(pt).join(' ');
  const color = colorOf?.(w.color) ?? w.color ?? th.ink;
  return `<g data-kind="wire" data-id="${w.id}">`
    + `<polyline points="${pts}" fill="none" stroke="transparent" stroke-width="1.1"/>`
    + `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${selected ? 0.5 : 0.32}" stroke-linejoin="round" stroke-linecap="round"/>`
    + ci(a, 0.26, `fill="${color}"`) + ci(b, 0.26, `fill="${color}"`) + '</g>';
}

export function sceneMarkup(state, opts = {}) {
  const th = opts.theme ?? LIGHT;
  const byId = new Map(state.parts.map(p => [p.id, p]));
  const used = usedHoles(state);
  let out = '';
  for (const p of state.parts) if (p.type === 'breadboard') out += boardMarkup(p, used, th, opts.selected?.kind === 'part' && opts.selected.id === p.id);
  for (const w of state.wires) out += wireMarkup(w, byId, th, opts.selected?.kind === 'wire' && opts.selected.id === w.id, opts.wireColor);
  for (const p of state.parts) if (p.type !== 'breadboard') out += partMarkup(p, th, opts);
  return out;
}

export function bounds(state) {
  const byId = new Map(state.parts.map(p => [p.id, p]));
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const add = p => { if (!p) return; x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); };
  for (const p of state.parts) {
    const b = partBox(p.type, p);
    if (b) { add({ x: b.x, y: b.y }); add({ x: b.x + b.w, y: b.y + b.h }); }
    for (const pin of Object.keys(GEOM.pins[p.type] ?? {})) add(pinPos(p, pin));
  }
  for (const w of state.wires) { add(endpointPos(byId, w.a)); add(endpointPos(byId, w.b)); }
  return Number.isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;
}

/** a small standalone picture of a circuit, stored with it in the library and the gallery */
export function thumbSvg(state, { w = 320, h = 200 } = {}) {
  const b = bounds(state);
  if (!b) return '';
  const pad = Math.max(2, Math.max(b.w, b.h) * 0.06);
  const vb = `${f(b.x - pad)} ${f(b.y - pad)} ${f(b.w + pad * 2)} ${f(b.h + pad * 2)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">`
    + `<rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${f(b.w + pad * 2)}" height="${f(b.h + pad * 2)}" fill="${LIGHT.paper}"/>`
    + sceneMarkup(state) + '</svg>';
}
