// The "Animate with robot" screen: a small cartoon robot (robot-figure.js) takes every part of the circuit in its hands from a low set of steps
// behind the table, runs over, puts it in its place, and draws each wire with a wire pen. It works for any circuit: the whole performance is
// planned first (the plan), and then shown for any moment (pose).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFigure, box, rod, S, R, TALL as HEIGHT } from './robot-figure.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { clamp, lerp } = THREE.MathUtils;
const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10));
const LONGEST = 30;                 // seconds, however large the circuit is
const PACE = 1.35;                  // how much quicker than the plan a small circuit is built

/** a number that changes over time, told as a list of moves */
class Track {
  constructor(v) { this.first = this.end = v; this.moves = []; }
  go(t0, t1, v) { this.moves.push({ t0, t1, a: this.end, b: v }); this.end = v; }
  path(t0, t1, list) { this.moves.push({ t0, t1, list }); this.end = list.at(-1); }
  at(t) {
    let out = this.first;
    for (const m of this.moves) {
      if (t < m.t0) break;
      const u = t >= m.t1 ? 1 : (t - m.t0) / (m.t1 - m.t0);
      if (m.list) { const k = u * (m.list.length - 1), i = Math.min(Math.floor(k), m.list.length - 2); out = lerp(m.list[i], m.list[i + 1], k - i); }
      else out = lerp(m.a, m.b, ease(u));
    }
    return out;
  }
}

// leadOf(wire): { p, end } when the wire is a lead that hangs on part p (a 9 V battery) from the start, by its end 0 or 1: the robot only plugs in the other end
export function createRobot({ scene, sun, parts, wires, isBoard, powerWire = () => false, leadOf = () => null, nameOf, pace = PACE, longest = LONGEST, flick = null, kind = 'robot' }) {      // kind: 'robot' or 'drone';  flick: { from, to } the lever of a switch, which it pushes over when everything is in place; then it does a backflip onto the steps
  const root = new THREE.Group(), trash = [];
  root.name = 'robot';
  const keep = o => { trash.push(o); return o; };
  const paint = (color, roughness = 0.5, metalness = 0, more = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more }));
  const M = {
    steel: paint('#b9bec2', 0.3, 0.9), white: paint('#f4f3ee', 0.42), rack: paint('#26313d', 0.6), shelf: paint('#dfe3e4', 0.7), foam: paint('#33383d', 0.95),
  };
  /** one mesh per material, so the robot stays cheap to draw */
  function add(parent, mat, ...shapes) {
    const m = new THREE.Mesh(keep(shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]), mat);
    if (shapes.length > 1) shapes.forEach(s => s.dispose());
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  function sign(text, w, h, { ink = '#17191b', paper = '#f7f7f4', align = 'center' } = {}) {
    const c = document.createElement('canvas'), k = 256 / h / 2;
    c.width = Math.min(1024, Math.round(w * k)); c.height = Math.round(c.width * h / w);
    const g = c.getContext('2d'), map = keep(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const write = s => {
      let size = c.height * 0.62;
      const font = () => { g.font = `600 ${size}px "Hanken Grotesk", system-ui, sans-serif`; };
      g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height);
      font();
      const wide = g.measureText(s).width, room = c.width - c.height * 0.5;
      if (wide > room) { size *= room / wide; font(); }
      g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = align;
      g.fillText(s, align === 'center' ? c.width / 2 : c.height * 0.25, c.height * 0.53);
      map.needsUpdate = true;
    };
    write(text);
    return { mesh: new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ map, toneMapped: false }))), write };
  }

  // ================================================================ what there is to build, and where it all stands
  const bounds = new THREE.Box3(), ray = new THREE.Raycaster();
  const items = [...parts.values()].map(p => {
    p.model.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(p.model), size = b.getSize(V()), mid = b.getCenter(V());
    bounds.union(b);
    const turned = size.z > size.x, long = Math.max(size.x, size.z), deep = Math.min(size.x, size.z);
    const it = { p, type: p.type, b, long, deep, tall: size.y, mid, place: turned ? Math.PI / 2 : 0, home: p.model.matrixWorld.clone(), pos: p.model.position.clone(), quat: p.model.quaternion.clone(), board: isBoard(p.type) };
    it.big = long > 16 || deep > 9;
    it.edge = long > 14 || deep > 7.5;                 // too large to take in the middle: held by its edge
    return it;
  }).sort((a, b) => b.board - a.board || Math.round(a.b.min.y) - Math.round(b.b.min.y) || a.mid.x - b.mid.x);
  const lines = [...wires.values()].map(w => { const b = new THREE.Box3().setFromObject(w.mesh); bounds.union(b); return { w, b }; });
  // a battery comes with its two leads on: one for each post, every other wire is drawn
  const leads = [];
  for (const l of lines) {
    const on = leadOf(l.w), it = on && items.find(i => i.p === on.p); if (!it) continue;
    const n = 48, at = Array.from({ length: n + 1 }, (_, i) => l.w.curve.getPointAt(on.end ? 1 - i / n : i / n).clone());
    if (leads.some(o => o.it === it && o.path[0].distanceTo(at[0]) < 0.3) || at[0].distanceTo(at[n]) < 0.5) continue;
    l.lead = true; it.leads = true; leads.push({ w: l.w, it, path: at, out: at[2].clone().sub(at[0]).normalize(), end: on.end });
  }
  const pulled = lines.filter(l => !l.lead);

  // ---- low steps behind the table: the parts wait at the front of each step, the robot walks behind them and faces the table
  const CX = (bounds.min.x + bounds.max.x) / 2, FRONT = bounds.min.z - 5, STEP = 2.2, AISLE = 7.5;
  const colors = [...new Set(pulled.map(l => l.w.color))];
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const groups = (list, each) => { const m = new Map(); for (const it of list) { if (!m.has(it.type)) m.set(it.type, []); m.get(it.type).push(it); } return [...m.values()].flatMap(g => (each ? [{ slots: g.map(i => [i]) }] : [{ slots: [g] }])); };
  const slotW = s => Math.max(...s.map(i => i.long + (i.leads ? 9 : 0))) + 2.2, groupW = g => Math.max(8, sum(g.slots, slotW)) + 2;
  const PEN = 3.4, pensW = colors.length ? colors.length * PEN + 3 : 0;
  const bigs = items.filter(i => i.big), smalls = items.filter(i => !i.big);
  let row0 = groups(bigs, true);
  if (sum(row0, groupW) + pensW > 150) row0 = groups(bigs, false);
  const width = Math.max(60, Math.min(110, bounds.max.x - bounds.min.x), sum(row0, groupW) + pensW + 6);
  const fill = each => { const rows = [[]]; let used = 0; for (const g of groups(smalls, each)) { const w = groupW(g); if (used + w > width - 4 && rows.at(-1).length) { rows.push([]); used = 0; } rows.at(-1).push(g); used += w; } return rows; };
  let small = fill(true);
  if (small.length > 2 || small.some(r => sum(r, groupW) > width)) small = fill(false);       // many parts: one place for each kind, filled up again as the robot takes them
  const rack = node(root), tiers = [];
  [row0, ...small].forEach((row, n) => { const l = tiers.at(-1); tiers.push({ row, z: l ? l.z - l.d - AISLE : FRONT, d: Math.max(7, ...row.flatMap(g => g.slots.flat().map(i => i.deep + (i.leads ? 7 : 2.5)))), y: STEP * (n + 1) }); });
  const X0 = CX - width / 2, frame = [], shelf = [], foam = [];
  tiers.forEach((tier, n) => {
    const extra = n ? 0 : pensW, free = Math.max(0, width - 4 - extra - sum(tier.row, groupW)) / (tier.row.length + (extra ? 1 : 0) + 1);
    let x = X0 + 2 + free;
    for (const g of tier.row) {
      const gw = groupW(g); let sx = x + (gw - sum(g.slots, slotW)) / 2;
      for (const s of g.slots) {
        const w = slotW(s), deep = Math.max(...s.map(i => i.deep));
        const lift = n ? 0.5 : 0;
        if (lift) foam.push(box(w - 0.8, lift, Math.min(deep + 1.6, tier.d - 1), sx + w / 2, tier.y + lift / 2, tier.z - tier.d / 2, 0.2));
        s.forEach((it, i) => { it.store = V(sx + w / 2, tier.y + lift, tier.z - tier.d / 2); it.before = s[i - 1]; });
        sx += w;
      }
      const it = g.slots[0][0], text = nameOf(it.type), lw = Math.min(gw - 1, Math.max(5, text.length * 0.8 + 1.6)), tag = sign(text, lw, 1.6);
      tag.mesh.position.set(x + gw / 2, tier.y - STEP / 2, tier.z + 0.36);
      rack.add(tag.mesh);
      x += gw + free;
    }
    if (extra) { tier.pens = x + pensW / 2; foam.push(box(pensW, 1.4, 3.2, tier.pens, tier.y + 0.7, tier.z - 3, 0.4)); }
    const long = tier.d + AISLE;
    shelf.push(box(width - 0.5, 0.3, long - 0.3, CX, tier.y - 0.14, tier.z - long / 2, 0.1));
    frame.push(box(width, tier.y - 0.15, long, CX, (tier.y - 0.15) / 2, tier.z - long / 2, 0.2), box(width + 0.4, STEP - 0.1, 0.6, CX, tier.y - STEP / 2, tier.z, 0.2));
  });
  const last = tiers.at(-1), BACK = last.z - last.d - AISLE;
  add(rack, M.rack, ...frame); add(rack, M.shelf, ...shelf); if (foam.length) add(rack, M.foam, ...foam);

  const pens = new Map(colors.map((c, i) => {
    const g = node(root), at = V(tiers[0].pens + (i - (colors.length - 1) / 2) * PEN, tiers[0].y + 0.4, FRONT - 3);
    g.scale.set(0.34, 0.56, 0.34);
    add(g, M.steel, rod(0.12, 1.8, 0, 0.9, 0, 'y', 0.45), rod(0.5, 2.2, 0, 2.9));
    add(g, M.white, rod(1, 1, 0, 4.3), rod(1, 0.8, 0, 8.4));
    add(g, paint(c, 0.4), rod(1.12, 3.4, 0, 6.4));
    g.position.copy(at);
    return [c, { g, at }];
  }));

  let figure = createFigure(kind), duck = figure.duck, late = false;
  const { arms, spin } = figure;                                                     // both kinds have the same two hands
  root.add(duck);

  /** how the hands hold something: where each grips (from the middle of the grip, in world units), where its fingers point and where its back is */
  const RIGHT = 0, holdOf = {
    pinch: () => arms.map((a, i) => (i === RIGHT ? { at: V(), dir: V(0.12, -0.8, 0.6), back: V(0, 0.6, 0.8), flat: 0 } : null)),
    pen: () => arms.map((a, i) => (i === RIGHT ? { at: V(), dir: V(0.3, -0.12, 0.95), back: V(-0.95, 0.2, 0.3), flat: 0 } : null)),
    sides: (half, z) => arms.map(({ side }) => ({ at: V(side * half, 0, z), dir: V(-side * 0.05, -0.35, 0.93), back: V(side, 0.05, 0), flat: 1 })),
    edge: (half, z) => arms.map(({ side }) => ({ at: V(side * half, 0, z), dir: V(-side * 0.12, -0.3, 0.95), back: V(0, 0.95, 0.3), flat: 0 })),
  };

  // ================================================================ how to hold each part
  for (const it of items) {
    const { b, mid } = it;
    if (it.edge) {                                                                   // by the middle of its long side that is away from the viewer
      const back = spin(V(0, 0, -1), it.place), y0 = b.min.y + 0.2;
      let hit = null, k = it.deep / 2 - 0.2;
      for (; k > 0 && !hit; k -= 0.5) { ray.set(V(mid.x + back.x * k, b.max.y + 5, mid.z + back.z * k), V(0, -1, 0)); hit = ray.intersectObject(it.p.model, true).find(h => h.object.visible && h.point.y > y0); }
      const top = hit?.point.y ?? b.max.y;
      it.gap = clamp(top - b.min.y, 0.3, 1.5);
      it.grab = V(mid.x + back.x * k, top - it.gap / 2, mid.z + back.z * k);
    } else {
      it.gap = clamp(it.deep, 0.4, 1.5);
      it.grab = V(mid.x, Math.max(b.min.y + 0.35, b.max.y - (it.long <= 5 ? 0.7 : 1.4)), mid.z);
    }
    it.up = it.grab.y - b.min.y;                                                     // the grip is this far above the part's underside
    // something tiny goes between finger and thumb, a box between both hands, something large is held by its edge
    it.held = it.edge ? holdOf.edge(clamp(it.long / 2 - 1, 0.8, 2.6), -0.15) : it.long <= 5 && it.deep <= 2.4 ? holdOf.pinch() : it.long <= 5.6 ? holdOf.sides(it.long / 2, 0) : holdOf.edge(clamp(it.long / 2 - 0.7, 0.8, 2.6), -it.deep / 2);
  }

  // ================================================================ where the robot can stand: how high everything is, square by square
  const GX = Math.floor(bounds.min.x) - 1, GZ = Math.floor(bounds.min.z) - 1, NX = Math.ceil(bounds.max.x) - GX + 2, NZ = Math.ceil(bounds.max.z) - GZ + 2, high = new Float32Array(NX * NZ);
  const raise = (x, z, y) => { const i = Math.floor(x) - GX, j = Math.floor(z) - GZ; if (i >= 0 && j >= 0 && i < NX && j < NZ && y > high[j * NX + i]) high[j * NX + i] = y; };
  function solid(it) {
    it.p.model.traverseVisible(o => {
      const pos = o.isMesh && o.geometry.attributes.position; if (!pos) return;
      const ix = o.geometry.index, n = ix ? ix.count : pos.count, c = [V(), V(), V()];
      const world = o.matrixWorld, at = (v, i) => v.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(world);
      for (let i = 0; i + 2 < n; i += 3) {
        const [p, q, r] = [at(c[0], i), at(c[1], i + 1), at(c[2], i + 2)];
        raise(p.x, p.z, p.y); raise(q.x, q.z, q.y); raise(r.x, r.z, r.y);
        const area = (q.z - r.z) * (p.x - r.x) + (r.x - q.x) * (p.z - r.z); if (Math.abs(area) < 0.5) continue;
        for (let z = Math.floor(Math.min(p.z, q.z, r.z)) + 0.5; z < Math.max(p.z, q.z, r.z); z++) for (let x = Math.floor(Math.min(p.x, q.x, r.x)) + 0.5; x < Math.max(p.x, q.x, r.x); x++) {
          const u = ((q.z - r.z) * (x - r.x) + (r.x - q.x) * (z - r.z)) / area, w = ((r.z - p.z) * (x - r.x) + (p.x - r.x) * (z - r.z)) / area;
          if (u >= 0 && w >= 0 && u + w <= 1) raise(x, z, u * p.y + w * q.y + (1 - u - w) * r.y);
        }
      }
    });
  }
  const waiting = new Set(items.filter(i => !i.before));
  function under(x, z) {
    let y = 0; const i = Math.floor(x) - GX, j = Math.floor(z) - GZ;
    if (i >= 0 && j >= 0 && i < NX && j < NZ) y = high[j * NX + i];
    if (Math.abs(x - CX) < width / 2) for (const s of tiers) if (z <= s.z && z >= s.z - s.d - AISLE) y = Math.max(y, s.y);
    for (const it of waiting) if (Math.abs(x - it.store.x) < it.long / 2 && Math.abs(z - it.store.z) < it.deep / 2) y = Math.max(y, it.store.y + it.tall);
    return y;
  }
  const RING = [[0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [1.6 * Math.sin(k * Math.PI / 4), 1.6 * Math.cos(k * Math.PI / 4)])];
  const ground = (x, z) => Math.max(...RING.map(([a, c]) => under(x + a, z + c)));

  // ================================================================ the plan
  const HIGH = 4.6;                                                                  // how high the hands carry something
  const T = { x: new Track(CX), z: new Track(FRONT - 5), y: new Track(tiers[0].y), az: new Track(0), tip: new Track(0), work: new Track(0), carry: new Track(HIGH), open: new Track(1), reach: new Track(0), quack: new Track(0) }, holds = [{ t: -1, held: holdOf.pinch() }];
  T.y.first = T.y.end = ground(CX, FRONT - 5);
  const drawn = [], penRides = [], focus = [[0, 0]];
  let now = 0.7, top = 0;
  const near = (a, to) => a + Math.round((to - a) / (2 * Math.PI)) * 2 * Math.PI;    // the same direction, without a needless full turn
  const stand = (tip, a) => [tip.x - R * Math.sin(a), tip.z - R * Math.cos(a)];
  const TALL = 11.5 * S, hop = (y, tip) => clamp(y, tip - TALL, tip + 0.6);                    // it hops for what is too high for its arms
  /** how badly a place to stand suits a grip: far below its feet or over its head */
  const strain = (feet, tip) => 4 * Math.max(0, feet - tip - 0.3) + 2 * Math.max(0, tip - feet - TALL);
  /** the height of the feet along a way: up in good time before every step, and down after it */
  function climb(way) {
    const raw = way.map(([x, z]) => ground(x, z)), n = raw.length, up = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 2), i + 3)));
    const soft = up.map((_, i) => { const l = up.slice(Math.max(0, i - 2), i + 3); return sum(l, v => v) / l.length; }), from = T.y.end;
    return soft.map((y, i) => (i === n - 1 ? raw[i] : lerp(from, y, Math.min(1, i / 3))));
  }
  /** walk until the hands are at tip, looking along a; steady: without turning on the way, for something large in the hands; held: how to take what is there */
  function walk(tip, a, { open = null, steady = false, end = true, held = null, calm = false } = {}) {
    const [x1, z1] = stand(tip, a), x0 = T.x.end, z0 = T.z.end, dist = Math.hypot(x1 - x0, z1 - z0), a0 = T.az.end, n = Math.max(10, Math.ceil(dist));
    const turn = !steady && !calm && dist > 9, a1 = turn ? near(Math.atan2(x1 - x0, z1 - z0), a0) : a0, a2 = near(a, a1);
    const dur = 0.3 + dist / (calm ? 34 : 70) + (flick ? 0.42 : 0.14) * (Math.abs(a1 - a0) + Math.abs(a2 - a1)) / Math.PI, us = Array.from({ length: n + 1 }, (_, i) => i / n), k = u => ease(u) * 0.6 + u * 0.4;
    const [first, second] = flick ? [0.5, 0.5] : [0.28, 0.32];                       // the share of the way in which it turns; on the home page it takes its time
    const way = us.map(u => [lerp(x0, x1, k(u)), lerp(z0, z1, k(u))]), t0 = now + 0.06, t1 = t0 + dur;
    T.x.path(t0, t1, way.map(w => w[0])); T.z.path(t0, t1, way.map(w => w[1])); T.y.path(t0, t1, climb(way).map((y, i) => (end ? Math.max(y, lerp(y, tip.y - TALL, ease((i / n - 0.6) / 0.4))) : y)));
    T.az.path(t0, t1, us.map(u => (turn ? (u < 0.5 ? lerp(a0, a1, ease(u / first)) : lerp(a1, a2, ease((u - 1 + second) / second))) : lerp(a0, a2, ease(u)))));
    const off = Math.min(0.2, dur * 0.4);
    T.work.go(now, now + off, 0);
    if (end) { T.tip.go(now + off + 0.005, now + off + 0.01, tip.y); T.work.go(t1 - 0.12, t1 + 0.1, 1); }
    if (held || !end) { T.reach.go(now, now + off, 0); if (held) { holds.push({ t: now + off, held }); T.reach.go(Math.max(now + off + 0.01, t1 - 0.3), t1, 1); } }     // empty hands swing along
    if (open != null) T.open.go(t1 - 0.25, t1, open);
    now = t1 + 0.11;
  }
  const bite = v => { T.open.go(now, now + 0.09, v); now += 0.1; };
  for (const it of items) {
    // stand where the floor is lowest, and rather not with the back to the viewer
    const sides = it.edge ? [it.place] : [it.place, it.place + Math.PI], cost = a => ground(...stand(it.grab, a)) + strain(ground(...stand(it.grab, a)), it.grab.y) + (Math.cos(a) < -0.5 ? 2.5 : 0);
    it.a = sides.reduce((b, a) => (cost(a) < cost(b) ? a : b));
    it.hold = spin(it.grab.clone().sub(it.mid), -it.a).add(it.store).setY(it.store.y + it.up);
    const wide = it.gap + 0.8;
    T.carry.go(now, now + 0.15, HIGH);
    walk(it.hold, 0, { open: wide, held: it.held });
    bite(it.gap);
    it.t0 = now; waiting.delete(it);
    T.carry.go(now, now + 0.15, it.edge ? clamp(it.up + top + 1, HIGH, 6.2) : HIGH + clamp(it.up - 3, 0, 2.6));
    walk(it.grab, it.a, { steady: it.edge });
    it.t1 = now;
    bite(wide);
    solid(it); top = Math.max(top, it.b.max.y);
    for (const next of items) if (next.before === it) waiting.add(next);
  }
  for (const it of items) it.from = it.before ? it.before.t1 : -1;                    // a shared place on the steps is filled up again
  if (lines.length) focus.push([now, 0.2]);
  const TIP = 3.3;                                                                   // the hand holds a pen this far above its tip
  T.carry.go(now, now + 0.2, HIGH);
  // one colour after the other, and the wires of the battery at the very end
  const rounds = [false, true].flatMap(last => colors.map(c => [c, pulled.filter(l => l.w.color === c && powerWire(l.w) === last).map(l => l.w)])).filter(r => r[1].length);
  for (const [c, todo] of rounds) {
    const pen = pens.get(c), ride = { pen, t0: 0, t1: 0 }, home = pen.at.clone().setY(pen.at.y + TIP);
    walk(home, 0, { open: 1.8, held: holdOf.pen() });
    bite(0.8);
    ride.t0 = now;
    // the wire that starts nearest goes next
    let here = null;
    while (todo.length) {
      const far = w => (here ? w.curve.getPointAt(0).distanceTo(here) : w.curve.getPointAt(0).x);
      const w = todo.splice(todo.reduce((b, x, i) => (far(x) < far(todo[b]) ? i : b), 0), 1)[0];
      const n = clamp(Math.round(w.length / 1.5), 12, 60), pts = Array.from({ length: n + 1 }, (_, i) => w.curve.getPointAt(i / n)), nib = pts.map(p => V(p.x, p.y + TIP, p.z));
      // look one way for the whole wire: the way with the lowest floor behind the pen
      const cost = a => sum(pts, p => { const y = ground(...stand(p, a)); return y + 3 * strain(y, p.y + TIP); }) / pts.length + 2 * (1 - Math.cos(a + 0.35)) + Math.abs(near(a, T.az.end) - T.az.end) * 0.6;
      const a = near(Array.from({ length: 16 }, (_, k) => k * Math.PI / 8).reduce((b, x) => (cost(x) < cost(b) ? x : b)), T.az.end);
      const way = pts.map(p => stand(p, a));
      if (!here || pts[0].distanceTo(here) > 20) walk(nib[0], a);
      else {                                                                         // a few steps from one wire to the next
        const dur = Math.max(0.22, Math.hypot(way[0][0] - T.x.end, way[0][1] - T.z.end) / 70 + 0.15), us = Array.from({ length: 11 }, (_, i) => ease(i / 10)), x0 = T.x.end, z0 = T.z.end;
        const step = us.map(u => [lerp(x0, way[0][0], u), lerp(z0, way[0][1], u)]);
        const feet = climb(step).map((y, i) => lerp(y, hop(y, nib[0].y), us[i])), over = T.tip.end;
        T.y.path(now, now + dur, feet); T.tip.path(now, now + dur, feet.map((y, i) => Math.max(lerp(over, nib[0].y, us[i]) + 1.8 * Math.sin(Math.PI * i / 10), y - 0.6)));     // the pen is lifted, and higher when it climbs over something
        T.x.path(now, now + dur, step.map(s => s[0])); T.z.path(now, now + dur, step.map(s => s[1])); T.az.go(now, now + dur, a);
        now += dur + 0.08;
      }
      const took = 0.2 + w.length / 62, k = i => ease(i / n) * 0.5 + i / n * 0.5, sample = list => Array.from({ length: n + 1 }, (_, i) => { const u = k(i) * n, j = Math.min(n - 1, Math.floor(u)); return lerp(list[j], list[j + 1], u - j); });
      for (const [track, list] of [[T.x, way.map(s => s[0])], [T.z, way.map(s => s[1])], [T.y, climb(way).map((y, i) => hop(y, nib[i].y))], [T.tip, nib.map(p => p.y)]]) track.path(now, now + took, sample(list));
      drawn.push({ w, t0: now, t1: now + took, u: u => ease(u) * 0.5 + u * 0.5 });
      now += took + 0.04;
      here = pts[n];
    }
    walk(home, 0);
    ride.t1 = now;
    bite(1.8);
    penRides.push(ride);
  }
  // the leads of the battery lie loose beside it: it picks up the end of each and plugs it in
  const GRIP = 1.3, LEAD = 0.35;                                                     // the hand holds a lead this far above its tip
  const bezier = (a, out, b, down, h) => new THREE.CubicBezierCurve3(a, a.clone().addScaledVector(out, h), b.clone().addScaledVector(down, h), b);
  for (const l of leads) {
    const p0 = l.path[0], away = p0.clone().sub(l.it.mid).setY(0).normalize(), floor = l.it.b.min.y + 0.25; let best = Infinity;
    for (let k = 0; k < 24; k++) for (const r of [4, 5.2, 6.5, 8]) for (const arch of [0.45, 0.8]) {
      const dir = spin(away.clone(), k * Math.PI / 12), tip = p0.clone().addScaledVector(dir, r); tip.y = Math.max(floor, under(tip.x, tip.z) + 0.25);
      const c = bezier(p0, l.out.clone().multiplyScalar(0.7).add(dir.clone().multiplyScalar(0.5)), tip, dir.clone().negate().setY(0.25), r * arch);
      let bad = 8 * (tip.y - floor) + 0.8 * (1 - dir.dot(away)) + r * 0.05 + arch;
      for (let i = 5; i < 16; i++) { const q = c.getPoint(i / 16); bad += Math.max(0, under(q.x, q.z) + 0.2 - q.y); }
      for (const o of leads) if (o.tip && o !== l) bad += 4 * Math.max(0, 2.6 - o.tip.distanceTo(tip));
      if (bad < best) { best = bad; l.tip = tip; l.loose = c; l.dir = dir; }
    }
    l.loose = Array.from({ length: l.path.length }, (_, i) => l.loose.getPoint(i / (l.path.length - 1)));
    const { radius = 0.2 } = l.w.mesh.geometry.parameters ?? {};
    l.mesh = new THREE.Mesh(new THREE.BufferGeometry(), l.w.mesh.material); l.mesh.castShadow = l.mesh.receiveShadow = true; l.mesh.matrixAutoUpdate = false; l.mesh.frustumCulled = false;
    l.radius = radius; l.shape = null;
    l.nib = l.w.ends[l.end ? 0 : 1].clone(); l.nibTurn = l.nib.quaternion.clone(); l.root = l.w.ends[l.end ? 1 : 0].clone(); l.nib.visible = l.root.visible = true;
    l.nibLies = new THREE.Quaternion().setFromUnitVectors(UP, l.dir.clone().negate());      // on the table its metal end points away from the battery
    l.mesh.add(l.nib, l.root); root.add(l.mesh);
  }
  const facing = p => { const cost = a => { const y = ground(...stand(p, a)); return y + 3 * strain(y, p.y) + 2 * (1 - Math.cos(a + 0.35)) + Math.abs(near(a, T.az.end) - T.az.end) * 0.6; }; return near(Array.from({ length: 16 }, (_, k) => k * Math.PI / 8).reduce((b, a) => (cost(a) < cost(b) ? a : b)), T.az.end); };
  for (const l of leads) {
    const from = l.tip.clone().setY(l.tip.y + 0.5), to = l.path.at(-1).clone(); to.y += GRIP;
    T.carry.go(now, now + 0.15, HIGH);
    walk(from, facing(from), { open: 1.2, held: holdOf.pinch() });
    bite(0.4);
    l.t0 = now;
    walk(to, facing(to));
    l.t1 = now;
    bite(1.2);
  }
  let flicked = null;
  if (flick) {
    focus.push([now, 0.75]);
    walk(flick.from, 0, { open: 0.5, held: holdOf.pinch() });
    now += 0.8;
    const [x, z] = stand(flick.to, 0);
    T.x.go(now, now + 0.55, x); T.z.go(now, now + 0.55, z);
    flicked = now + 0.2; now += 0.7;
  }
  // done: it stands behind the finished circuit, hops for joy with its arms up, and its visor flashes
  const END = V(CX, 0, bounds.min.z - 3.5 + R);
  if (!flick) walk(END, 0, { end: false });
  const built = now;
  let at = now + 0.15;
  const airs = [];                                                                   // its backflips; cheer: how long its arms stay up after it
  /** backwards through the air, onto the lowest step, beside the pens; or, when it is there already, on the spot */
  function backflip(cheer) {
    const x0 = T.x.end, z0 = T.z.end, y0 = T.y.end, x1 = clamp(x0, X0 + 4, (pensW ? tiers[0].pens - pensW / 2 : X0 + width) - 3.5), z1 = FRONT - 3.2, y1 = tiers[0].y, us = Array.from({ length: 31 }, (_, i) => i / 30), air = { t0: now + 0.2, t1: now + 0.88, cheer };
    T.reach.go(now, now + 0.18, 0); T.work.go(now, now + 0.18, 0);
    T.x.path(air.t0, air.t1, us.map(u => lerp(x0, x1, u))); T.z.path(air.t0, air.t1, us.map(u => lerp(z0, z1, u))); T.y.path(air.t0, air.t1, us.map(u => lerp(y0, y1, u) + 28 * u * (1 - u)));
    airs.push(air); now = air.t1;
  }
  if (flick) { backflip(4); at = now + 0.5; }
  const floor = T.y.end;
  for (const h of [2, 2, 1.2]) { T.y.go(at, at + 0.17, floor + h); T.quack.go(at, at + 0.15, 1); T.y.go(at + 0.17, at + 0.34, floor); T.quack.go(at + 0.2, at + 0.34, 0); at += 0.42; }
  for (const t of [at + 1, at + 1.3, at + 2.6]) { T.quack.go(t, t + 0.1, 1); T.quack.go(t + 0.12, t + 0.24, 0); }
  // what it can do afterwards, each from its place on the step and back to it: switch the circuit off and on again, and one more backflip
  const landed = airs[0]?.t1; let encore = null, trick = null;
  if (flick) {
    now = landed + 7; encore = { t0: now };
    walk(flick.to, 0, { open: 0.5, held: holdOf.pinch(), calm: true });                // without turning round on the way
    const push = to => { const [x, z] = stand(to, 0); now += 0.35; T.x.go(now, now + 0.45, x); T.z.go(now, now + 0.45, z); now += 0.2; return now; };
    encore.off = push(flick.from); now += 1.1; encore.on = push(flick.to); now += 0.45;
    backflip(1); encore.t1 = now + 1.8;
    now += 4; trick = { t0: now }; backflip(0.8); trick.t1 = now + 1.6; now += 2;
  }
  const rate = Math.max(pace, built / longest), real = t => built / rate + t - built, times = o => o && Object.fromEntries(Object.entries(o).map(([k, t]) => [k, real(t)]));
  // the steps it has taken by any moment, for its legs: longer steps when it is quicker, never more than five a second
  const TICK = 1 / 40, steps = [0];
  for (let i = 1, x = T.x.at(0), z = T.z.at(0), a = T.az.at(0); i < (Math.max(built, now) + 1) / TICK; i++) {
    const X = T.x.at(i * TICK), Z = T.z.at(i * TICK), A = T.az.at(i * TICK);
    const d = Math.hypot(X - x, Z - z) + 1.2 * Math.abs(A - a);
    steps.push(steps[i - 1] + d / (3 + d / TICK * rate / 5)); x = X; z = Z; a = A;
  }
  const walked = t => { const k = clamp(t / TICK, 0, steps.length - 1.001), i = Math.floor(k); return lerp(steps[i], steps[i + 1], k - i); };

  // ================================================================ show any moment of it
  const tcp = V(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), scale = V(), spot = V();
  function putPart(it, x, y, z, turn) {
    m.makeTranslation(x, y, z).multiply(m2.makeRotationY(turn)).multiply(m2.makeTranslation(-it.grab.x, -it.grab.y, -it.grab.z)).multiply(it.home);
    m2.copy(it.p.model.parent.matrixWorld).invert().multiply(m).decompose(it.p.model.position, it.p.model.quaternion, scale);
  }
  const goHome = it => { it.p.model.position.copy(it.pos); it.p.model.quaternion.copy(it.quat); it.p.model.visible = true; };
  function showWire(w, u) {
    const g = w.mesh.geometry, n = g.index?.count ?? 0, tube = g.parameters?.tubularSegments ?? 1;
    w.mesh.visible = u > 0;
    g.setDrawRange(0, u >= 1 ? Infinity : Math.floor(n / tube) * Math.ceil(tube * u));
    w.ends[0].visible = u > 0; w.ends[1].visible = u >= 1;
  }
  /** a lead: on the battery with its end loose, then in the hand, then in its place, where the real wire takes over */
  const bent = [], hand = V(), tipNow = V();
  function shape(l, key, points) {
    if (l.shape === key) return;
    l.shape = key; l.mesh.geometry.dispose();
    l.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, l.radius, 8, false);
    l.root.position.copy(points[0]);
  }
  function showLead(l, t) {
    const { it, path, loose } = l, n = path.length - 1, there = t >= l.t1;
    showWire(l.w, there ? 1 : 0); if (!there) l.w.ends[0].visible = l.w.ends[1].visible = false;
    l.mesh.visible = !there && it.p.model.visible;
    if (!l.mesh.visible) return;
    if (t < l.t0 || away) {                                                          // it goes along with the battery
      shape(l, 'loose', loose); l.nib.position.copy(l.tip); l.nib.quaternion.copy(l.nibLies);
      if (t >= it.t1) l.mesh.matrix.identity();
      else { const inHand = t >= it.t0 && !away, at = inHand ? tcp : it.hold; l.mesh.matrix.makeTranslation(at.x, at.y, at.z).multiply(m2.makeRotationY(inHand ? T.az.at(t) + twist - it.a : -it.a)).multiply(m2.makeTranslation(-it.grab.x, -it.grab.y, -it.grab.z)); }
    } else {
      const k = ease((t - l.t0) / LEAD), done = ease((t - (l.t1 - 0.45)) / 0.4);
      tipNow.copy(l.tip).lerp(hand.copy(tcp).addScaledVector(UP, -GRIP), k);
      const c = bezier(path[0], l.out, tipNow.clone(), UP, clamp(1 + path[0].distanceTo(tipNow) * 0.3, 1.5, 9));
      for (let i = 0; i <= n; i++) {
        const u = i / n, p = (bent[i] ??= V()).copy(loose[i]); p.addScaledVector(hand.copy(tipNow).sub(l.tip), u);
        p.lerp(c.getPoint(u, hand), k); if (done > 0) p.lerp(path[i], done);
      }
      shape(l, t, bent.slice(0, n + 1)); l.mesh.matrix.identity();
      l.nib.position.copy(bent[n]); l.nib.quaternion.slerpQuaternions(l.nibLies, l.nibTurn, k);
    }
    l.mesh.matrixWorldNeedsUpdate = true;
  }
  const go = V(), axis = V(), middleUp = V(), turnOver = new THREE.Quaternion(), step01 = THREE.MathUtils.smoothstep;
  let twist = 0, shuffle = 0, trod = 0;                                              // turned this much further than the plan says; how much its feet step for that, and how far they have stepped
  let away = false;                                                                  // it is not here now: what it was carrying waits in its place
  function pose(real, clock = real) {                                                 // clock: for what moves by itself, also when it stands still
    const t = Math.min(real, built / rate) * rate + Math.max(0, real - built / rate);     // the dance at the end is always at an easy pace
    const x = T.x.at(t), z = T.z.at(t), y = T.y.at(t), az = T.az.at(t) + twist, open = T.open.at(t);
    const up = lerp(T.carry.at(t), T.tip.at(t) - y, T.work.at(t)), air = airs.findLast(a => t >= a.t0 - 0.2), fun = air ? clamp((t - air.t0) * 7, 0, 1) * (1 - ease((t - air.t1 - air.cheer) / 0.6)) : airs.length ? 0 : clamp((t - built) * 2, 0, 1);
    tcp.set(x + R * Math.sin(az), y + up, z + R * Math.cos(az));
    // legs: they step in whatever direction it moves
    const speed = (T.x.at(t + 0.03) - T.x.at(t - 0.03)) ** 2 + (T.z.at(t + 0.03) - T.z.at(t - 0.03)) ** 2, v = Math.sqrt(speed) / 0.06 + 1.2 * Math.abs(T.az.at(t + 0.03) - T.az.at(t - 0.03)) / 0.06;
    const u = air ? (t - air.t0) / (air.t1 - air.t0) : -1, flying = u > 0 && u < 1, dip = (a, b) => Math.sin(clamp((t - a) / (b - a), 0, 1) * Math.PI);
    const stride = flying ? 0 : lerp(clamp(v / 12, 0, 1), 0.55, shuffle), run = clamp(v / 70, 0, 1) * (1 - shuffle), phase = walked(t) * Math.PI * 2 + trod, reach = T.reach.at(t), hands = up / S;
    go.set(T.x.at(t + 0.03) - T.x.at(t - 0.03), 0, T.z.at(t + 0.03) - T.z.at(t - 0.03)); if (go.lengthSq() > 1e-6) spin(go.normalize(), -az); else go.set(0, 0, 1);
    let past = holds.length - 1; while (past > 0 && holds[past].t > t) past--;
    const tuck = flying ? step01(u, 0.1, 0.32) * (1 - step01(u, 0.66, 0.92)) : 0, crouch = air ? Math.max(dip(air.t0 - 0.2, air.t0 + 0.04), dip(air.t1, air.t1 + 0.32)) : 0;
    duck.rotation.set(0, 0, 0);
    figure.stand({ x, y, z, az, phase, stride, run, go, hands, reach, held: holds[past].held, open, fun, tuck, crouch, real: clock, flash: T.quack.at(t) });
    if (flying) {                                                                    // over backwards, around its middle
      turnOver.setFromAxisAngle(axis.set(Math.cos(az), 0, -Math.sin(az)), -step01(u, 0.06, 0.92) * Math.PI * 2);
      duck.quaternion.premultiply(turnOver); middleUp.set(0, HEIGHT * 0.46, 0); duck.position.add(middleUp).sub(middleUp.applyQuaternion(turnOver));
    }
    for (const it of items) {
      if (t >= it.t1) { goHome(it); continue; }
      it.p.model.visible = t > it.from;
      if (t < it.t0 || away) putPart(it, it.hold.x, it.hold.y, it.hold.z, -it.a);
      else putPart(it, tcp.x, tcp.y, tcp.z, az - it.a);
    }
    for (const { g: pg, at: home } of pens.values()) pg.position.copy(home);
    for (const p of penRides) if (!away && t >= p.t0 && t < p.t1) p.pen.g.position.copy(spot.copy(tcp).addScaledVector(UP, -TIP));
    for (const l of drawn) showWire(l.w, t <= l.t0 ? 0 : t >= l.t1 ? 1 : Math.max(0.001, l.u((t - l.t0) / (l.t1 - l.t0))));
    for (const l of leads) showLead(l, t);
    return tcp;
  }
  function settle() { items.forEach(goHome); for (const l of leads) { l.mesh.visible = false; showWire(l.w, 1); } for (const l of drawn) showWire(l.w, 1); }

  // everything, for the camera and the shadows
  const all = new THREE.Box3(V(X0, 0, BACK), V(X0 + width, last.y + 12, bounds.max.z)).union(bounds);
  const light = { pos: sun.position.clone(), aim: sun.target.position.clone(), cam: ['left', 'right', 'top', 'bottom', 'far'].map(k => [k, sun.shadow.camera[k]]) };
  const middle = all.getCenter(V()).setY(0), half = all.getSize(V()).length() / 2 + 6;
  sun.target.position.copy(middle); sun.target.updateMatrixWorld();
  sun.position.copy(light.pos).multiplyScalar(Math.max(1, half / 62)).add(middle);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, far: 200 + half * 3 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(root);

  return {
    root, pose, settle,
    get duck() { return duck; },
    get kind() { return figure.kind; },
    /** the other kind takes over, right where this one is */
    become(next) { if (next === figure.kind) return; root.remove(duck); figure.dispose(); figure = createFigure(next); figure.night(late); duck = figure.duck; root.add(duck); },
    /** the robot and its shelves in the colours for a dark page */
    night(on) { late = on; figure.night(on); M.shelf.color.set(on ? '#3b4349' : '#dfe3e4'); M.rack.color.set(on ? '#14181b' : '#26313d'); M.foam.color.set(on ? '#1c2023' : '#33383d'); },
    // what has to be in the picture: while it works, and at the end
    views: [[new THREE.Box3(V(X0, 0, BACK + 4), V(X0 + width, last.y + 9.5, FRONT)), bounds], [bounds.clone().union(flick ? new THREE.Box3(V(T.x.end - 4, 0, T.z.end - 3), V(T.x.end + 4, floor + 13, bounds.min.z)) : new THREE.Box3(V(CX - 4, 0, bounds.min.z - 7), V(CX + 4, 11.5, bounds.min.z)))]],
    end: flick ? real(landed) + 0.1 : built / rate,
    encore: times(encore), trick: times(trick),
    set away(yes) { away = yes; },
    /** where it looks at that moment */
    facing: real => T.az.at(Math.min(real, built / rate) * rate + Math.max(0, real - built / rate)),
    /** it stands turned by this angle, and steps on the spot (0 to 1) */
    turned(angle, steps, dt) { trod = steps ? trod + steps * dt * 11 : 0; twist = angle; shuffle = steps; },
    get twist() { return twist; },
    leap: flick ? real(airs[0].t0) : Infinity,
    flicked: (flicked ?? built) / rate,
    /** how far the camera has moved in on the circuit: 0 shows the rack too, 1 only the finished circuit */
    closer(real) {
      const t = real * rate; let k = 0;
      for (const [t0, v] of focus) k = lerp(k, v, ease((t - t0) / (2.5 * rate)));
      return lerp(k, 1, ease((real - built / rate - 2.2) / 2.4));
    },
    remove() {
      settle();
      scene.remove(root);
      trash.forEach(o => o.dispose()); leads.forEach(l => l.mesh.geometry.dispose()); figure.dispose();
      sun.position.copy(light.pos); sun.target.position.copy(light.aim); sun.target.updateMatrixWorld();
      for (const [k, v] of light.cam) sun.shadow.camera[k] = v;
      sun.shadow.camera.updateProjectionMatrix();
    },
  };
}
