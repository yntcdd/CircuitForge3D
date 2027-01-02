// Tidy wires: lays every wire again in straight runs with square corners.
//
// Each wire gets its own lane on a half-hole grid, goes around parts instead of over them, and
// crosses other wires as little as possible. Where two must cross, one runs a layer higher.
// An end in a breadboard hole may move to another free hole of the same strip or rail, which is
// the same connection. A wire to something beside the breadboard, like an Arduino, goes around it, lies
// on the table in between and only humps over the wires it crosses. Knows nothing about three.js: boxes and points in, points out.

const CELL = 0.5;                                    // two lanes per hole
const BEND = 3, CROSS = 7, SHARE = 60, BESIDE = 0.35, OVER_PART = 9, OVER_OWN = 2, OVER_BOARD = 14, OVER_FLAT = 45, UNDER_PART = 1, ON_END = 60;
const LAYER = 0.42, TABLE = 0.3, BOARD = 0.4;        // wire centre above whatever is below it
const THICK = 0.26;                                  // half a wire, and a little air
const FALL = 0.65;                                   // how much a loose wire can climb or drop per cell
const MARGIN = 7;                                    // how far around everything a wire may go

class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) {
    const K = this.k, V = this.v;
    let i = K.length;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, top = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && K[c + 1] < K[c]) c++;
        if (K[c] >= k) break;
        K[i] = K[c]; V[i] = V[c]; i = c;
      }
      K[i] = k; V[i] = v;
    }
    return top;
  }
}

/**
 * @param boards  [{ x1, x2, z1, z2 }]  breadboard outlines
 * @param topY    height of a breadboard's top
 * @param parts   [{ id, x1, x2, z1, z2, top }]  everything else, as boxes
 *                on a breadboard also under: [[x1, x2, z1, z2, y]]  its pieces, y being the lowest point of each. A module that
 *                stands on its pins leaves room below, and a wire runs flat through there instead of climbing over it
 * @param legs    [key]  holes that have a part's leg in them
 * @param wires   [{ id, a, b }]  an end is { spots: [{ x, y, z, key?, part? }], now }: the places it may go, and
 *                the index of the one it is in. key names a hole, part is the part whose pin it is
 * @returns Map id -> { a, b, joints }  a and b are the spots chosen, joints the points in between
 */
export function tidyWires({ boards, topY, parts, legs, wires }, budget = 1500) {
  const out = new Map();
  if (!wires.length) return out;
  const clock = () => performance.now(), began = clock();

  // ---- the grid
  let x1 = Infinity, x2 = -Infinity, z1 = Infinity, z2 = -Infinity;
  const reach = (a, b, c, d) => { x1 = Math.min(x1, a); x2 = Math.max(x2, b); z1 = Math.min(z1, c); z2 = Math.max(z2, d); };
  for (const b of [...boards, ...parts]) reach(b.x1, b.x2, b.z1, b.z2);
  for (const w of wires) for (const e of [w.a, w.b]) for (const s of e.spots) reach(s.x, s.x, s.z, s.z);
  const ox = Math.floor(x1 - MARGIN), oz = Math.floor(z1 - MARGIN);
  const nx = Math.ceil((x2 + MARGIN - ox) / CELL) + 1, nz = Math.ceil((z2 + MARGIN - oz) / CELL) + 1, size = nx * nz;
  const ix = x => Math.max(0, Math.min(nx - 1, Math.round((x - ox) / CELL))), iz = z => Math.max(0, Math.min(nz - 1, Math.round((z - oz) / CELL)));
  const cellOf = p => iz(p.z) * nx + ix(p.x);
  const X = c => ox + (c % nx) * CELL, Z = c => oz + Math.floor(c / nx) * CELL;
  const fill = (b, grow, fn) => {
    const c1 = Math.max(0, Math.ceil((b.x1 - grow - ox) / CELL - 1e-6)), c2 = Math.min(nx - 1, Math.floor((b.x2 + grow - ox) / CELL + 1e-6));
    const r1 = Math.max(0, Math.ceil((b.z1 - grow - oz) / CELL - 1e-6)), r2 = Math.min(nz - 1, Math.floor((b.z2 + grow - oz) / CELL + 1e-6));
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) fn(r * nx + c);
  };
  const ground = new Float32Array(size).fill(TABLE);
  for (const b of boards) fill(b, 0.5, c => { ground[c] = topY + BOARD; });
  const beside = p => !p.onBoard, besideIds = new Set(parts.filter(beside).map(p => p.id));
  const partAt = new Int32Array(size).fill(-1), roof = new Float32Array(size);
  parts.forEach((p, i) => fill(p, p.top > topY + 0.2 && p.onBoard ? 0.1 : 0.4, c => { if (partAt[c] < 0 || p.top > roof[c]) { partAt[c] = i; roof[c] = p.top; } }));

  // how low the parts hang over each cell, and where a flat wire fits below
  const below = new Float32Array(size).fill(Infinity), fits = new Uint8Array(size);
  for (const p of parts) if (p.onBoard && p.under) for (const [a, b, c, d, y] of p.under) fill({ x1: a, x2: b, z1: c, z2: d }, THICK, k => { if (y < below[k]) below[k] = y; });
  for (let c = 0; c < size; c++) if (partAt[c] >= 0 && parts[partAt[c]].under && below[c] > ground[c] + THICK) fits[c] = 1;

  // where a wire climbs onto a board or a part: two of them must not cross right there
  const step = new Uint8Array(size), high = c => (partAt[c] < 0 || fits[c] ? ground[c] : Math.max(ground[c], roof[c]));
  for (let c = nx; c < size - nx; c++) for (const n of [c - 1, c - nx]) if (Math.abs(high(c) - high(n)) > 0.05) for (const k of [c, n]) for (const m of [k, k - 1, k + 1, k - nx, k + nx]) if (m >= 0 && m < size) step[m] = 1;

  // ---- who runs where: along x, along z, and wire ends going down into a hole
  const alongX = new Uint8Array(size), alongZ = new Uint8Array(size), ends = new Uint8Array(size);
  const taken = new Map();
  for (const k of legs) taken.set(k, 1);
  const mark = (route, by) => {
    const { cells } = route;
    for (let i = 0; i < cells.length; i++) {
      const step = i ? cells[i] - cells[i - 1] : null, next = i < cells.length - 1 ? cells[i + 1] - cells[i] : null;
      if (Math.abs(step) === 1 || Math.abs(next) === 1) alongX[cells[i]] += by;
      if (Math.abs(step) === nx || Math.abs(next) === nx) alongZ[cells[i]] += by;
    }
    for (const [s, c] of [[route.from, cells[0]], [route.to, cells[cells.length - 1]]]) {
      ends[c] += by;
      if (s.key) taken.set(s.key, (taken.get(s.key) ?? 0) + by);
    }
  };

  // ---- one wire: the cheapest way from any allowed start to any allowed end
  const cost = new Float32Array(size * 2), came = new Int32Array(size * 2), seen = new Uint32Array(size * 2), goalAt = new Uint32Array(size), goalOf = new Int32Array(size);
  let run = 0;
  const open = e => {
    const free = e.spots.map((s, i) => i).filter(i => !e.spots[i].key || !taken.get(e.spots[i].key));
    const clear = free.filter(i => !e.spots[i].key || partAt[cellOf(e.spots[i])] < 0);
    return clear.length ? clear : free.length ? free : [e.now];
  };
  function route(w, room) {
    run++;
    const from = open(w.a), to = open(w.b);
    const own = new Set([...w.a.spots, ...w.b.spots].map(s => s.part).filter(p => p != null));
    const oneHeight = [...own].some(id => besideIds.has(id));      // a loose wire goes around the parts on the board
    let gx1 = Infinity, gx2 = -Infinity, gz1 = Infinity, gz2 = -Infinity, bx1 = Infinity, bx2 = -Infinity, bz1 = Infinity, bz2 = -Infinity;
    for (const i of to) {
      const c = cellOf(w.b.spots[i]), cx = c % nx, cz = Math.floor(c / nx);
      goalAt[c] = run; goalOf[c] = i;
      gx1 = Math.min(gx1, cx); gx2 = Math.max(gx2, cx); gz1 = Math.min(gz1, cz); gz2 = Math.max(gz2, cz);
    }
    const heap = new Heap();
    const guess = c => { const cx = c % nx, cz = Math.floor(c / nx); return Math.max(0, gx1 - cx, cx - gx2) + Math.max(0, gz1 - cz, cz - gz2); };
    const startOf = new Map();
    for (const i of from) {
      const c = cellOf(w.a.spots[i]), cx = c % nx, cz = Math.floor(c / nx);
      startOf.set(c, i);
      bx1 = Math.min(bx1, cx); bx2 = Math.max(bx2, cx); bz1 = Math.min(bz1, cz); bz2 = Math.max(bz2, cz);
      const g = alongX[c] || alongZ[c] || ends[c] ? ON_END : 0;
      for (const d of [0, 1]) { const n = c * 2 + d; seen[n] = run; cost[n] = g; came[n] = -1; heap.push(g + guess(c), n); }
    }
    // the search stays near the wire itself, which keeps big circuits quick
    const lx = Math.max(0, Math.min(bx1, gx1) - room), hx = Math.min(nx - 1, Math.max(bx2, gx2) + room);
    const lz = Math.max(0, Math.min(bz1, gz1) - room), hz = Math.min(nz - 1, Math.max(bz2, gz2) + room);
    const done = new Uint8Array(size * 2);
    let last = -1;
    while (heap.k.length) {
      const n = heap.pop();
      if (done[n]) continue;
      done[n] = 1;
      const c = n >> 1, dir = n & 1, cx = c % nx, cz = Math.floor(c / nx);
      if (goalAt[c] === run && !(came[n] === -1 && startOf.has(c) && from.length + to.length > 2)) { last = n; break; }
      for (let k = 0; k < 4; k++) {
        const mx = k === 0 ? 1 : k === 1 ? -1 : 0, mz = k === 2 ? 1 : k === 3 ? -1 : 0;
        const tx = cx + mx, tz = cz + mz;
        if (tx < lx || tx > hx || tz < lz || tz > hz) continue;
        const t = tz * nx + tx, way = mz ? 1 : 0, m = t * 2 + way;
        if (done[m]) continue;
        const same = way ? alongZ : alongX, other = way ? alongX : alongZ, side = way ? 1 : nx, goal = goalAt[t] === run;
        let g = cost[n] + 1 + (way !== dir ? BEND : 0);
        if (way !== dir && other[c] === 0 && same[c]) g += SHARE;       // turning into a lane somebody has
        if (same[t]) g += SHARE;
        else if (other[t]) g += goal || step[t] ? ON_END : CROSS;
        if (ends[t]) g += ON_END;
        if ((t - side >= 0 && same[t - side]) || (t + side < size && same[t + side])) g += BESIDE;
        if (fits[t]) g += oneHeight ? OVER_PART : UNDER_PART;
        else if (partAt[t] >= 0) g += beside(parts[partAt[t]]) ? OVER_BOARD : own.has(parts[partAt[t]].id) ? OVER_OWN : oneHeight ? OVER_FLAT : OVER_PART;
        if (seen[m] !== run || g < cost[m] - 1e-6) { seen[m] = run; cost[m] = g; came[m] = n; heap.push(g + guess(t), m); }
      }
    }
    if (last < 0) return null;
    const cells = [], total = cost[last];
    for (let n = last; n !== -1; n = came[n]) cells.push(n >> 1);
    cells.reverse();
    const a = startOf.get(cells[0]), b = goalOf[cells[cells.length - 1]];
    return { cells, a, b, from: w.a.spots[a], to: w.b.spots[b], own, total };
  }

  // short wires first: they have the least choice. The order depends on the strips, not on the holes used
  // now, so tidying a tidy circuit changes nothing
  const mid = e => e.spots.reduce((m, s) => [m[0] + s.x / e.spots.length, m[1] + s.z / e.spots.length], [0, 0]);
  const gap = w => { const near = (k, a, b) => { const lo = e => Math.min(...e.spots.map(s => s[k])), hi = e => Math.max(...e.spots.map(s => s[k])); return Math.max(0, lo(a) - hi(b), lo(b) - hi(a)); }; return near('x', w.a, w.b) + near('z', w.a, w.b); };
  const order = wires.map(w => ({ w, gap: gap(w), at: mid(w.a)[0] })).sort((p, q) => p.gap - q.gap || p.at - q.at || p.w.id - q.w.id).map(o => o.w);
  const routes = new Map();
  for (const w of order) {
    if (clock() - began > budget * 4) break;                                  // a giant circuit: the rest stay as they are
    const r = route(w, 24) ?? route(w, Math.max(nx, nz));
    if (r) { routes.set(w.id, r); mark(r, 1); }
  }
  // then everybody gets another go with all the others in place, for as long as it helps
  for (let pass = 0; pass < 4; pass++) {
    let better = false;
    for (const w of order) {
      const old = routes.get(w.id);
      if (!old || clock() - began > budget) continue;
      mark(old, -1);
      const r = route(w, 40);
      const changed = r && (r.a !== old.a || r.b !== old.b || r.cells.length !== old.cells.length || r.cells.some((c, i) => c !== old.cells[i]));
      if (changed) { routes.set(w.id, r); better = true; }
      mark(changed ? r : old, 1);
    }
    if (!better) break;
  }

  // ---- layers: wires that touch the same spot run at different heights
  const users = new Map();
  for (const [id, r] of routes) for (const c of r.cells) { if (!users.has(c)) users.set(c, new Set()); users.get(c).add(id); }
  /** how high a wire has to run over each of its cells, before layers */
  const heights = (r, over) => {
    const { cells } = r;
    const h = cells.map((c, i) => {
      const p = partAt[c];
      if (p < 0 || (fits[c] && !over)) return ground[c];
      const pin = [[r.from, i], [r.to, cells.length - 1 - i]].find(([s, d]) => s.part === parts[p].id && d <= 6);
      return Math.max(ground[c], pin ? pin[0].y + 0.7 : roof[c] + BOARD);      // close to its own pin it only clears the pin
    });
    // no dipping into a narrow gap just to climb out again
    for (let i = 1; i < h.length - 1; i++) {
      if (h[i] >= h[i - 1] - 0.05) continue;
      let j = i;
      while (j < h.length && h[j] < h[i - 1] - 0.05) j++;
      if (j < h.length && j - i <= 8) for (let k = i; k < j; k++) h[k] = Math.min(h[i - 1], h[j]);
    }
    return h;
  };
  const loose = r => besideIds.has(r.from.part) || besideIds.has(r.to.part);
  /** a loose wire comes down from a step at a slant, never straight down like a wall */
  const drape = h => {
    for (let i = 1; i < h.length; i++) h[i] = Math.max(h[i], h[i - 1] - FALL);
    for (let i = h.length - 2; i >= 0; i--) h[i] = Math.max(h[i], h[i + 1] - FALL);
    return h;
  };
  const layer = new Map(), level = new Map();                                 // level: id -> Map cell -> height
  const under = r => r.cells.some(c => fits[c]), hits = (r, h) => r.cells.some((c, i) => fits[c] && h[i] + THICK > below[c]);
  const lay = (r, w, over) => {
    const h = heights(r, over);
    if (loose(r)) {                                                            // lies on whatever is below, and humps over the wires it meets
      drape(h);
      for (let again = true, k = 0; again && k < 40; k++) {
        again = false;
        r.cells.forEach((c, i) => { for (const id of users.get(c)) { const y = level.get(id)?.get(c); if (y != null && Math.abs(y - h[i]) < LAYER - 0.02) { h[i] = y + LAYER; again = true; } } });
        drape(h);
      }
      return { l: 0, h };
    }
    const near = l => r.cells.some((c, i) => [...users.get(c)].some(id => level.has(id) && Math.abs(level.get(id).get(c) - h[i] - l * LAYER) < LAYER - 0.02));
    let l = 0;
    while (near(l)) l++;
    return { l, h: h.map(y => y + l * LAYER) };
  };
  // the longest stay low, but those that run below a part come first: they have no room to go higher
  for (const w of [...order].reverse().sort((p, q) => (routes.has(q.id) && under(routes.get(q.id))) - (routes.has(p.id) && under(routes.get(p.id))))) {
    const r = routes.get(w.id);
    if (!r) continue;
    let way = lay(r, w, false);
    if (under(r) && hits(r, way.h)) way = lay(r, w, true);                     // no room left below: over it after all
    layer.set(w.id, way.l);
    r.h = way.h;
    level.set(w.id, new Map(r.cells.map((c, i) => [c, r.h[i]])));
  }

  // ---- the lanes as points in the room
  const inLine = (a, b, p) => {
    const u = [b.x - a.x, b.y - a.y, b.z - a.z], v = [p.x - b.x, p.y - b.y, p.z - b.z];
    return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) < 1e-3 * Math.hypot(...u) * Math.hypot(...v) + 1e-9;
  };
  for (const [id, r] of routes) {
    const { cells, h } = r, slack = loose(r);
    const pts = cells.map((c, i) => ({ x: X(c), z: Z(c), y: h[i] }));
    // a pin that is not on the grid pulls the first straight run into line with it
    const line = (list, s) => {
      const dx = s.x - list[0].x, dz = s.z - list[0].z;
      const flat = list.length < 2 || list[1].z === list[0].z;
      const lock = flat ? 'z' : 'x', was = list[0][lock];
      for (const p of list) { if (p[lock] !== was) break; p[lock] += flat ? dz : dx; }
      list[0].x = s.x; list[0].z = s.z;
    };
    if (!r.to.key) line(pts.reverse(), r.to), pts.reverse();
    if (!r.from.key) line(pts, r.from);
    const path = [];
    pts.forEach((p, i) => {
      const q = pts[i - 1];
      if (!slack && q && Math.abs(p.y - q.y) > 0.05) path.push(p.y > q.y ? { ...q, y: p.y } : { ...p, y: q.y });      // climb before the step, come down after it
      path.push(p);
    });
    const joints = [];
    for (const p of path) {
      const n = joints.length, a = joints[n - 2], b = joints[n - 1];
      if (b && Math.abs(b.x - p.x) + Math.abs(b.y - p.y) + Math.abs(b.z - p.z) < 1e-3) continue;
      const straight = a && slack ? inLine(a, b, p) : a && ['x', 'y', 'z'].filter(k => Math.abs(a[k] - b[k]) > 1e-3 || Math.abs(b[k] - p[k]) > 1e-3).length < 2;
      if (straight) joints[n - 1] = p; else joints.push(p);
    }
    // the holes of a rail stand half a step beside the columns: from a column to a rail a wire runs straight, slightly at an angle, without two tiny corners
    const wide = k => Math.max(...joints.map(j => j[k])) - Math.min(...joints.map(j => j[k]));
    if (!slack && r.from.key && r.to.key && joints.length > 2 && wide('y') < 0.01 && Math.min(wide('x'), wide('z')) < CELL + 0.01) joints.splice(1, joints.length - 2);
    const plain = !under(r) && r.from.key && r.to.key && joints.length === 2 && Math.abs(joints[0].y - topY - BOARD) < 0.01 && Math.abs(joints[1].y - topY - BOARD) < 0.01;
    out.set(id, { a: r.from, b: r.to, joints: plain ? [] : joints.slice(0, 48), layer: layer.get(id), cells: cells.length });
  }
  return out;
}
