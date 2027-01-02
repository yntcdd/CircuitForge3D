// How a breadboard and an LED look. The home page and the editor both draw them with this, so they always match.
// T is the three.js module. One unit is the distance between two breadboard holes.

/** how thick a breadboard is */
export const BOARD_THICK = 3.3;

/** a box whose edges are rounded to radius r: split a cube at its middle and push each corner out along a sphere */
export function roundedBoxGeometry(T, w, h, d, seg, r) {
  const n = seg * 2 + 1, geo = new T.BoxGeometry(1, 1, 1, n, n, n);
  const p = geo.attributes.position, q = geo.attributes.normal, v = new T.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)];
    v.normalize();
    q.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, s[0] * half[0] + v.x * r, s[1] * half[1] + v.y * r, s[2] * half[2] + v.z * r);
  }
  return geo;
}

// =================================================================== breadboard
export const RAIL_RED = '#cf3a28', RAIL_BLUE = '#2b5bbd';

/** what is printed on a breadboard w by d: its holes [{ key, x, z }], the letters of its rows, the numbers of its columns, and the rails. mid: the x of its middle */
export function boardPrint({ w, d, mid = 0, holes }) {
  const inner = holes.filter(h => Math.abs(h.z) < 7), xs = [...new Set(inner.map(h => h.x - mid))].sort((a, b) => a - b), end = xs.at(-1) + .92;
  const print = { w: w - .4, d: d - .4, holes: holes.map(h => [h.x - mid, h.z]), letters: [...new Map(inner.map(h => [h.key[0], h.z]))].flatMap(([r, z]) => [[r, -end, z], [r, end, z]]) };
  if (inner.length === holes.length) return print;                                   // a mini board has no rails
  const count = xs.length;                                                           // a half board has every number, a full one every fifth, as real ones do
  print.numbers = xs.map((x, i) => [i + 1, x]).filter(([n]) => count <= 30 || n === 1 || n % 5 === 0).flatMap(([n, x]) => [[n, x, -6.2], [n, x, 6.2]]);
  print.grooves = [-6.68, 6.68];
  // from the front to the back: +, -, a to e, f to j, +, -. Each line runs on the outside of its pair of rails
  const rails = [['+', 8.5, 9.07], ['−', 7.5, 6.95], ['+', -7.5, -6.95], ['−', -8.5, -9.07]].map(([sign, z, line]) => [sign, z, line, sign === '+' ? RAIL_RED : RAIL_BLUE]);
  print.lines = rails.map(([, , line, color]) => [line, color, end - .62]);
  print.letters.push(...rails.flatMap(([sign, z, line, color]) => [-end, end].map(x => [sign, x, z + (line - z) * .4, color])));
  return print;
}

/**
 * The printed top of a breadboard, w by d units, its middle at 0,0.
 * holes: [x, z] · numbers and letters: [text, x, z] · lines: [z, color, half length] · grooves: z
 */
export function boardTexture(T, { w, d, holes, numbers = [], letters = [], lines = [], grooves = [], U = 88 }) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * U); c.height = Math.round(d * U);
  const g = c.getContext('2d'), X = x => (x + w / 2) * U, Y = z => (z + d / 2) * U, px = U / 88;
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#dcdcd6'; g.fillRect(0, Y(-.55), c.width, 1.1 * U);                 // the channel in the middle
  g.fillStyle = '#c4c4bd'; g.fillRect(0, Y(-.55), c.width, .14 * U);
  g.fillStyle = '#e2e2dc'; for (const z of grooves) g.fillRect(0, Y(z) - 3 * px, c.width, 6 * px);
  for (const [z, color, half] of lines) { g.fillStyle = color; g.fillRect(X(-half), Y(z) - 4 * px, 2 * half * U, 8 * px); }
  const s = .44 * U, rim = 5 * px;
  for (const [x, z] of holes) {
    const l = X(x) - s / 2, t = Y(z) - s / 2;
    g.fillStyle = '#d3d3cc'; g.fillRect(l - rim, t - rim, s + 2 * rim, s + 2 * rim);
    g.fillStyle = '#2c2d2d'; g.fillRect(l, t, s, s);
    g.fillStyle = '#0f1010'; g.fillRect(l, t, s, s * .4);
  }
  // everything is printed a quarter turn round, to be read with column 1 at the top
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, x, z, color = '#5d5f5d'] of [...numbers, ...letters]) {
    g.save(); g.translate(X(x), Y(z)); g.rotate(-Math.PI / 2); g.fillStyle = color;
    const l = .62 * U, t = .13 * U;                                                 // the signs of the rails are thick bars, so they can be read from far away
    if (text === '+' || text === '−') { g.fillRect(-l / 2, -t / 2, l, t); if (text === '+') g.fillRect(-t / 2, -l / 2, t, l); }
    else { g.font = `500 ${(typeof text === 'number' ? .5 : .62) * U}px sans-serif`; g.fillText(text, 0, .03 * U); }
    g.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

/** the white block and its printed top; the top lies at `top`. Returns [body, face] */
export function boardMeshes(T, { w, d, top = 0, map }) {
  const body = new T.Mesh(roundedBoxGeometry(T, w, BOARD_THICK - .02, d, 3, .25), new T.MeshStandardMaterial({ color: '#f7f7f4', roughness: .6 }));
  body.position.y = top - .02 - (BOARD_THICK - .02) / 2;
  const face = new T.Mesh(new T.PlaneGeometry(w - .4, d - .4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#fff', roughness: .65, map }));
  face.position.y = top;
  body.castShadow = body.receiveShadow = face.receiveShadow = true;
  return [body, face];
}
/**
 * The connectors around a breadboard: tabs in front and on the right, and behind and on the left the slots that the tabs of the next board slide into.
 * They stand outside the w by d of the block, so boards still lie edge to edge. Returns [tabs, slots]
 */
export function boardEdges(T, { w, d, top = 0 }) {
  const long = w > 24 ? [-.31, 0, .31] : [-.25, .25], short = d > 15 ? [-.25, .25] : [0], bottom = top - BOARD_THICK;
  // a: along the edge, o: out of it
  const cut = (points, turn) => new T.Shape(points.map(([a, o]) => new T.Vector2(...turn(a, o))));
  const make = (points, front, side, low, high, look) => {
    const shapes = [...long.map(k => cut(points, (a, o) => front(k * w + a, d / 2 + o))), ...short.map(k => cut(points, (a, o) => side(k * d + a, w / 2 + o)))];
    const m = new T.Mesh(new T.ExtrudeGeometry(shapes, { depth: high - low, bevelEnabled: false }).rotateX(-Math.PI / 2), new T.MeshStandardMaterial(look));
    m.position.y = bottom + low; m.receiveShadow = true;
    return m;
  };
  const tabs = make([[-.36, -.1], [.36, -.1], [.36, 0], [.6, .34], [-.6, .34], [-.36, 0]], (a, o) => [a, -o], (a, o) => [o, -a], .05, 2.35, { color: '#f7f7f4', roughness: .6 });
  const slots = make([[-.46, -.2], [.46, -.2], [.46, .006], [-.46, .006]], (a, o) => [a, o], (a, o) => [-o, -a], .25, 2.45, { color: '#55554f', roughness: .9 });
  tabs.castShadow = true;
  return [tabs, slots];
}

// =================================================================== LED
/** how high the underside of an LED sits above the board */
export const LED_BASE = 1.9;
const R = .97, RIM = 1.18, FLAT = 1.0;

/** the plastic: a dome on a rim, with the rim cut flat on the cathode's side (-x) */
export function ledLens(T) {
  const at = LED_BASE - 1.3, shape = [[0, 1.3], [1.14, 1.3], [RIM, 1.36], [RIM, 1.58], [1.12, 1.64], [1, 1.66], [R, 3.3]];
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; shape.push([R * Math.cos(a), 3.3 + R * Math.sin(a)]); }
  const geo = new T.LatheGeometry(shape.map(([r, y]) => new T.Vector2(Math.max(r, 0), y + at)), 48), p = geo.attributes.position, q = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) if (p.getX(i) < -FLAT) { p.setX(i, -FLAT); if (Math.abs(q.getY(i)) < .7) q.setXYZ(i, -1, 0, 0); }
  geo.computeBoundingBox();
  return geo;
}
/** clear coloured plastic you can look into */
export const ledPlastic = (T, color) => new T.MeshPhysicalMaterial({ color, roughness: .07, transparent: true, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .9 });
/** inside it: the wide post with the cup that holds the chip on the cathode's side, and the thin one its wire goes to */
export function ledInside(T, steel) {
  const up = LED_BASE - 1.3, part = (geo, x, y) => { const m = new T.Mesh(geo, steel); m.position.set(x, y + up, 0); m.receiveShadow = true; return m; };
  return [part(new T.CylinderGeometry(.36, .2, .34, 20), -.16, 2.62), part(new T.BoxGeometry(.3, 1, .14), -.22, 1.95), part(new T.BoxGeometry(.13, 1.2, .14), .34, 2.05)];
}

// ---- legs
/**
 * Every leg of an LED: x is the hole it stands in when it is not moved, root where it leaves the plastic, long how much wire there is
 * from the plastic to the tip (so how far it can reach), and loose how low its tip hangs when it is in no hole. The anode is the longer one.
 */
const PAIR = { anode: { x: .5, root: .5, long: 6.9, loose: -1.2 }, cathode: { x: -.5, root: -.5, long: 5.8, loose: -.3 } };
export const LED_LEGS = {
  led: PAIR, irled: PAIR, photodiode: PAIR,
  rgbled: { g: { x: -1.5, root: -.95, long: 5.8, loose: -.3 }, k: { x: -.5, root: -.5, long: 6.9, loose: -1.2 }, r: { x: .5, root: .5, long: 5.8, loose: -.3 }, b: { x: 1.5, root: .95, long: 5.8, loose: -.3 } },
};
/** other parts with wire legs: y is how high the leg leaves the body; root is given where it comes out sideways, like on a resistor */
export const WIRE_LEGS = {
  resistor: { y: 1.15, root: 1 }, diode: { y: 1, root: .9 }, zener: { y: 1, root: .8 }, schottky: { y: 1, root: .9 },
  capacitor: { y: .5 }, ceramic: { y: 1.3 }, inductor: { y: .5 }, ldr: { y: 1.3 }, thermistor: { y: 1.5 }, crystal: { y: .5 },
  npn: { y: 1 }, pnp: { y: 1 }, mosfet: { y: 1 }, ds18b20: { y: 1 }, regulator: { y: 1.35 }, lm317: { y: 1.35 }, buzzer: { y: .15 }, abuzzer: { y: .25 },
};
/** the legs of such a part, from where its pins are */
export function wireLegs(type, pins, loose) {
  const { y, root } = WIRE_LEGS[type], legs = {};
  for (const [pin, x] of Object.entries(pins)) {
    const leg = legs[pin] = { x, root: root ? Math.sign(x) * root : x, y, side: !!root, loose, long: 0 };
    leg.long = measure(route(leg, x, 0)) + 3.4;
  }
  return LED_LEGS[type] = legs;
}
/** below: how far the model reaches under the board. Give a part with wire legs a leg of its own for every pin, in place of the ones drawn in the model */
export function drawLegs(T, type, scene, below = 0) {
  const pins = {}, v = new T.Vector3();
  let steel = null;
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.userData.pin) pins[o.userData.pin] = +o.getWorldPosition(v).x.toFixed(2); });
  scene.traverse(o => {
    if (!o.isMesh || o.material.name !== 'Tin') return;
    steel = o.material;
    // the pieces of this metal that reach down to the pins are the old legs
    const g = o.geometry, pos = g.attributes.position, idx = g.index ? [...g.index.array] : [...Array(pos.count).keys()], up = new Map(), at = [];
    const find = a => { while (up.get(a) !== a) a = up.get(a); return a; };
    for (let i = 0; i < pos.count; i++) { at[i] = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(n => n.toFixed(3)).join(); if (!up.has(at[i])) up.set(at[i], at[i]); }
    for (let i = 0; i < idx.length; i += 3) for (const k of [1, 2]) { const a = find(at[idx[i]]), z = find(at[idx[i + k]]); if (a !== z) up.set(a, z); }
    const low = new Map();
    for (let i = 0; i < pos.count; i++) { const k = find(at[i]); low.set(k, Math.min(low.get(k) ?? Infinity, v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).y)); }
    const keep = [];
    for (let i = 0; i < idx.length; i += 3) if (low.get(find(at[idx[i]])) > 0.05) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    g.setIndex(keep);
  });
  for (const [pin, leg] of Object.entries(wireLegs(type, pins, -below))) {
    const m = new T.Mesh(legGeometry(T, legPoints(leg, { inBoard: false })), steel);
    m.userData.leg = pin;
    scene.add(m);
  }
}
const KNEE = .45, DEEP = -.6;                                  // where a leg turns straight down above its hole, and how far it goes in
const measure = pts => { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])); return n; };
const baseOf = leg => leg.y ?? LED_BASE, kneeOf = leg => (baseOf(leg) >= 1 ? KNEE : Math.max(.1, baseOf(leg) * .45));
const route = (leg, x, z, bend) => { const y = baseOf(leg), k = kneeOf(leg); return [[leg.root, leg.side ? y : y + .1, 0], bend ?? (leg.side ? [x, y, z] : [leg.root, Math.max(k, y - .35), 0]), [x, k, z], [x, DEEP, z]]; };
/** the point halfway along a leg that is not bent */
export const legHalf = (leg, x, z) => (leg.side ? [x, leg.y, z] : [(leg.root + x) / 2, baseOf(leg) >= 1.2 ? 1 : (baseOf(leg) + kneeOf(leg)) / 2, z / 2]);

/** is there enough wire for this leg to stand at x,z, going by way of `bend`? */
export const legFits = (leg, x, z, bend) => measure(route(leg, x, z, bend)) <= leg.long + 1e-6;

/** the bend closest to the one asked for that the leg is long enough for; null when it cannot even reach x,z straight */
export function legBend(leg, x, z, [bx, by, bz]) {
  const y = baseOf(leg), k = kneeOf(leg), want = [bx, Math.max(Math.min(.25, k), Math.min(leg.side ? y + .9 : Math.max(k, y - .1), by)), bz];
  if (legFits(leg, x, z, want)) return want;
  const near = [(leg.root + x) / 2, (y + k) / 2, z / 2];
  if (!legFits(leg, x, z, near)) return null;
  let lo = 0, hi = 1;
  const at = k => near.map((v, i) => v + (want[i] - v) * k);
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (legFits(leg, x, z, at(m))) lo = m; else hi = m; }
  return at(lo);
}

/** The points a leg runs through. It is straight until someone moves or bends it; out of the board you see which one is longer. */
export function legPoints(leg, { x = leg.x, z = 0, bend = null, inBoard = true } = {}) {
  const pts = route(leg, x, z, bend);
  if (!inBoard) pts[3][1] = leg.loose;
  return !bend && !z && x === leg.root ? [pts[0], pts[3]] : pts;
}

/** a bent steel leg through these points, with rounded corners */
export function legGeometry(T, points) {
  const pts = points.map(p => new T.Vector3(...p)), path = new T.CurvePath();
  let cur = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), r = Math.min(.24, a.length() * .45, b.length() * .45);
    if (a.length() < 1e-4 || b.length() < 1e-4) continue;
    a.setLength(r).add(p); b.setLength(r).add(p);
    if (cur.distanceTo(a) > 1e-5) path.add(new T.LineCurve3(cur, a));
    path.add(new T.QuadraticBezierCurve3(a, p, b));
    cur = b;
  }
  path.add(new T.LineCurve3(cur, pts[pts.length - 1]));
  return new T.TubeGeometry(path, pts.length > 2 ? 64 : 1, .09, 8, false);
}

/**
 * The red and the black lead of the 9 V battery: root is where each comes out of the cap, tip where it ends when nobody has moved it.
 * All in the battery's own space; the cap is at x 0 and the battery itself lies behind it, on the side of the lower x.
 */
export const LEADS = { pos: { root: [.5, 5.45, 3.9], tip: [4.507, 7.549, -5.75], metal: 'Lead_Red' }, neg: { root: [.5, 5.45, 6.1], tip: [4.507, 7.549, -3.85], metal: 'Lead_Black' } };
const LEAD_LONG = 18, LEAD_WAY = [.9594, .2822], LEAD_LOW = .35;      // how far a tip can reach, the way it points when it is not moved, and its height on the table
/** the closest place to [x, y, z] that a lead can reach without going through the battery */
export function leadReach({ root }, [x, y, z]) {
  if (x < 1 && x > -19 && z > -1 && z < 11) y = Math.max(y, 7.4);
  const d = [x - root[0], y - root[1], z - root[2]], far = Math.hypot(...d), k = far > LEAD_LONG ? LEAD_LONG / far : 1;
  return d.map((v, i) => +(root[i] + v * k).toFixed(2));
}
/** the curve of a lead that ends at `tip`: { curve, way }, way being the direction it points in there */
export function leadCurve(T, { root, tip: home }, tip = home) {
  const a = new T.Vector3(...root), d = new T.Vector3(...tip), h = new T.Vector3(...home), moved = Math.min(1, d.distanceTo(h) / 2);
  // it turns along with the tip, as seen from above; right above the cap there is no way to turn
  const flat = Math.hypot(d.x - a.x, d.z - a.z), turn = flat < .5 ? 0 : Math.atan2(d.z - a.z, d.x - a.x) - Math.atan2(h.z - a.z, h.x - a.x);
  const spin = v => v.applyAxisAngle(new T.Vector3(0, 1, 0), -turn), k = T.MathUtils.clamp(d.distanceTo(a) / h.distanceTo(a), .35, 1.3);
  const way = spin(new T.Vector3(LEAD_WAY[0], LEAD_WAY[1], 0));
  const b = a.clone().add(new T.Vector3(0, 4.6 * (moved ? Math.max(k, .5) : 1), 0)).add(spin(new T.Vector3(0, 0, -1.2)));
  const c = d.clone().addScaledVector(way, -4.2 * k).add(spin(new T.Vector3(0, 0, 1.5 * k))); c.y = Math.max(c.y + .9, LEAD_LOW);
  if (d.x < 0) { const over = Math.min(1, -d.x / 3); b.y += 3 * over; c.y = Math.max(c.y, 7.4 + 3 * over); }      // over the battery, not through it
  return { curve: new T.CubicBezierCurve3(a, b, c, d), way };
}
/** a lead with a closed end */
export function leadGeometry(T, curve) {
  const R = 12, g = new T.TubeGeometry(curve, 40, .24, R, false), pos = [...g.attributes.position.array], nor = [...g.attributes.normal.array], uv = [...g.attributes.uv.array], idx = [...g.index.array];
  const end = curve.getPoint(1), out = curve.getTangent(1), mid = pos.length / 3, last = mid - R - 1;
  for (const p of [end, ...Array.from({ length: R + 1 }, (_, i) => new T.Vector3().fromBufferAttribute(g.attributes.position, last + i))]) { pos.push(p.x, p.y, p.z); nor.push(out.x, out.y, out.z); uv.push(0, 0); }
  for (let i = 0; i < R; i++) idx.push(mid, mid + 1 + i, mid + 2 + i, mid, mid + 2 + i, mid + 1 + i);      // both ways round, so it shows from either side
  const made = new T.BufferGeometry();
  made.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); made.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); made.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); made.setIndex(idx);
  g.dispose();
  return made;
}
