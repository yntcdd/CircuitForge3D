// Where every pin and breadboard hole is, measured from the 3D models.
// The schematic needs this to know which legs are plugged into which strip.

let GEOM = { pins: {}, boxes: {}, holes: new Map() };

/** pins: { type: { pin: {x, z} } }, boxes: { type: {minX, maxX, minZ, maxZ} }, holes: Map(key -> {x, z, group}) */
export function initGeom(geom) { GEOM = geom; }

export const pinsOf = type => GEOM.pins[type] ?? {};
export const holesOf = () => GEOM.holes;
export const holeInfo = key => GEOM.holes.get(key);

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
export function holeNear(board, p, tol = 0.3) {
  const local = turn({ x: p.x - board.x, z: p.y - board.z }, -(board.rot ?? 0));   // turn() answers in x/y
  let best = null, bestD = tol;
  for (const [key, h] of GEOM.holes) {
    const d = Math.hypot(local.x - h.x, local.y - h.z);
    if (d < bestD) { best = key; bestD = d; }
  }
  return best;
}
