// The robot itself: a small, friendly cartoon robot with flat colours and a dark outline, or a drone with the same face and hands. It is used by the "Animate with robot" screen
// (robot.js) and on the home page, where it walks down with the reader (landing/js/walker.js).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { clamp, lerp } = THREE.MathUtils;
export const S = 0.66;              // its size: its own measures below are 16 high
export const R = 5.8 * S;           // from the middle of the robot to where its hands work
export const TALL = 16.6 * S;       // from its soles to the ball on its antenna

/** a box with round edges, already moved to its place */
export function box(w, h, d, x = 0, y = 0, z = 0, r = 0.3) {
  r = Math.min(r, w / 2, h / 2, d / 2) * 0.999;
  const N = r > 0.8 ? 13 : 5, half = [w / 2, h / 2, d / 2], v = V(), c = V();      // large round corners need more steps
  const g = new THREE.BoxGeometry(w, h, d, N, N, N), p = g.attributes.position, n = g.attributes.normal, m = (N - 1) / 2;
  const at = (a, H) => { const k = Math.round((a / H + 1) * N / 2); return k <= m ? -H + r * (1 - Math.cos(k / m * Math.PI / 2)) : H - r * (1 - Math.cos((N - k) / m * Math.PI / 2)); };
  for (let i = 0; i < p.count; i++) {
    v.set(at(p.getX(i), half[0]), at(p.getY(i), half[1]), at(p.getZ(i), half[2]));
    c.set(clamp(v.x, r - half[0], half[0] - r), clamp(v.y, r - half[1], half[1] - r), clamp(v.z, r - half[2], half[2] - r));
    v.sub(c);
    if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    v.multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g.translate(x, y, z);
}
/** a cylinder standing up, or lying along x or z */
export function rod(r, h, x = 0, y = 0, z = 0, along = 'y', r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, h, 28);
  if (along === 'x') g.rotateZ(Math.PI / 2);
  if (along === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}
/** a plate that faces z, w wide, h high and deep thick, with round corners of radius r */
function plate(w, h, r, deep, x, y, z, bevel = 0) {
  const s = new THREE.Shape(), a = w / 2 - bevel, b = h / 2 - bevel; r = Math.min(r, w / 2, h / 2) * 0.999 - bevel;
  s.absarc(a - r, -b + r, r, -Math.PI / 2, 0).absarc(a - r, b - r, r, 0, Math.PI / 2).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: deep - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
  return toCreasedNormals(g, 0.7).translate(x, y, z - deep + bevel);
}
const ball = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 26, 18).translate(x, y, z);
/** a limb with round ends from y0 down to y1 */
const limb = (r, y0, y1, x = 0, z = 0) => new THREE.CapsuleGeometry(r, y0 - y1 - 2 * r, 8, 22).translate(x, (y0 + y1) / 2, z);

const HIP = 5.2, LEG = 2.6, UPPER = 3.3, FORE = 3.1, LONG = UPPER + FORE - 0.05;
const GRIP = [V(0, -0.72, 1.98), V(0, -0.42, 1.5)];     // where a hand grips, from its wrist: between the fingertips, or flat against its palm

/** the kinds there are, by the name people see */
export const KINDS = { robot: 'Robot', drone: 'Drone' };
const ROTORS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

/** builds the robot (kind: 'robot', on two legs, or 'drone', which flies); stand() puts it in any position. dispose() frees it */
export function createFigure(kind = 'robot') {
  const drone = kind === 'drone';
  const trash = [], keep = o => { trash.push(o); return o; };
  const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // three even tones, as in a drawing
  const tones = keep(new THREE.DataTexture(new Uint8Array([186, 232, 255]), 3, 1, THREE.RedFormat)); tones.needsUpdate = true;
  const toon = color => keep(new THREE.MeshToonMaterial({ color, gradientMap: tones })), flat = color => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const M = { white: toon('#ffffff'), trim: toon('#ffc928'), silver: toon('#cdd3da'), yellow: toon('#ffcf33'), ink: toon('#2b3036'), face: flat('#16202e'), live: flat('#ffd84d'), cheek: flat('#ff8296'), blur: keep(new THREE.MeshBasicMaterial({ color: '#aab4be', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })) };
  // the logo of the site glows on a dark plate: the sign itself in full colour, and a soft light around it
  const glowDots = new Uint8Array(64 * 64 * 4); for (let i = 0; i < 4096; i++) { const d = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 31.5; glowDots.set([255, 255, 255, 255 * Math.max(0, 1 - d) ** 1.7], i * 4); }
  const glowMap = keep(new THREE.DataTexture(glowDots, 64, 64)); glowMap.magFilter = THREE.LinearFilter; glowMap.needsUpdate = true;
  M.logo = flat('#ffe169'); M.glow = keep(new THREE.MeshBasicMaterial({ color: '#ffb300', map: glowMap, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
  M.white.emissive.set('#26262a'); M.yellow.emissive.set('#2a1c00');
  // silver with yellow by day, and by night yellow (the robot) or white (the drone) with graphite: see night()
  const skin = M.silver, dot = keep(M.white.clone());
  const line = flat('#15181c'); line.side = THREE.BackSide;
  const add = (parent, mat, ...shapes) => shapes.forEach(s => parent.add(new THREE.Mesh(s, mat)));

  /** the logo, an arch on two feet, w wide, on a plate that faces z (or the other way: back) */
  function badge(parent, w, x, y, z, back = false) {
    const k = w / 32, turn = g => (back ? g.rotateY(Math.PI) : g).translate(x, y, z), rect = (cx, cy, rw, rh) => new THREE.PlaneGeometry(rw * k, rh * k).translate(cx * k, cy * k, 0);
    const arch = new THREE.RingGeometry(7.5 * k, 12.5 * k, 32, 1, 0, Math.PI).translate(0, 2 * k, 0);
    add(parent, M.face, turn(plate(w * 1.34, w * 1.16, w * 0.3, 0.3, 0, 0, 0, 0.05)));
    add(parent, M.glow, turn(new THREE.PlaneGeometry(w * 1.9, w * 1.75).translate(0, 0, 0.03)));
    add(parent, M.logo, ...[arch, rect(-10, -1.75, 5, 7.5), rect(10, -1.75, 5, 7.5), rect(-10, -7.5, 12, 9), rect(10, -7.5, 12, 9)].map(g => turn(g.translate(0, 0, 0.06))));
  }

  const duck = new THREE.Group(); duck.scale.setScalar(S);
  const body = node(duck), head = node(duck), neck = node(duck);
  const rotors = [];
  if (drone) {
    // four booms from its top, each with a motor and a rotor; two skids to land on
    for (const [sx, sz] of ROTORS) {
      const x = sx * 5.3, z = sz * 3.7 - 0.2, long = Math.hypot(x, z);
      add(body, M.ink, box(long, 0.62, 0.85, long / 2, 0, 0, 0.3).rotateY(-Math.atan2(z, x)).translate(0, 3.5, 0));
      add(body, M.trim, rod(0.95, 1.5, x, 3.75, z)); add(body, M.yellow, rod(0.42, 0.5, x, 4.7, z));
      const r = node(body, x, 4.85, z);
      add(r, M.ink, ...[0, 1].map(k => box(3, 0.12, 0.5, k ? -1.5 : 1.5, 0, 0, 0.06).rotateX(k ? -0.18 : 0.18)));
      add(r, M.blur, new THREE.CircleGeometry(3.05, 36).rotateX(-Math.PI / 2));
      rotors.push({ r, way: sx * sz });
    }
    // the logo hangs under its face and looks forward; another one is on its back
    add(body, skin, box(3, 2.3, 1.7, 0, -0.55, 0.75, 0.6)); badge(body, 1.5, 0, -0.6, 1.66); badge(head, 1.9, 0, 2.4, -2.5, true);
    for (const side of [-1, 1]) {
      add(body, M.ink, new THREE.CapsuleGeometry(0.28, 4.4, 6, 14).rotateX(Math.PI / 2).translate(side * 2, -1.5, -0.2));
      add(body, M.trim, ...[-1.4, 1].map(z => rod(0.22, 1.7, side * 2, -0.7, z)), ball(0.8, side * 2.5, 0.4, 0.5));
    }
  } else {
    add(body, M.trim, box(3.3, 1.7, 2.6, 0, 0.35, 0, 0.8));
    add(body, skin, box(4.5, 3.8, 3.5, 0, 2.45, 0, 1.45));
    badge(body, 1.75, 0, 2.45, 1.84);
    add(body, M.trim, box(2.8, 2.5, 1.2, 0, 2.6, -1.95, 0.5)); badge(body, 1.5, 0, 2.65, -2.62, true);
    for (const side of [-1, 1]) add(body, M.trim, ball(0.88, side * 2.45, 3.45, 0));
  }

  const legs = drone ? [] : [-1, 1].map(side => {
    const hip = node(duck), knee = node(hip, 0, -LEG, 0), foot = node(duck);
    add(hip, skin, limb(0.62, 0.4, -LEG));
    add(knee, M.ink, ball(0.6)); add(knee, skin, limb(0.58, -0.35, -LEG));
    add(foot, M.trim, box(1.95, 1.35, 2.9, 0, 0.85, 0.4, 0.62)); add(foot, M.ink, box(2.1, 0.42, 3.1, 0, 0.21, 0.42, 0.2));
    return { side, hip, knee, foot };
  });

  if (!drone) add(neck, M.ink, rod(0.62, 1.4));
  add(head, skin, box(5.5, 4.3, 4.5, 0, 2.4, 0, 1.45));
  add(head, M.face, plate(4.35, 2.95, 1.2, 1, 0, 2.35, 2.36, 0.1));
  for (const side of [-1, 1]) { add(head, M.trim, rod(0.98, 0.75, side * 2.85, 2.35, 0, 'x')); add(head, dot, rod(0.5, 0.9, side * 2.87, 2.35, 0, 'x')); }
  add(head, M.ink, rod(0.13, 1.2, 0, 4.95, 0)); add(head, drone ? M.yellow : M.trim, ball(0.46, 0, 5.75, 0));
  add(head, M.cheek, ...[-1, 1].map(k => plate(0.62, 0.34, 0.17, 0.04, k * 1.62, 1.72, 2.4)));
  const eyes = node(head, 0, 2.62, 0), shout = node(head), glad = node(head, 0, 2.5, 0), mouth = node(head);
  add(eyes, M.live, ...[-1, 1].map(k => plate(0.62, 1.12, 0.31, 0.04, k * 0.95, 0, 2.4)));
  add(glad, M.live, ...[-1, 1].map(k => new THREE.TorusGeometry(0.4, 0.13, 8, 22, Math.PI).translate(k * 0.95, 0, 2.38)));
  add(shout, M.live, plate(0.9, 0.95, 0.44, 0.04, 0, 1.5, 2.4));
  shout.visible = false;
  add(mouth, M.live, new THREE.TorusGeometry(0.42, 0.09, 8, 22, Math.PI).rotateZ(Math.PI).translate(0, 1.78, 2.38));

  // arms, each with a mitten of three fingers and a thumb. A hand points along z, its back is up (y), and it grips in front of its palm
  const arms = [-1, 1].map(side => {
    const upper = node(duck), fore = node(duck), hand = node(duck);
    add(upper, skin, limb(0.52, 0.3, -UPPER));
    add(fore, M.ink, ball(0.54)); add(fore, skin, limb(0.54, -0.3, -FORE + 0.1)); add(fore, M.trim, rod(0.72, 0.6, 0, -FORE + 0.55, 0));
    add(hand, M.trim, box(1.65, 0.85, 1.5, 0, 0, 0.78, 0.4));
    const finger = (parent, x, y, z, a, b, w) => {
      const one = node(parent, x, y, z), two = node(one, 0, 0, a);
      one.userData.line = two.userData.line = 0.075;
      add(one, M.trim, box(w, w * 0.95, a + w * 0.7, 0, 0, a / 2, w * 0.45)); add(two, M.trim, box(w * 0.96, w * 0.9, b + w * 0.4, 0, 0, b / 2 - w * 0.1, w * 0.42));
      return [one, two];
    };
    const fingers = [-0.52, 0, 0.52].map((x, i) => finger(hand, x, 0, 1.36, i === 1 ? 0.7 : 0.62, 0.56, 0.48));
    const thumb = finger(hand, -side * 0.25, -0.38, 0.55, 0.75, 0.62, 0.48);
    return { side, upper, fore, hand, fingers, thumb, grip: V(), dir: V(), back: V() };
  });
  arms[0].hand.name = 'robot-hand';

  /** the outline: the same shapes once more, a little fatter and seen from the inside */
  function outline(shapes, by) {
    const g = mergeGeometries(shapes.map(s => { const c = new THREE.BufferGeometry(); c.setAttribute('position', s.attributes.position.clone()); c.setAttribute('normal', s.attributes.normal.clone()); return c; }));
    const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = V()); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); }
    sum.forEach(s => s.normalize().multiplyScalar(by));
    const keys = Array.from({ length: p.count }, (_, i) => key(i));
    keys.forEach((k, i) => { const s = sum.get(k); p.setXYZ(i, p.getX(i) + s.x, p.getY(i) + s.y, p.getZ(i) + s.z); });
    return g;
  }
  // what moves together and looks the same is drawn as one
  const joints = []; duck.traverse(o => { if (o.isGroup) joints.push(o); });
  for (const g of joints) {
    const by = new Map(), solid = [], light = m => [M.live, M.cheek, M.blur, M.logo, M.glow].includes(m);
    for (const c of g.children) if (c.isMesh) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c.geometry.index ? c.geometry.toNonIndexed() : c.geometry); }
    g.remove(...g.children.filter(c => c.isMesh));
    for (const [mat, list] of by) {
      if (!light(mat)) solid.push(...list);
      const m = new THREE.Mesh(keep(mergeGeometries(list)), mat); m.castShadow = !light(mat); g.add(m);
    }
    if (solid.length) g.add(new THREE.Mesh(keep(outline(solid, g.userData.line ?? 0.12)), line));
  }

  const spin = (v, a) => v.applyAxisAngle(UP, a);
  const neckA = V(), neckB = V(), A = V(), B = V(), C = V(), elbow = V(), wrist = V(), shoulder = V(), hinge = V(), basis = new THREE.Matrix4();
  /** turn o so that its y runs along up and its x stays near side */
  const aim = (o, up, side) => { B.copy(up).normalize(); A.copy(side).addScaledVector(B, -side.dot(B)).normalize(); C.crossVectors(A, B); o.quaternion.setFromRotationMatrix(basis.makeBasis(A, B, C)); };
  const swingDir = V(), swingBack = V(), rest = V(), NONE = [null, null], AHEAD = V(0, 0, 1), shift = V(), REACH = drone ? [2.5, 0.4, 0.5] : [2.95, 3.45, 0];
  /**
   * x, y, z: where its feet are; az: where it looks; phase, stride (0 to 1), run (0 to 1), go: its steps, and their direction as seen by itself;
   * hands: how high its hands work, reach: 0 swinging along, 1 at work, held: how each hand holds, open: how far they are open;
   * fun: arms up for joy, wave: one hand says hello, tap: the same hand reaches up to press something in front of it,
   * sit: 1 is sitting on an edge at height y with its legs hanging down, tuck: 1 is rolled up in the air, crouch: 1 is deep in its knees,
   * flail: 1 is hanging in the air, its arms going round and its legs kicking, plunge: 1 makes that a fall, arms and legs flapping above it, real: seconds, for what moves by itself, flash: eyes wide open
   */
  function stand({ x = 0, y = 0, z = 0, az = 0, phase = 0, stride = 0, run = 0, go = AHEAD, hands = 6, reach = 0, held = NONE, open = 1, fun = 0, wave = 0, tap = 0, sit = 0, tuck = 0, crouch = 0, flail = 0, plunge = 0, real = 0, flash = 0 }) {
    duck.position.set(x, y, z); duck.rotation.y = az;
    // it bends its knees and its back for something low, and its back a little more when its arms do not reach
    const low = clamp((6.4 - hands) / 6, 0, 1.25) * reach, hover = drone && lerp(5.4 - 1.6 * crouch, Math.max(2.4, hands + 2.3), reach) + 0.16 * Math.sin(real * 3.1), hipY = drone ? hover - 3.05 : lerp(HIP - 0.25 - 1.55 * Math.min(1, low) - 1.5 * crouch - 0.3 * stride + 0.28 * stride * Math.abs(Math.sin(phase)), 0.6, sit), sideways = stride * 0.09 * Math.sin(phase);
    let lean = 0.62 * low + 0.2 * run * go.z + 0.55 * tuck + 0.25 * crouch + flail * (0.12 * Math.sin(real * 11) - 0.12 * plunge);
    if (drone) lean = 0.3 * run * go.z + 0.1 * stride * go.z + 0.035 * Math.sin(real * 2.3);          // it leans the way it flies
    const roll = drone ? -0.28 * run * go.x - 0.1 * stride * go.x + fun * 0.16 * Math.sin(real * 6) : -sideways;
    arms.forEach((arm, i) => {
      const { side, grip, dir, back } = arm, h = held[i], s = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * stride, hello = side > 0 ? wave : 0;
      // empty: the arms hang with bent elbows and swing along, and go up at the end
      swingDir.set(-side * 0.15, -0.35 + 0.5 * s * run, 0.9); swingBack.set(side * 0.9, 0.4, 0);
      rest.set(side * (3.5 - 0.3 * run), hipY + 0.5 + 0.8 * run + 0.5 * s, 1.5 + 1.9 * s * (0.5 + 0.5 * run));
      if (!h && reach) rest.lerp(A.set(side * 3.2, hipY + 1.7, 2.5), reach);
      if (sit) { rest.lerp(A.set(side * 1.75, hipY + 1.35, 1.5), sit); swingDir.lerp(A.set(-side * 0.1, -0.45, 1), sit); swingBack.lerp(A.set(side * 0.2, 1, 0.3), sit); }
      if (fun) { rest.lerp(A.set(side * (4.9 + 0.35 * Math.sin(real * 9)), hipY + 6.45 + 0.3 * Math.cos(real * 9), 0.9), fun); swingDir.lerp(A.set(side * 0.3, 1, 0.1), fun); swingBack.lerp(A.set(0, 0.1, -1), fun); }
      if (drone && fun) { rest.lerp(A.set(side * (4.3 + 0.4 * Math.sin(real * 9)), hipY + 2.6 + 0.9 * Math.sin(real * 9 + side), 3.4), fun); }      // below its rotors
      if (hello) { const w = Math.sin(real * 8); rest.lerp(A.set(5.2 + 0.5 * w, hipY + 5.65, 1.2), hello); swingDir.lerp(A.set(0.25 + 0.45 * w, 1, 0.1), hello); swingBack.lerp(A.set(0, 0.1, -1), hello); }
      if (side > 0 && tap) { rest.lerp(A.set(4, 10.5, 3), tap); swingDir.lerp(A.set(0, 0.75, 0.7), tap); swingBack.lerp(A.set(0, 0.7, -0.7), tap); }
      if (tuck) { rest.lerp(A.set(side * 2.1, hipY - 0.5, 3.4), tuck); swingDir.lerp(A.set(-side * 0.5, -0.7, 0.5), tuck); swingBack.lerp(A.set(side * 0.3, 0.5, 1), tuck); }
      if (flail) {
        // held up: both arms go round like the sails of a mill, not in step. Falling: they are blown up over its head and flap there
        const a = real * 15 + (side > 0 ? 0 : 2.2), f = Math.sin(real * 27 + side);
        A.set(side * (5.6 + 1.9 * Math.cos(a)), hipY + 3.9 + 4 * Math.sin(a), 1.2 + 1.3 * Math.cos(a)).lerp(B.set(side * (5.7 + 0.9 * f), hipY + 7.2 - 0.8 * f, 0.5), plunge);
        rest.lerp(A, flail); swingDir.lerp(B.set(A.x - side * 2.95, A.y - hipY - 3.45, A.z), flail); swingBack.lerp(B.set(0, 0.15, -1), flail);
      }
      const k = h ? reach : 0;
      arm.k = k; arm.flat = h ? h.flat * k : 0; arm.up = Math.max(fun, hello, flail);
      dir.copy(swingDir); back.copy(swingBack); grip.copy(rest);
      if (h) { dir.lerp(h.dir, k); back.lerp(h.back, k); }
      dir.normalize(); back.addScaledVector(dir, -back.dot(dir)).normalize();
      C.crossVectors(back, dir); basis.makeBasis(C, back, dir); arm.hand.quaternion.setFromRotationMatrix(basis);
      if (h) { A.copy(h.at).divideScalar(S); A.y += hands; A.z += R / S; B.copy(GRIP[h.flat]).applyQuaternion(arm.hand.quaternion); grip.lerp(A.sub(B), k); }       // from here on: where the wrist is
    });
    shift.set(0, 0, 0);
    const setBody = () => { if (drone) body.position.set(0, hover, 0).add(shift); else body.position.set(sideways * 2, hipY, -1.5 * Math.max(0, lean)); body.rotation.set(lean, 0, roll); body.updateMatrix(); };
    const shoulderAt = (i, out) => out.set(arms[i].side * REACH[0], REACH[1], REACH[2]).applyMatrix4(body.matrix);
    setBody();
    if (drone) for (let n = 0; n < 4; n++) arms.forEach((a, i) => { A.copy(a.grip).sub(shoulderAt(i, shoulder)); const miss = A.length() - LONG; if (miss > 0) { shift.addScaledVector(A.normalize(), miss); setBody(); } });      // it flies closer
    else for (let n = 0; n < 5; n++) { const miss = Math.max(...arms.map((a, i) => a.grip.distanceTo(shoulderAt(i, shoulder)) - LONG)); if (miss <= 0) break; lean += miss * 0.24; setBody(); }
    for (const { side, hip, knee, foot } of legs) {
      const p = phase + (side > 0 ? Math.PI : 0), s = Math.sin(p) * lerp(1.1, 2.1, run) * stride, lift = lerp(Math.max(0, Math.cos(p)) * lerp(0.7, 1.7, run) * stride, -2.95, sit) + 2.7 * tuck;
      foot.position.set(side * 1.3 + go.x * s * 0.6, lift, lerp(go.z * s - 0.1, 2.6 + 0.55 * Math.sin(real * 2.6 + side * 1.2), sit) + 1.7 * tuck); foot.rotation.x = lerp(lift * 0.3 * go.z, 0.12, sit);
      if (flail) {
        const q = real * lerp(17, 23, plunge) + (side > 0 ? Math.PI : 0);
        foot.position.lerp(A.set(side * lerp(1.5, 2.7, plunge), lerp(0.9 + 0.9 * Math.cos(q), 1.5 + 0.5 * Math.cos(q), plunge), lerp(0.2 + 2.3 * Math.sin(q), 1.1 + 1.1 * Math.sin(q), plunge)), flail);
        foot.rotation.x = lerp(foot.rotation.x, lerp(-0.5 * Math.sin(q), 0.5, plunge), flail);
      }
      const hz = body.position.z, dx = foot.position.x - side * 1.3, dy = hipY - (foot.position.y + 0.95), dz = foot.position.z - hz, d = Math.min(Math.hypot(dy, dz), LEG * 2 - 0.02), bend = Math.acos(d / (2 * LEG));
      hip.position.set(side * 1.3 + sideways * 2, hipY, hz);
      hip.rotation.set(-Math.atan2(dz, dy) - bend, 0, dx * 0.15); knee.rotation.x = 2 * bend;
    }
    arms.forEach((arm, i) => {
      const { side, upper, fore, hand, fingers, thumb, grip } = arm;
      shoulderAt(i, shoulder); wrist.copy(grip).sub(shoulder);
      const d = clamp(wrist.length(), 0.6, LONG); wrist.setLength(d);
      // the elbow points down, out and back
      const along = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), off = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
      A.copy(wrist).normalize(); B.set(side * (0.55 + 0.7 * arm.up), -0.7, -0.6); B.addScaledVector(A, -B.dot(A)).normalize();
      elbow.copy(shoulder).addScaledVector(A, along).addScaledVector(B, off);
      hinge.crossVectors(B, A).normalize(); wrist.add(shoulder);
      upper.position.copy(shoulder); fore.position.copy(elbow); hand.position.copy(wrist);
      neckA.copy(shoulder).sub(elbow); aim(upper, neckA, hinge); neckA.copy(elbow).sub(wrist); aim(fore, neckA, hinge);
      const o = Math.max(lerp(0.35, clamp(open / S / 3.2, 0, 1), arm.k), arm.up), f = arm.flat;
      for (const [one, two] of fingers) { one.rotation.x = lerp(0.42 - 0.72 * o, 0.05, f); two.rotation.x = lerp(0.85 - 0.75 * o, 0.15, f); }
      thumb[0].rotation.x = lerp(0.42 + 0.6 * o, -0.02, f); thumb[1].rotation.x = lerp(-0.3 - 0.2 * o, 0, f);
    });
    // the head sits on the neck and looks at the work
    neckA.set(0, 4.1, 0).applyMatrix4(body.matrix); head.position.copy(neckA); head.position.y += 0.35; head.position.z += 0.2 + 0.5 * lean;
    if (drone) { head.position.copy(body.position); for (const { r, way } of rotors) r.rotation.y = way * real * 31; }
    const down = clamp(Math.atan2(head.position.y + 2 - hands, R / S - head.position.z - 1.5), -0.2, 0.6) * reach;
    head.rotation.set(down * 0.8 + 0.45 * tuck + 0.06 * run - 0.1 * Math.max(fun, wave * 0.5), 0, fun * 0.12 * Math.sin(real * 5) + wave * 0.1 + sideways * 0.6 + flail * 0.16 * Math.sin(real * 13));
    if (drone) head.rotation.set(lean + down * 0.25, 0, roll);
    neckB.copy(head.position); neck.position.lerpVectors(neckA, neckB, 0.4); neck.rotation.x = lean * 0.6;
    M.glow.opacity = 0.62 + 0.25 * Math.sin(real * 2.4);                            // the logo glows softly brighter and dimmer
    // it blinks now and then, and its eyes smile when it is glad
    const beat = (real + 0.7) % 3.4, happy = fun > 0.5, scared = flail > 0.4 && !happy;
    eyes.visible = !happy; glad.visible = happy; shout.visible = scared; mouth.visible = !scared;
    shout.scale.y = 1 + 0.15 * Math.sin(real * 20); shout.position.y = 1.5 * (1 - shout.scale.y); eyes.scale.x = scared ? 1.25 : 1; eyes.scale.y = scared ? 1.25 : beat < 0.16 ? Math.max(0.08, Math.abs(beat / 0.08 - 1)) : 1 + 0.18 * flash;
  }
  /** the colours: silver and yellow on a light page; on a dark one graphite, and a light outline, as a dark one would not be seen there */
  function night(on) {
    line.color.set(on ? '#fff3cf' : '#15181c'); M.ink.color.set(on ? '#454d54' : '#2b3036');
    M.trim.color.set(on ? '#566069' : '#ffc928'); M.trim.emissive.set(on ? '#000000' : '#2a1c00');
    M.silver.color.set(on ? (drone ? '#ffffff' : '#ffcf33') : '#cdd3da'); M.silver.emissive.set(on ? (drone ? '#26262a' : '#2a1c00') : '#14161a');
    dot.color.set(on && drone ? '#ffcf33' : '#ffffff');
  }
  night(false);
  return { kind, duck, arms, stand, spin, night, dispose() { trash.forEach(o => o.dispose()); } };
}
