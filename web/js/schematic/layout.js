// Turns the circuit the 3D editor holds into a proper circuit diagram:
// standard symbols laid out on a grid, orthogonal wires, junction dots and
// ground symbols. The parts and the connections are the same data; only the
// drawing changes.
import { holesOf, holeInfo, pinPos, holeNear } from './geom.js';
import { SYMBOLS, terminalsOf, rotate, outward, text, LIGHT, LINE_PX } from './symbols.js';

const f = n => +n.toFixed(2);
const EPS = 1e-6;
const GAP = 3.5;                      // space kept between neighbouring symbols, enough for a wire to pass
const ROW_WIDTH = 56;                 // how wide a row of automatically placed symbols may get
const FIXED_UPRIGHT = new Set(['battery', 'supply', 'isource']);   // sources always stand with + on top

const boxOf = (box, x, y, r) => {
  const cs = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([px, py]) => rotate({ x: px, y: py }, r));
  const xs = cs.map(c => c.x), ys = cs.map(c => c.y);
  return { x1: x + Math.min(...xs), y1: y + Math.min(...ys), x2: x + Math.max(...xs), y2: y + Math.max(...ys) };
};

function symbolOf(part, def, x, y, r) {
  const pins = {};
  const terms = [];
  const map = terminalsOf(part.type);
  for (const [pin, local] of Object.entries(def.pins)) {
    const p = rotate(local, r);
    pins[pin] = { x: x + p.x, y: y + p.y };
    const i = map[pin];
    terms[i] ??= { key: `${part.id}#${i}`, part: part.id, x: x + p.x, y: y + p.y, dir: rotate(outward(local), r), net: null };
  }
  return { id: part.id, part, type: part.type, def, x, y, r, box: boxOf(def.box, x, y, r), pins, terms: terms.filter(Boolean), designator: '', value: def.value?.(part) ?? null };
}

/** a part nobody has placed on the diagram yet follows its position on the workbench */
function autoRotation(part, def) {
  const names = Object.keys(def.pins);
  if (names.length !== 2 || FIXED_UPRIGHT.has(part.type)) return 0;
  const a = pinPos(part, names[0]), b = pinPos(part, names[1]);
  if (!a || !b) return 0;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dy) > Math.abs(dx)) return dy > 0 ? 1 : 3;
  return dx > 0 ? 0 : 2;
}

function placeSymbols(parts) {
  const out = [];
  const waiting = [];
  for (const p of parts) {
    const def = SYMBOLS[p.type];
    if (!def) continue;
    const sch = p.sch && Number.isFinite(p.sch.x) && Number.isFinite(p.sch.y)
      ? { x: p.sch.x, y: p.sch.y, r: ((Math.round(p.sch.r ?? 0) % 4) + 4) % 4 } : null;
    if (sch) out.push(symbolOf(p, def, sch.x, sch.y, sch.r));
    else waiting.push({ p, def });
  }

  // Loop layout: place source at top, arrange others in a chain below forming a loop
  const sourceTypes = new Set(['battery', 'supply', 'isource']);
  const sourceIdx = waiting.findIndex(w => sourceTypes.has(w.p.type));
  
  if (sourceIdx >= 0 && waiting.length > 1) {
    // Extract source and sort others by connectivity
    const source = waiting.splice(sourceIdx, 1)[0];
    const sourceSize = boxOf(source.def.box, 0, 0, 0);
    const sourceW = sourceSize.x2 - sourceSize.x1;
    
    // Place source at top center
    const sourceX = ROW_WIDTH / 2 - sourceW / 2;
    const sourceY = 0;
    out.push(symbolOf(source.p, source.def, sourceX, sourceY - sourceSize.y1, 0));
    
    // Arrange others in a loop: top row goes right, bottom row comes back left
    const half = Math.ceil(waiting.length / 2);
    const topRow = waiting.slice(0, half);
    const bottomRow = waiting.slice(half).reverse();
    
    let cursorX = 0, topY = sourceSize.y2 - sourceSize.y1 + GAP * 2;
    let rowH = 0;
    
    // Top row: left to right
    for (const { p, def } of topRow) {
      const r = autoRotation(p, def);
      const size = boxOf(def.box, 0, 0, r);
      const w = size.x2 - size.x1, h = size.y2 - size.y1;
      let x = cursorX - size.x1, y = topY - size.y1;
      for (let i = 0; i < 60; i++) {
        const box = boxOf(def.box, x, y, r);
        const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
        if (!hit) break;
        y = hit.box.y2 + GAP - size.y1;
      }
      out.push(symbolOf(p, def, x, y, r));
      cursorX += w + GAP;
      rowH = Math.max(rowH, h);
    }
    
    // Bottom row: right to left (creates the loop return path)
    let bottomX = cursorX - GAP;
    const bottomY = topY + rowH + GAP * 2;
    for (const { p, def } of bottomRow) {
      const r = autoRotation(p, def);
      const size = boxOf(def.box, 0, 0, r);
      const w = size.x2 - size.x1, h = size.y2 - size.y1;
      bottomX -= w + GAP;
      let x = bottomX - size.x1, y = bottomY - size.y1;
      for (let i = 0; i < 60; i++) {
        const box = boxOf(def.box, x, y, r);
        const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
        if (!hit) break;
        y = hit.box.y2 + GAP - size.y1;
      }
      out.push(symbolOf(p, def, x, y, r));
    }
  } else {
    // Fallback: original row-based layout
    const rows = [];
    for (const item of [...waiting].sort((a, b) => a.p.z - b.p.z || a.p.id - b.p.id)) {
      const row = rows[rows.length - 1];
      if (row && item.p.z - row[0].p.z <= 4) row.push(item);
      else rows.push([item]);
    }
    let cursorX = 0, cursorY = 0;
    for (const row of rows) {
      row.sort((a, b) => a.p.x - b.p.x || a.p.id - b.p.id);
      let rowH = 0;
      for (const { p, def } of row) {
        const r = autoRotation(p, def);
        const size = boxOf(def.box, 0, 0, r);
        const w = size.x2 - size.x1, h = size.y2 - size.y1;
        if (cursorX > 0 && cursorX + w > ROW_WIDTH) { cursorY += rowH + GAP; cursorX = 0; rowH = 0; }
        let x = cursorX - size.x1, y = cursorY - size.y1;
        for (let i = 0; i < 60; i++) {
          const box = boxOf(def.box, x, y, r);
          const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
          if (!hit) break;
          y = hit.box.y2 + GAP - size.y1;
        }
        out.push(symbolOf(p, def, x, y, r));
        cursorX += w + GAP;
        rowH = Math.max(rowH, h);
      }
      cursorY += rowH + GAP;
      cursorX = 0;
    }
  }

  // designators: R1, R2, C1, ... numbered by the order the parts were created
  const counters = new Map();
  for (const s of [...out].sort((a, b) => a.id - b.id)) {
    const n = (counters.get(s.def.prefix) ?? 0) + 1;
    counters.set(s.def.prefix, n);
    s.designator = s.def.prefix + n;
  }
  return out;
}

// ---------------------------------------------------------------- connections
const nodeOf = ep => (ep?.kind === 'hole' ? `B${ep.board}:${ep.hole}` : ep?.kind === 'pin' ? `P${ep.part}:${ep.pin}` : null);

/**
 * Which pins are joined, following the breadboard strips, the legs plugged
 * into them and the wires. `mounts` (part id -> board id) comes from the 3D
 * scene when it is available; without it the legs are matched by position.
 */
function netsOf(state, symbols, boards, mounts) {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    for (let c = k; parent.get(c) !== r;) { const n = parent.get(c); parent.set(c, r); c = n; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  const adj = new Map();
  const edge = (a, b, wireId) => {
    find(a); find(b);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push({ to: b, wireId });
    adj.get(b).push({ to: a, wireId });
  };

  const holes = holesOf();
  for (const b of boards) for (const [key, h] of holes) {
    const strip = `B${b.id}:G:${h.group}`;
    union(`B${b.id}:${key}`, strip);
    edge(`B${b.id}:${key}`, strip, null);       // so a path can be traced from a hole to the legs sharing its strip
  }

  const byId = new Map(state.parts.map(p => [p.id, p]));
  const termNode = new Map();          // node -> { key, term }
  for (const s of symbols) {
    const map = terminalsOf(s.type);
    const firstOfTerm = new Map();
    for (const pin of Object.keys(s.def.pins)) {
      const node = `P${s.id}:${pin}`;
      union(node, node);
      const t = s.terms[map[pin]];
      t.node = node;
      termNode.set(node, { key: t.key, term: t });
      if (!firstOfTerm.has(t.key)) firstOfTerm.set(t.key, node);
      // pins that share a spot on the symbol are tied inside the part
      for (const [other, idx] of Object.entries(map)) if (idx === map[pin] && other !== pin) union(node, `P${s.id}:${other}`);
    }
    const board = mounts ? byId.get(mounts[s.id]) : null;
    const candidates = mounts ? (board ? [board] : []) : boards;
    if (!candidates.length) continue;
    for (const pin of Object.keys(s.def.pins)) {
      const pos = pinPos(s.part, pin);
      if (!pos) continue;
      for (const b of candidates) {
        const key = holeNear(b, pos, 0.3);
        const group = key != null ? holeInfo(key)?.group : null;
        if (group == null) continue;
        const strip = `B${b.id}:G:${group}`;
        union(`P${s.id}:${pin}`, strip);
        edge(`P${s.id}:${pin}`, strip, null);
        break;
      }
    }
  }

  for (const w of state.wires) {
    const a = nodeOf(w.a), b = nodeOf(w.b);
    if (!a || !b) continue;
    union(a, b);
    edge(a, b, w.id);
  }

  const nets = new Map();              // root -> terminal list
  for (const { key, term } of termNode.values()) {
    const root = find(term.node);
    if (!nets.has(root)) nets.set(root, new Map());
    const net = nets.get(root);
    if (!net.has(key)) net.set(key, term);
    term.net = root;
  }

  const links = [];
  const grounds = [];
  for (const [root, terms] of nets) {
    const list = [...terms.values()];
    for (const t of list) t.net = root;
    const isGround = symbols.some(s => (s.type === 'battery' || s.type === 'supply')
      && Object.entries(s.pins).some(([pin, p]) => pin === 'neg' && find(`P${s.id}:${pin}`) === root));
    if (isGround) { for (const t of list) grounds.push({ x: t.x, y: t.y, dir: t.dir }); continue; }
    if (list.length < 2) continue;

    // a spanning tree over the terminals, so every drawn line is a real connection
    const start = list[0].node;
    const seen = new Map([[start, { parent: null, wireId: null }]]);
    const queue = [start];
    while (queue.length) {
      const n = queue.shift();
      for (const e of adj.get(n) ?? []) {
        if (seen.has(e.to)) continue;
        seen.set(e.to, { parent: n, wireId: e.wireId });
        queue.push(e.to);
      }
    }
    for (const t of list.slice(1)) {
      let n = t.node, wireId = null;
      for (;;) {
        const step = seen.get(n);
        if (!step || step.parent == null) break;
        if (wireId == null && step.wireId != null) wireId = step.wireId;
        n = step.parent;
        const other = termNode.get(n);
        if (other && other.key !== t.key) {
          const a = other.term;
          if (a.x !== t.x || a.y !== t.y) links.push({ a: { x: a.x, y: a.y, dir: a.dir, part: a.part }, b: { x: t.x, y: t.y, dir: t.dir, part: t.part }, wireId, net: root });
          break;
        }
      }
    }
  }
  return { links, grounds };
}

// ---------------------------------------------------------------- routing
const segOf = (a, b) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
const flat = s => Math.abs(s.y1 - s.y2) < EPS;
const straight = s => Math.abs(s.x1 - s.x2) < EPS;
const spanX = s => [Math.min(s.x1, s.x2), Math.max(s.x1, s.x2)];
const spanY = s => [Math.min(s.y1, s.y2), Math.max(s.y1, s.y2)];

function throughBox(s, b) {
  const [x1, x2] = spanX(s), [y1, y2] = spanY(s);
  const ox = Math.min(x2, b.x2 - 0.15) - Math.max(x1, b.x1 + 0.15);
  const oy = Math.min(y2, b.y2 - 0.15) - Math.max(y1, b.y1 + 0.15);
  // an orthogonal segment has no extent in one axis, so that axis is tested against the box instead
  if (flat(s)) return ox > EPS && s.y1 > b.y1 + 0.15 && s.y1 < b.y2 - 0.15;
  if (straight(s)) return oy > EPS && s.x1 > b.x1 + 0.15 && s.x1 < b.x2 - 0.15;
  return ox > EPS && oy > EPS;
}

function overlap(a, b) {
  if (flat(a) !== flat(b)) return 0;
  if (flat(a)) {
    if (Math.abs(a.y1 - b.y1) > EPS) return 0;
    return Math.min(spanX(a)[1], spanX(b)[1]) - Math.max(spanX(a)[0], spanX(b)[0]);
  }
  if (Math.abs(a.x1 - b.x1) > EPS) return 0;
  return Math.min(spanY(a)[1], spanY(b)[1]) - Math.max(spanY(a)[0], spanY(b)[0]);
}

function crossing(a, b) {
  if (flat(a) === flat(b)) return false;
  const h = flat(a) ? a : b, v = flat(a) ? b : a;
  return v.x1 > spanX(h)[0] + EPS && v.x1 < spanX(h)[1] - EPS && h.y1 > spanY(v)[0] + EPS && h.y1 < spanY(v)[1] - EPS;
}

function onSegment(s, p) {
  const [x1, x2] = spanX(s), [y1, y2] = spanY(s);
  return p.x >= x1 - EPS && p.x <= x2 + EPS && p.y >= y1 - EPS && p.y <= y2 + EPS;
}

function candidates(a, b) {
  const out = [];
  const push = pts => {
    const q = pts.filter((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) > EPS || Math.abs(p.y - pts[i - 1].y) > EPS);
    if (q.length >= 2) out.push(q);
  };
  if (Math.abs(a.x - b.x) < EPS || Math.abs(a.y - b.y) < EPS) push([a, b]);
  push([a, { x: b.x, y: a.y }, b]);
  push([a, { x: a.x, y: b.y }, b]);
  const mx = Math.round((a.x + b.x) / 2), my = Math.round((a.y + b.y) / 2);
  for (const k of [0, 1, -1, 2, -2, 3, -3]) {
    push([a, { x: mx + k, y: a.y }, { x: mx + k, y: b.y }, b]);
    push([a, { x: a.x, y: my + k }, { x: b.x, y: my + k }, b]);
  }
  for (const k of [2, -2, 4, -4]) {
    push([a, { x: a.x, y: a.y + k }, { x: b.x, y: a.y + k }, b]);
    push([a, { x: a.x + k, y: a.y }, { x: a.x + k, y: b.y }, b]);
  }
  return out;
}

/** how much of a wire lies inside a box */
function insideLen(s, b) {
  const [x1, x2] = spanX(s), [y1, y2] = spanY(s);
  const ox = Math.max(0, Math.min(x2, b.x2) - Math.max(x1, b.x1));
  const oy = Math.max(0, Math.min(y2, b.y2) - Math.max(y1, b.y1));
  return flat(s) || straight(s) ? Math.min(ox, oy) : 0;
}

function score(points, boxes, segs, terms, net, ownA, ownB) {
  let total = 0;
  const last = points.length - 2;
  for (let i = 0; i < points.length - 1; i++) {
    const s = segOf(points[i], points[i + 1]);
    total += Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    if (crosses(s, i, last, boxes, ownA, ownB)) total += 1000;
    for (const o of segs) {
      if (o.net === net) continue;
      if (overlap(s, o) > 0.01) total += 800;
      else if (crossing(s, o)) total += 40;
      else if (onSegment(o, points[i]) || onSegment(o, points[i + 1])) total += 600;   // ending on someone else's line reads as a joint
    }
    for (const t of terms) if (t.net !== net && onSegment(s, t)) total += 500;
  }
  return total;
}

/** a pin drawn inside its own outline is reached by a short stub; anything longer is a wire through the body */
function crosses(s, i, last, boxes, ownA, ownB) {
  for (const b of boxes) {
    if (i === 0 && b.id === ownA && insideLen(s, b) <= 2) continue;
    if (i === last && b.id === ownB && insideLen(s, b) <= 2) continue;
    if (throughBox(s, b)) return true;
  }
  return false;
}

function bodyCount(points, boxes, ownA, ownB) {
  const last = points.length - 2;
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) if (crosses(segOf(points[i], points[i + 1]), i, last, boxes, ownA, ownB)) n++;
  return n;
}

// ---------------------------------------------- routing around the symbols
const CLEAR = 0.5;                 // how far a wire stays from a symbol body
const BEND = 3;                    // a turn costs this much, so routes stay simple
const STEP = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, null];

const hits = (s, b, pad) => {
  const [x1, x2] = spanX(s), [y1, y2] = spanY(s);
  const ox = Math.min(x2, b.x2 + pad) - Math.max(x1, b.x1 - pad);
  const oy = Math.min(y2, b.y2 + pad) - Math.max(y1, b.y1 - pad);
  if (flat(s)) return ox > EPS && s.y1 > b.y1 - pad + EPS && s.y1 < b.y2 + pad - EPS;
  if (straight(s)) return oy > EPS && s.x1 > b.x1 - pad + EPS && s.x1 < b.x2 + pad - EPS;
  return ox > EPS && oy > EPS;
};
const inside = (p, b, pad) => p.x > b.x1 - pad + EPS && p.x < b.x2 + pad - EPS && p.y > b.y1 - pad + EPS && p.y < b.y2 + pad - EPS;

/** everything a wire must not be drawn through: symbol bodies and ground symbols */
function obstaclesOf(symbols, grounds) {
  const out = symbols.map(s => ({ x1: s.box.x1, y1: s.box.y1, x2: s.box.x2, y2: s.box.y2, own: s.id, pad: CLEAR }));
  for (const g of grounds) {
    const n = { x: -g.dir.y, y: g.dir.x }, end = { x: g.x + g.dir.x * 2, y: g.y + g.dir.y * 2 }, half = 0.85;
    out.push({
      x1: Math.min(g.x, end.x) - Math.abs(n.x) * half, x2: Math.max(g.x, end.x) + Math.abs(n.x) * half,
      y1: Math.min(g.y, end.y) - Math.abs(n.y) * half, y2: Math.max(g.y, end.y) + Math.abs(n.y) * half,
      own: null, pad: 0.15,          // a ground is thin ink, so a wire may pass close to it
    });
  }
  return out;
}

/** the lines a wire may run along near a link: whole units plus every terminal row and column */
function lattice(a, b, terms, pad = 8) {
  const x1 = Math.floor(Math.min(a.x, b.x) - pad), x2 = Math.ceil(Math.max(a.x, b.x) + pad);
  const y1 = Math.floor(Math.min(a.y, b.y) - pad), y2 = Math.ceil(Math.max(a.y, b.y) + pad);
  const xs = new Set(), ys = new Set();
  for (let x = x1; x <= x2; x++) xs.add(x);
  for (let y = y1; y <= y2; y++) ys.add(y);
  for (const t of terms) {
    if (t.x >= x1 && t.x <= x2) xs.add(f(t.x));
    if (t.y >= y1 && t.y <= y2) ys.add(f(t.y));
  }
  return { xs: [...xs].sort((p, q) => p - q), ys: [...ys].sort((p, q) => p - q) };
}

/** the first lines a wire can leave a terminal by, going the way the pin points */
function escape(term, own, lines, obstacles) {
  const horiz = term.dir.x !== 0;
  const along = horiz ? term.x : term.y, sign = horiz ? term.dir.x : term.dir.y;
  const next = lines.filter(c => (sign > 0 ? c > along + EPS : c < along - EPS));
  if (sign < 0) next.reverse();
  const arm = [];
  let prev = { x: term.x, y: term.y };
  for (const c of next) {
    const p = horiz ? { x: c, y: term.y } : { x: term.x, y: c };
    if (obstacles.some(o => o.own !== own && hits(segOf(prev, p), o, o.pad ?? CLEAR))) return null;
    arm.push(p);
    prev = p;
    if (!obstacles.some(o => inside(p, o, o.pad ?? CLEAR))) return arm;
    if (!obstacles.some(o => o.own === own && inside(p, o, o.pad ?? CLEAR))) return null;
  }
  return null;
}

/** the cheapest orthogonal route between two terminals that stays off every symbol */
function search(link, obstacles, segs, terms, opts = {}) {
  const a = { x: f(link.a.x), y: f(link.a.y), dir: link.a.dir ?? { x: 0, y: 0 }, part: link.a.part };
  const b = { x: f(link.b.x), y: f(link.b.y), dir: link.b.dir ?? { x: 0, y: 0 }, part: link.b.part };
  if (!a.dir.x && !a.dir.y || !b.dir.x && !b.dir.y) return null;
  const { xs, ys } = lattice(a, b, terms, opts.pad ?? 8);
  if (xs.length * ys.length > 40000) return null;
  const armA = escape(a, a.part, a.dir.x ? xs : ys, obstacles), armB = escape(b, b.part, b.dir.x ? xs : ys, obstacles);
  if (!armA?.length || !armB?.length) return null;
  const from = armA[armA.length - 1], to = armB[armB.length - 1];
  if (from.x === to.x && from.y === to.y) return [a, ...armA, ...armB.slice(0, -1).reverse(), b];

  const nx = xs.length, ny = ys.length;
  const ix = new Map(xs.map((v, i) => [v, i])), iy = new Map(ys.map((v, i) => [v, i]));
  const si = ix.get(from.x), sj = iy.get(from.y), ti = ix.get(to.x), tj = iy.get(to.y);
  if (si == null || sj == null || ti == null || tj == null) return null;

  // only what lies near this link matters, and nothing of its own net
  const box = { x1: Math.min(a.x, b.x) - 12, y1: Math.min(a.y, b.y) - 12, x2: Math.max(a.x, b.x) + 12, y2: Math.max(a.y, b.y) + 12 };
  const near = s => s.x1 <= box.x2 && s.x2 >= box.x1 && s.y1 <= box.y2 && s.y2 >= box.y1;
  const mine = segs.filter(s => s.net !== link.net && near(s));
  const theirs = terms.filter(t => t.net !== link.net && t.x >= box.x1 && t.x <= box.x2 && t.y >= box.y1 && t.y <= box.y2);

  const size = nx * ny * 5;
  const cost = new Float64Array(size).fill(Infinity);
  const parent = new Int32Array(size).fill(-1);
  const done = new Uint8Array(size);
  const heapF = [], heapS = [];
  const push = (f, s) => {
    let i = heapF.length;
    heapF.push(f); heapS.push(s);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapF[i] = heapF[p]; heapS[i] = heapS[p];
      i = p;
    }
    heapF[i] = f; heapS[i] = s;
  };
  const pop = () => {
    const top = heapS[0], f = heapF.pop(), s = heapS.pop(), n = heapF.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && heapF[c + 1] < heapF[c]) c++;
        if (heapF[c] >= f) break;
        heapF[i] = heapF[c]; heapS[i] = heapS[c];
        i = c;
      }
      heapF[i] = f; heapS[i] = s;
    }
    return top;
  };

  const start = (si * ny + sj) * 5 + 4;
  const guess = (x, y) => (Math.abs(x - to.x) + Math.abs(y - to.y)) * 1.6;   // a greedy weight keeps the search short
  cost[start] = 0;
  push(guess(from.x, from.y), start);
  let visits = 0, goal = -1;
  while (heapF.length && visits++ < (opts.visits ?? 20000)) {
    const s = pop();
    if (done[s]) continue;
    done[s] = 1;
    const d = s % 5, node = (s - d) / 5, i = Math.floor(node / ny), j = node % ny;
    if (i === ti && j === tj) { goal = s; break; }
    const P = { x: xs[i], y: ys[j] };
    for (let k = 0; k < 4; k++) {
      const ni = i + STEP[k].x, nj = j + STEP[k].y;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const Q = { x: xs[ni], y: ys[nj] }, seg = segOf(P, Q);
      if (obstacles.some(o => hits(seg, o, o.pad ?? CLEAR))) continue;
      let step = Math.abs(Q.x - P.x) + Math.abs(Q.y - P.y);
      for (const o of mine) {
        if (overlap(seg, o) > 0.01) step += 800;
        else if (crossing(seg, o)) step += 40;
      }
      for (const t of theirs) if (onSegment(seg, t)) step += 500;
      if (d !== 4 && d !== k) {
        step += BEND;
        if (mine.some(o => onSegment(o, P))) step += 600;   // a corner on someone else's line reads as a joint
      }
      const next = (ni * ny + nj) * 5 + k;
      if (cost[s] + step < cost[next]) {
        cost[next] = cost[s] + step;
        parent[next] = s;
        push(cost[next] + guess(Q.x, Q.y), next);
      }
    }
  }
  if (goal < 0) return null;

  const middle = [];
  for (let s = goal; s >= 0; s = parent[s]) {
    const d = s % 5, node = (s - d) / 5;
    middle.push({ x: xs[Math.floor(node / ny)], y: ys[node % ny] });
    if (s === start) break;
  }
  middle.reverse();
  const pts = [a, ...armA, ...middle, ...armB.slice(0, -1).reverse(), b];
  // drop repeated and collinear points so the drawing and the junction dots stay simple
  const out = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < EPS && Math.abs(last.y - p.y) < EPS) continue;
    const mid = out[out.length - 2], prev = out[out.length - 1];
    if (mid && prev && (Math.abs(mid.x - prev.x) < EPS) === (Math.abs(prev.x - p.x) < EPS)
      && (Math.abs(mid.y - prev.y) < EPS) === (Math.abs(prev.y - p.y) < EPS)) { out[out.length - 1] = p; continue; }
    out.push(p);
  }
  return out.length >= 2 ? out : null;
}

function routeLinks(links, symbols, grounds = []) {
  const boxes = symbols.map(s => ({ ...s.box, id: s.id }));
  const terms = symbols.flatMap(s => s.terms);
  const obstacles = obstaclesOf(symbols, grounds);
  const segs = [];
  // short links first: they get the direct route and the long ones go around
  const order = [...links].sort((p, q) => (Math.abs(p.a.x - p.b.x) + Math.abs(p.a.y - p.b.y)) - (Math.abs(q.a.x - q.b.x) + Math.abs(q.a.y - q.b.y)));
  for (const l of order) {
    // a route that keeps out of the symbol bodies always wins; among those, the tidiest one
    const rate = pts => ({ bodies: bodyCount(pts, boxes, l.a.part, l.b.part), s: score(pts, boxes, segs, terms, l.net, l.a.part, l.b.part) });
    const better = (r, cur) => r.bodies < cur.bodies || (r.bodies === cur.bodies && r.s < cur.s);
    let best = null, bestRate = { bodies: Infinity, s: Infinity };
    for (const pts of candidates(l.a, l.b)) {
      const r = rate(pts);
      if (better(r, bestRate)) { best = pts; bestRate = r; }
    }
    // the simple shapes are tried first; only a link that would run through a symbol needs the search
    if (bestRate.bodies > 0 || bestRate.s >= 1000) {
      for (const opts of [{}, { pad: 14, visits: 30000 }]) {
        const found = search(l, obstacles, segs, terms, opts);
        if (!found) continue;
        const r = rate(found);
        if (better(r, bestRate)) { best = found; bestRate = r; }
        if (bestRate.bodies === 0 && bestRate.s < 1000) break;
      }
    }
    l.points = best ?? [l.a, l.b];
    for (let i = 0; i < l.points.length - 1; i++) {
      const s = segOf(l.points[i], l.points[i + 1]);
      if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > EPS) segs.push({ ...s, net: l.net });
    }
  }

  // a dot wherever three or more lines meet, which is what tells a joint from a crossing
  const all = segs;
  const points = new Map();
  const note = p => { const k = `${f(p.x)},${f(p.y)}`; if (!points.has(k)) points.set(k, { x: p.x, y: p.y, n: 0 }); };
  for (const l of links) for (const p of l.points) note(p);
  const dots = [];
  for (const p of points.values()) {
    let n = 0;
    for (const s of all) if (onSegment(s, p)) n++;
    if (n >= 3) dots.push({ x: p.x, y: p.y });
  }
  return dots;
}

// ---------------------------------------------------------------- labels
const segBox = (a, b) => ({ x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) });
const overlaps = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

function groundBox(g) {
  return segBox(g, { x: g.x + g.dir.x * 1.8, y: g.y + g.dir.y * 1.8 });
}

/** put each designator and value where no wire, ground symbol or neighbour runs through it */
function placeLabels(symbols, links, grounds) {
  const solid = symbols.map(s => s.box);
  for (const l of links) for (let i = 1; i < l.points.length; i++) solid.push(segBox(l.points[i - 1], l.points[i]));
  for (const g of grounds) solid.push(groundBox(g));
  const taken = [];
  const free = c => !solid.some(o => overlaps(c.rect, o)) && !taken.some(o => overlaps(c.rect, o));
  const pick = (s, str, size, prefer) => {
    const w = 0.6 * size * str.length, h = size * 1.2;
    const cx = (s.box.x1 + s.box.x2) / 2, cy = (s.box.y1 + s.box.y2) / 2;
    const at = (x, y, anchor) => {
      const x1 = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
      return { x, y, anchor, rect: { x1, y1: y - h / 2, x2: x1 + w, y2: y + h / 2 } };
    };
    const first = prefer === 'above'
      ? [at(cx, s.box.y1 - 0.85, 'middle'), at(s.box.x2 + 0.6, cy, 'start'), at(s.box.x1 - 0.6, cy, 'end'), at(cx, s.box.y2 + 0.9, 'middle')]
      : [at(cx, s.box.y2 + 0.9, 'middle'), at(s.box.x2 + 0.6, cy, 'start'), at(s.box.x1 - 0.6, cy, 'end'), at(cx, s.box.y1 - 0.85, 'middle')];
    let spot = first.find(free);
    // everything nearby is taken: walk away from the symbol until there is room
    for (let k = 1; !spot && k <= 8; k++) {
      spot = [at(cx, s.box.y2 + 0.9 + k * 1.3, 'middle'), at(cx, s.box.y1 - 0.85 - k * 1.3, 'middle'),
        at(s.box.x2 + 0.6 + k * 1.2, cy, 'start'), at(s.box.x1 - 0.6 - k * 1.2, cy, 'end')].find(free);
    }
    spot ??= first[0];
    taken.push(spot.rect);
    return spot;
  };
  for (const s of symbols) {
    s.designatorAt = s.designator ? pick(s, s.designator, 1, 'above') : null;
    s.valueAt = s.value && !s.def.hideValue ? pick(s, s.value, 0.95, 'below') : null;
  }
}

// ---------------------------------------------------------------- layout
export function buildLayout(state, opts = {}) {
  const parts = state.parts ?? [];
  const boards = parts.filter(p => p.type === 'breadboard');
  const symbols = placeSymbols(parts);
  const { links, grounds } = netsOf(state, symbols, boards, opts.mounts);
  const dots = routeLinks(links, symbols, grounds);
  placeLabels(symbols, links, grounds);

  const netOfPin = new Map();
  for (const s of symbols) for (const [pin, p] of Object.entries(s.pins)) {
    const t = s.terms[terminalsOf(s.type)[pin]];
    if (t) netOfPin.set(`${s.id}:${pin}`, t.net);
  }

  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const add = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
  for (const s of symbols) { add(s.box.x1 - 1.5, s.box.y1 - 1.7); add(s.box.x2 + 1.5, s.box.y2 + 1.9); }
  for (const l of links) for (const p of l.points) add(p.x, p.y);
  for (const g of grounds) { add(g.x - 1.2, g.y - 1.2); add(g.x + 1.2, g.y + 1.2); add(g.x + g.dir.x * 2.2, g.y + g.dir.y * 2.2); }
  for (const s of symbols) for (const l of [s.designatorAt, s.valueAt]) if (l) { add(l.rect.x1, l.rect.y1); add(l.rect.x2, l.rect.y2); }
  const bounds = Number.isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;

  return {
    symbols, links, dots, grounds, bounds, netOfPin,
    /** are these two symbol pins already joined by the circuit? */
    joined(a, b) {
      const na = netOfPin.get(`${a.part}:${a.pin}`), nb = netOfPin.get(`${b.part}:${b.pin}`);
      return na != null && na === nb;
    },
  };
}

// ---------------------------------------------------------------- drawing
const LINE = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const pen = (color, width = LINE_PX) => `stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"`;

function groundMarkup(g, th) {
  const d = g.dir, n = { x: -d.y, y: d.x };
  const at = k => ({ x: g.x + d.x * k, y: g.y + d.y * k });
  let out = `<line x1="${f(g.x)}" y1="${f(g.y)}" x2="${f(at(1).x)}" y2="${f(at(1).y)}" ${LINE} ${pen(th.ink)}/>`;
  for (const [k, half] of [[1, 0.8], [1.4, 0.55], [1.8, 0.25]]) {
    const c = at(k), a = { x: c.x + n.x * half, y: c.y + n.y * half }, b = { x: c.x - n.x * half, y: c.y - n.y * half };
    out += `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" ${LINE} ${pen(th.ink)}/>`;
  }
  return out;
}

function symbolMarkup(s, th, selected, live) {
  const c = { th, part: s.part, live: live?.[s.id] };
  let out = `<g data-kind="part" data-id="${s.id}">`;
  out += `<g transform="translate(${f(s.x)},${f(s.y)}) rotate(${s.r * 90})">${s.def.body(c)}</g>`;
  for (const l of s.def.labels?.(c) ?? []) {
    const p = rotate({ x: l.x, y: l.y }, s.r);
    out += text(s.x + p.x, s.y + p.y, l.text, l.size, th.ink);
  }
  if (s.designatorAt) out += text(s.designatorAt.x, s.designatorAt.y, s.designator, 1, th.ink, s.designatorAt.anchor);
  if (s.valueAt) out += text(s.valueAt.x, s.valueAt.y, s.value, 0.95, th.dim, s.valueAt.anchor);
  for (const [pin, p] of Object.entries(s.pins)) {
    out += `<circle data-kind="pin" data-part="${s.id}" data-pin="${pin}" cx="${f(p.x)}" cy="${f(p.y)}" r="0.45" fill="transparent"/>`;
  }
  if (selected) {
    out += `<rect x="${f(s.box.x1 - 0.5)}" y="${f(s.box.y1 - 0.5)}" width="${f(s.box.x2 - s.box.x1 + 1)}" height="${f(s.box.y2 - s.box.y1 + 1)}" rx="0.4" fill="none" ${pen(th.accent, 1.4)} stroke-dasharray="0.7 0.5"/>`;
  }
  return out + '</g>';
}

export function layoutMarkup(layout, opts = {}) {
  const th = opts.theme ?? LIGHT;
  const sel = opts.selected;
  let out = '';
  for (const g of layout.grounds) out += groundMarkup(g, th);
  for (const l of layout.links) {
    const pts = l.points.map(p => `${f(p.x)},${f(p.y)}`).join(' ');
    const selected = sel?.kind === 'wire' && sel.id === l.wireId;
    out += `<g${l.wireId != null ? ` data-kind="wire" data-id="${l.wireId}"` : ''}>`
      + (l.wireId != null ? `<polyline points="${pts}" ${LINE} stroke="transparent" stroke-width="1.1"/>` : '')
      + `<polyline points="${pts}" ${LINE} ${pen(selected ? th.accent : th.ink, selected ? 2.6 : LINE_PX)}/>`
      + (l.wireId == null ? '<title>Joined by the breadboard</title>' : '')
      + '</g>';
  }
  for (const d of layout.dots) {
    // a zero-length line with a round cap draws a dot that keeps its size at any zoom
    out += `<line x1="${f(d.x)}" y1="${f(d.y)}" x2="${f(d.x)}" y2="${f(d.y)}" ${pen(th.ink, 5)} stroke-linecap="round"/>`;
  }
  for (const s of layout.symbols) out += symbolMarkup(s, th, sel?.kind === 'part' && sel.id === s.id, opts.live);
  return out;
}

/** a small standalone picture of a circuit, stored with it in the library and the gallery */
export function thumbSvg(state, { w = 320, h = 200 } = {}) {
  const layout = buildLayout(state);
  const b = layout.bounds;
  if (!b) return '';
  const pad = Math.max(1.5, Math.max(b.w, b.h) * 0.06);
  const vb = `${f(b.x - pad)} ${f(b.y - pad)} ${f(b.w + pad * 2)} ${f(b.h + pad * 2)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" font-family="system-ui, 'Segoe UI', sans-serif">`
    + `<rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${f(b.w + pad * 2)}" height="${f(b.h + pad * 2)}" fill="${LIGHT.paper}"/>`
    + layoutMarkup(layout) + '</svg>';
}
