// Where every pin and breadboard hole is, measured from the 3D models.
// The schematic needs this to know which legs are plugged into which strip.

import { PINS, HOLES } from './geom-data.js';

// ---- which holes a breadboard has
/** a half or a mini breadboard has the columns in the middle of the full one, under the same names: a half one starts at column 16 and a mini one at 22 */
export const isBreadboard = type => type === 'breadboard' || type === 'halfboard' || type === 'miniboard';
const FIRST = { halfboard: 16, miniboard: 22 };
const isRail = key => /^[FN][pn]/.test(key), colOf = key => +/\d+$/.exec(key)[0];
/** the number printed on the board beside a column */
export const columnOn = (type, key) => colOf(key) - (FIRST[type] ?? 1) + 1;
/** the holes along the power rails stand in groups of five, counted from the first column of the board, with every sixth left out */
const inFives = (type, key) => !isRail(key) || columnOn(type, key) % 6 !== 0;
const inside = (type, key, h) => (type === 'miniboard' ? Math.abs(h.x + 0.5) <= 8 + 1e-6 && Math.abs(h.z) < 6 : type === 'halfboard' ? columnOn(type, key) >= 1 && columnOn(type, key) <= 30 : true);
export const hasHole = (type, key, h) => inside(type, key, h) && inFives(type, key);
/** the rail holes of the half breadboard that fall in the gaps of the full one */
export const HALF_RAILS = [18, 24, 30, 36, 42].flatMap(c => [['Fp', -7.5, '+ rail (far)'], ['Fn', -8.5, '- rail (far)'], ['Np', 8.5, '+ rail (near)'], ['Nn', 7.5, '- rail (near)']]
  .map(([group, z, label]) => ({ key: group + c, x: c - 30, z, group, label })));
/** On a real breadboard the holes of the rails do not line up with the columns: each stands between two of them. Here they used to stand right
 *  behind the columns. And on both edges the + rail is on the same side of the - rail: outside in front, inside at the back. Here the front was the
 *  mirror image of the back. props.rails says how a board was drawn when its circuit was saved: 3 is right, 2 has its front rails the other way
 *  round, and without it the rail holes are half a step to the left as well. */
export const RAILS_NOW = 3;
export const hasRails = type => type === 'breadboard' || type === 'halfboard';
const RAIL_STEP = 0.5, oldRails = b => hasRails(b.type) && !(b.props?.rails >= 2), oldFront = b => hasRails(b.type) && !(b.props?.rails >= 3);
const OTHER_FRONT = { Np: 'Nn', Nn: 'Np' }, inFront = key => /^N[pn]/.test(key), otherFront = key => OTHER_FRONT[key.slice(0, 2)] + key.slice(2);
const spotOn = (b, key, h) => (!isRail(key) || !oldFront(b) ? h : { x: h.x - (oldRails(b) ? RAIL_STEP : 0), z: inFront(key) ? 16 - h.z : h.z });

// the editor measures its own models; every other page uses the same numbers from geom-data.js
let GEOM = {
  pins: Object.fromEntries(Object.entries(PINS).map(([t, ps]) => [t, Object.fromEntries(Object.entries(ps).map(([n, [x, z]]) => [n, { x, z }]))])),
  boxes: {}, holes: new Map([...HOLES, ...HALF_RAILS.map(h => [h.key, h.x, h.z, h.group])].map(([key, x, z, group]) => [key, { x, z, group }])),
};

/** pins: { type: { pin: {x, z} } }, boxes: { type: {minX, maxX, minZ, maxZ} }, holes: Map(key -> {x, z, group}) */
export function initGeom(geom) { GEOM = { ...geom, measured: true }; }
export const geom = () => GEOM;

export const pinsOf = type => GEOM.pins[type] ?? {};
export const holesOf = () => GEOM.holes;
export const holeInfo = key => GEOM.holes.get(key);

/** the same turn the 3D scene applies: rot is in quarter turns about the up axis */
export function turn(p, r) {
  const a = r * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: -p.x * s + p.z * c };
}

/** These parts got the pin order of the real ones. A circuit saved before that was built around the old order, so
 *  there each pin stays where it was: on the spot that now belongs to the pin named here. New parts carry pinout: 2. */
const SWAPPED = { gnd: 'out', out: 'gnd' };
const OLD_SPOT = { lm317: { in: 'adj', adj: 'out', out: 'in' }, pir: SWAPPED, hcsr501: SWAPPED, dht11: SWAPPED, dht22: SWAPPED };
export const reordered = type => type in OLD_SPOT;
export const oldSpots = part => (reordered(part.type) && part.props && part.props.pinout !== 2 ? OLD_SPOT[part.type] : null);

export function pinPos(part, pin) {
  const o = GEOM.pins[part.type]?.[oldSpots(part)?.[pin] ?? pin];
  if (!o) return null;
  const moved = part.props?.legs?.[pin];               // the leg of an LED that was moved to another hole
  const t = turn({ x: o.x + (moved?.dx ?? 0), z: o.z + (moved?.dz ?? 0) }, part.rot ?? 0);
  return { x: part.x + t.x, y: part.z + t.y };
}

export function holePos(board, key) {
  const at = GEOM.holes.get(key);
  if (!at) return null;
  const h = spotOn(board, key, at), t = turn({ x: h.x, z: h.z }, board.rot ?? 0);
  return { x: board.x + t.x, y: board.z + t.y };
}

/** the mini breadboard used to have one column too many */
const inMini39 = key => /^[a-j]39$/.test(key);

/** the breadboard hole under a point, if there is one */
export function holeNear(board, p, tol = 0.3) {
  const local = turn({ x: p.x - board.x, z: p.y - board.z }, -(board.rot ?? 0));   // turn() answers in x/y
  let best = null, bestD = tol;
  for (const [key, at] of GEOM.holes) {
    const h = spotOn(board, key, at);
    // a small board from before fixBoards still counts its old holes
    if (!(board.type === 'halfboard' ? inside(board.type, key, h) : hasHole(board.type, key, h) || (board.type === 'miniboard' && inMini39(key)))) continue;
    const d = Math.hypot(local.x - h.x, local.y - h.z);
    if (d < bestD) { best = key; bestD = d; }
  }
  return best;
}

/**
 * Circuits saved before the small breadboards got the holes of the real ones.
 * The rails of the half breadboard used to be cut out of the full one, so their groups of five began in the wrong place. Whatever
 * stands in a rail hole that is gone moves along the same rail to a free hole beside it, so everything stays connected as it was.
 * @param canBend whether the legs of this type of part can be moved one by one
 */
export const fixBoards = (state, canBend) => fixFront(fixRails(fixHalfRails(fixMini(state), canBend), canBend), canBend);

/** What stands in the last column that the mini breadboard no longer has: everything on the board moves one column over, or, when the first
 *  column is in use as well, the board becomes a half breadboard, which has all of those columns. */
function fixMini(state) {
  const old = (state.parts ?? []).filter(p => p.type === 'miniboard'); if (!old.length) return state;
  let { parts, wires = [] } = state, changed = false;
  for (const b of old) {
    const on = ep => ep?.kind === 'hole' && ep.board === b.id, seated = new Set(), keys = [];
    for (const w of wires) for (const ep of [w.a, w.b]) if (on(ep)) keys.push(ep.hole);
    for (const p of parts) {
      if (isBreadboard(p.type)) continue;
      const legs = Object.keys(pinsOf(p.type)).map(pin => holeNear(b, pinPos(p, pin)));
      if (legs.length && legs.every(Boolean)) { seated.add(p.id); keys.push(...legs); }
    }
    if (!keys.some(inMini39)) continue;
    changed = true;
    if (keys.some(k => colOf(k) === FIRST.miniboard)) { parts = parts.map(p => (p === b ? { ...p, type: 'halfboard' } : p)); continue; }
    const v = turn({ x: -1, z: 0 }, b.rot ?? 0), by = p => ({ ...p, x: +(p.x + v.x).toFixed(3), z: +(p.z + v.y).toFixed(3) });
    parts = parts.map(p => (seated.has(p.id) ? by(p) : p));
    const left = ep => (on(ep) ? { ...ep, hole: ep.hole[0] + (colOf(ep.hole) - 1) } : ep);
    wires = wires.map(w => (on(w.a) || on(w.b) ? { ...w, a: left(w.a), b: left(w.b), ...(w.joints && on(w.a) && on(w.b) ? { joints: w.joints.map(by) } : {}) } : w));
  }
  return changed ? { ...state, parts, wires } : state;
}

function fixHalfRails(state, canBend = () => false) {
  const boards = (state.parts ?? []).filter(p => p.type === 'halfboard');
  if (!boards.length) return state;
  const parts = [...state.parts], wires = (state.wires ?? []).map(w => ({ ...w }));
  let changed = false;
  for (const b of boards) {
    const gone = key => isRail(key) && GEOM.holes.has(key) && inside(b.type, key, GEOM.holes.get(key)) && !inFives(b.type, key), used = new Set(), seated = [];
    for (const w of wires) for (const ep of [w.a, w.b]) if (ep?.kind === 'hole' && ep.board === b.id) used.add(ep.hole);
    parts.forEach((p, i) => {
      if (isBreadboard(p.type)) return;
      const legs = Object.keys(pinsOf(p.type)).map(pin => [pin, holeNear(b, pinPos(p, pin))]);
      if (!legs.length || !legs.every(l => l[1])) return;
      for (const [, key] of legs) used.add(key);
      if (legs.some(l => gone(l[1]))) seated.push([i, legs]);
    });
    /** the closest free hole on the same rail, as a number of columns to move */
    const step = keys => [-1, 1, -2, 2, -3, 3, -4, 4].find(d => keys.every(key => {
      const to = key.slice(0, 2) + (colOf(key) + d), h = GEOM.holes.get(to);
      return h && hasHole(b.type, to, h) && (!used.has(to) || keys.includes(to));
    }));
    const along = d => turn({ x: d, z: 0 }, b.rot ?? 0);
    for (const [i, legs] of seated) {
      const p = parts[i], all = legs.map(l => l[1]);
      const take = (keys, d) => { for (const k of keys) used.delete(k); for (const k of keys) used.add(k.slice(0, 2) + (colOf(k) + d)); changed = true; };
      if (all.every(isRail)) {
        const d = step(all); if (!d) continue;
        const v = along(d); parts[i] = { ...p, x: +(p.x + v.x).toFixed(3), z: +(p.z + v.y).toFixed(3) }; take(all, d);
      } else if (canBend(p.type)) {
        const moved = { ...p.props?.legs };
        for (const [pin, key] of legs) {
          const d = gone(key) && step([key]); if (!d) continue;
          const v = along(d), o = turn({ x: v.x, z: v.y }, -(p.rot ?? 0)), was = moved[pin] ?? {};
          moved[pin] = { dx: (was.dx ?? 0) + Math.round(o.x), dz: (was.dz ?? 0) + Math.round(o.y) }; take([key], d);
        }
        parts[i] = { ...p, props: { ...p.props, legs: moved } };
      }
    }
    for (const w of wires) {
      const ends = ['a', 'b'].filter(k => w[k]?.kind === 'hole' && w[k].board === b.id && gone(w[k].hole)); if (!ends.length) continue;
      const both = ends.length === 2 ? step(ends.map(k => w[k].hole)) : null;      // a wire from rail to rail stays straight
      for (const k of ends) {
        const key = w[k].hole, d = both ?? step([key]); if (!d) continue;
        const from = holePos(b, key), v = along(d), to = key.slice(0, 2) + (colOf(key) + d);
        // the bends straight above and in line with the old hole come along
        const joints = (w.joints ?? []).map(j => ({ ...j })), line = k === 'a' ? joints : [...joints].reverse(), len = Math.hypot(v.x, v.y);
        for (const j of line) { if (Math.abs(((j.x - from.x) * v.x + (j.z - from.y) * v.y) / len) > 0.05) break; j.x = +(j.x + v.x).toFixed(3); j.z = +(j.z + v.y).toFixed(3); }
        used.delete(key); used.add(to);
        w[k] = { ...w[k], hole: to }; if (w.joints) w.joints = joints;
        changed = true;
      }
    }
  }
  return changed ? { ...state, parts, wires } : state;
}

/** Moves whatever stands in the rails of an older circuit half a step along with their holes, so everything stays connected as it was. A part with all
 *  its legs in the rails moves as a whole; of one that reaches from a column to a rail, only the leg in the rail is bent over. */
function fixRails(state, canBend = () => false) {
  const boards = (state.parts ?? []).filter(oldRails);
  if (!boards.length) return state;
  const parts = [...state.parts], wires = (state.wires ?? []).map(w => ({ ...w }));
  for (const b of boards) {
    const v = turn({ x: RAIL_STEP, z: 0 }, b.rot ?? 0), by = p => ({ ...p, x: +(p.x + v.x).toFixed(3), z: +(p.z + v.y).toFixed(3) });
    parts.forEach((p, i) => {
      if (isBreadboard(p.type)) return;
      const legs = Object.keys(pinsOf(p.type)).map(pin => [pin, holeNear(b, pinPos(p, pin))]);
      if (!legs.length || !legs.every(l => l[1]) || !legs.some(l => isRail(l[1]))) return;
      if (legs.every(l => isRail(l[1]))) { parts[i] = by(p); return; }
      if (!canBend(p.type)) return;
      const o = turn({ x: v.x, z: v.y }, -(p.rot ?? 0)), moved = { ...p.props?.legs };
      for (const [pin, key] of legs) if (isRail(key)) moved[pin] = { ...leaning(moved[pin], o.x, o.y), ...(moved[pin]?.dx || moved[pin]?.dz ? {} : { auto: true }) };
      parts[i] = { ...p, props: { ...p.props, legs: moved } };
    });
    for (const w of wires) bendsAlong(w, parts, ep => ep.board === b.id && isRail(ep.hole) && v);
  }
  return { ...state, parts: parts.map(p => (boards.some(b => b.id === p.id) ? { ...p, props: { ...p.props, rails: 2 } } : p)), wires };
}
/** The bends of a wire straight above and in line with a hole that moves come along, but not the one above its other end.
 *  go(end): how far the hole of that end moves, as { x, y }, if it does. The boards in parts are still the old ones. */
function bendsAlong(w, parts, go) {
  if (!w.joints?.length) return;
  const at = ep => { const home = ep?.kind === 'hole' && parts.find(p => p.id === ep.board); return home && holePos(home, ep.hole); }, joints = w.joints.map(j => ({ ...j }));
  for (const k of ['a', 'b']) {
    const v = w[k]?.kind === 'hole' && go(w[k]); if (!v) continue;
    const from = at(w[k]), to = at(w[k === 'a' ? 'b' : 'a']), len = Math.hypot(v.x, v.y);
    for (const j of k === 'a' ? joints : [...joints].reverse()) {
      if (Math.abs((j.x - from.x) * v.x + (j.z - from.y) * v.y) / len > 0.05 || (to && Math.hypot(j.x - to.x, j.z - to.y) < 0.05)) break;
      j.x = +(j.x + v.x).toFixed(3); j.z = +(j.z + v.y).toFixed(3);
    }
  }
  w.joints = joints;
}

/** The two rails in front change places. Whatever stands in them moves along with its rail, so everything stays connected as it was, and red still
 *  carries +: a wire goes to its hole by itself, a part with all its legs in one rail moves as a whole, and a leg that can be bent is bent over.
 *  When something on a board can do neither, all of it stays where it is and its wires go to the hole that is now under them: the same circuit,
 *  with the colours of those two rails the other way round. */
function fixFront(state, canBend = () => false) {
  const boards = (state.parts ?? []).filter(oldFront);
  if (!boards.length) return state;
  const parts = [...state.parts], wires = (state.wires ?? []).map(w => ({ ...w }));
  for (const b of boards) {
    const step = key => { const t = turn({ x: 0, z: key[1] === 'p' ? 1 : -1 }, b.rot ?? 0); return { x: t.x, y: t.y }; }, moved = new Map();
    let stuck = false;
    parts.forEach((p, i) => {
      if (isBreadboard(p.type)) return;
      const legs = Object.keys(pinsOf(p.type)).map(pin => [pin, holeNear(b, pinPos(p, pin))]), front = legs.filter(l => l[1] && inFront(l[1]));
      if (!front.length) return;
      if (!legs.every(l => l[1])) { stuck = true; return; }                            // it stands on two boards, or half beside this one
      if (front.length === legs.length && new Set(front.map(l => l[1].slice(0, 2))).size === 1) { const v = step(front[0][1]); moved.set(i, { ...p, x: +(p.x + v.x).toFixed(3), z: +(p.z + v.y).toFixed(3) }); return; }
      if (!canBend(p.type)) { stuck = true; return; }
      const bent = { ...p.props?.legs };
      for (const [pin, key] of front) { const v = step(key), o = turn({ x: v.x, z: v.y }, -(p.rot ?? 0)); bent[pin] = leaning(bent[pin], o.x, o.y); }
      moved.set(i, { ...p, props: { ...p.props, legs: bent } });
    });
    const here = ep => ep?.kind === 'hole' && ep.board === b.id && inFront(ep.hole);
    if (stuck) { for (const w of wires) for (const k of ['a', 'b']) if (here(w[k])) w[k] = { ...w[k], hole: otherFront(w[k].hole) }; continue; }
    for (const [i, p] of moved) parts[i] = p;
    for (const w of wires) bendsAlong(w, parts, ep => here(ep) && step(ep.hole));
  }
  return { ...state, parts: parts.map(p => (boards.some(b => b.id === p.id) ? { ...p, props: { ...p.props, rails: RAILS_NOW } } : p)), wires };
}
/** a leg moved x and z further, in its part's own space */
const leaning = (leg, x, z) => ({ ...leg, dx: Math.round(((leg?.dx ?? 0) + x) * 2) / 2, dz: Math.round(((leg?.dz ?? 0) + z) * 2) / 2 });
