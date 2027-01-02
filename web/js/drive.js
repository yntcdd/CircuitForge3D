// Simulate: a car chassis drives where its wheels take it and a drone flies on the lift of its propellers. Only what is drawn moves: the
// circuit itself stays where it was built, so nothing of this is saved, and everything is back in its place when Simulate stops.
// The table ends at a border, as in a game: a red wall lights up where a vehicle touches it, and the vehicle stops there.
const TYRE = 4.72, TRACK = 17.8;              // the radius of a tyre, and how far apart left and right are
const CM = 0.254;                             // one step on the table is 2.54 mm
const CEILING = 70;                           // as high as a drone goes
const EYES = new Set(['hcsr04', 'us100']);    // these measure the way to what is in front of them

/** the border of the table: part of a red wall that follows the vehicle closest to it, and a red rim round the screen after a hit */
function createBorder({ THREE, scene, edge }) {
  const WIDE = 150, HIGH = 64, NEAR = 45, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const walls = [['x', -1], ['x', 1], ['z', -1], ['z', 1]].map(([axis, sign]) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { glow: { value: 0 }, wave: { value: 9 }, high: { value: 0 }, at: { value: 0 } },
      vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // six-sided cells, strongest where the vehicle is; after a hit a ring runs outwards
      fragmentShader: `varying vec2 p; uniform float glow, wave, high, at;
        float cell(vec2 q) { q = abs(q); return max(dot(q, vec2(0.5, 0.8660254)), q.x); }
        void main() {
          vec2 r = vec2(1.0, 1.7320508), q = (p + vec2(at, 0.0)) / 7.0, a = mod(q, r) - r * 0.5, b = mod(q - r * 0.5, r) - r * 0.5, c = dot(a, a) < dot(b, b) ? a : b;
          float line = smoothstep(0.42, 0.49, cell(c)), d = length(p - vec2(0.0, high)), near = exp(-d * d / 1700.0);
          float ring = exp(-pow((d - wave * 90.0) / 7.0, 2.0)) * max(0.0, 1.0 - wave), foot = exp(-p.y * 0.55) * exp(-p.x * p.x / 2200.0);
          float fade = (1.0 - smoothstep(0.7, 1.0, abs(p.x) / ${(WIDE / 2).toFixed(1)})) * (1.0 - smoothstep(0.7, 1.0, p.y / ${HIGH.toFixed(1)}));
          gl_FragColor = vec4(mix(vec3(0.85, 0.02, 0.03), vec3(1.0, 0.3, 0.22), line * near * 0.7), min(0.97, glow * fade * (near * (0.85 + 0.5 * line) + line * 0.25 + ring * 0.8 + foot * 0.8)));      // strong enough to be red in front of the white behind the table
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH).translate(0, HIGH / 2, 0), mat);
    if (axis === 'x') mesh.rotation.y = Math.PI / 2;
    mesh.visible = false; mesh.renderOrder = 5; mesh.userData.border = true;
    scene.add(mesh);
    return { axis, sign, mesh, u: mat.uniforms, hit: 0 };      // hit: seconds until a touch counts as a new one
  });
  const rim = document.createElement('div');
  rim.id = 'border-hit'; rim.setAttribute('aria-hidden', 'true');
  document.body.append(rim);
  let red = 0;
  return {
    /** list: [{ f: its space seen from above, x, y, z, touch: Set of 'x-1', 'x1', 'z-1', 'z1' and 'top' }] */
    tick(dt, list) {
      let pushed = false;
      for (const w of walls) {
        let glow = 0, who = null, hit = false;
        for (const c of list) {
          const gap = w.axis === 'x' ? (w.sign < 0 ? c.f.minX + edge : edge - c.f.maxX) : (w.sign < 0 ? c.f.minZ + edge : edge - c.f.maxZ), on = c.touch.has(w.axis + w.sign);
          const g = on ? 1 : 0.3 * Math.max(0, 1 - gap / NEAR);      // it shows faintly before it is reached
          if (g > glow) { glow = g; who = c; hit = on; }
        }
        if (hit && !w.hit) { w.u.wave.value = calm.matches ? 9 : 0; red = 1; }
        w.hit = hit ? 0.5 : Math.max(0, w.hit - dt); pushed ||= w.hit > 0.35;
        w.u.wave.value += dt * 1.6;
        w.u.glow.value += (glow - w.u.glow.value) * Math.min(1, dt * (glow > w.u.glow.value ? 14 : 3));
        w.mesh.visible = w.u.glow.value > 0.01;
        if (who) {
          const along = w.axis === 'x' ? who.z : who.x;
          w.mesh.position.set(w.axis === 'x' ? w.sign * edge : along, 0, w.axis === 'x' ? along : w.sign * edge);
          w.u.at.value = w.axis === 'x' ? -along : along; w.u.high.value = who.y + 4;      // the cells stand still while the lit part moves along
        }
      }
      const top = list.some(c => c.touch.has('top'));
      if (top && !this.top) red = 1;
      this.top = top;
      red = Math.max(pushed || top ? 0.45 : 0, red - dt * 1.3);
      const see = red.toFixed(2);
      if (rim.dataset.red !== see) { rim.dataset.red = see; rim.style.opacity = see; }
    },
    top: false,
    clear() { red = 0; this.top = false; rim.dataset.red = rim.style.opacity = 0; for (const w of walls) { w.mesh.visible = false; w.hit = 0; w.u.glow.value = 0; } },
  };
}

export function createDrive({ THREE, scene, parts, wires, boxOf, layoutOf, edge, camera, controls, toast }) {
  let cars = [], on = false, away = false;
  const border = createBorder({ THREE, scene, edge });
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), lean = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), euler = new THREE.Euler();

  /** the table space of a vehicle at x,z, turned by a */
  function space(c, x, z, a) {
    const s = Math.sin(a), k = Math.cos(a), b = c.box, out = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const [u, v] of [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]]) {
      const X = x + u * k + v * s, Z = z - u * s + v * k;
      out.minX = Math.min(out.minX, X); out.maxX = Math.max(out.maxX, X); out.minZ = Math.min(out.minZ, Z); out.maxZ = Math.max(out.maxZ, Z);
    }
    return out;
  }
  const meets = (f, g) => f.minX < g.maxX && f.maxX > g.minX && f.minZ < g.maxZ && f.maxZ > g.minZ;

  function start() {
    stop();
    on = true;
    const loose = [...parts.values()].filter(p => layoutOf(p.type) && !p.tip);
    for (const p of loose) {
      const kids = [...parts.values()].filter(q => q.deck === p.id), ids = new Set([p.id, ...kids.map(q => q.id)]);
      const mine = [], tied = [];
      for (const w of wires.values()) {
        const inside = [w.a, w.b].filter(e => e.kind === 'pin' && ids.has(e.part)).length;
        if (inside === 2) mine.push(w); else if (inside === 1) tied.push(w);
      }
      const g = p.group;
      cars.push({ p, kids, lines: mine, tied: tied.length > 0, fly: p.type === 'droneframe', box: boxOf(p), home: { at: g.position.clone(), turn: g.quaternion.clone(), a: g.rotation.y },
        x: g.position.x, y: g.position.y, z: g.position.z, a: g.rotation.y, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, spin: 0, touch: new Set() });
    }
    // what stands on the table, seen from above
    const riding = new Set(cars.flatMap(c => [c.p.id, ...c.kids.map(q => q.id)]));
    still = [...parts.values()].filter(p => !riding.has(p.id) && p.mount == null).map(p => {
      const b = new THREE.Box3().setFromObject(p.model);
      return { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, top: b.max.y };
    });
  }
  let still = [];

  function pose(c) {
    euler.set(c.roll, c.a, -c.pitch, 'YZX');
    c.p.group.position.set(c.x, c.y, c.z);
    c.p.group.quaternion.setFromEuler(euler);
    c.p.group.updateMatrixWorld(true);
    // its wires keep their shape and go with it
    c.move = new THREE.Matrix4().compose(c.p.group.position, c.p.group.quaternion, one).multiply(new THREE.Matrix4().compose(c.home.at, c.home.turn, one).invert());
    for (const w of c.lines) {
      w.ride = c.move;
      for (const o of [w.mesh, ...w.ends]) { o.matrixAutoUpdate = false; o.matrix.compose(o.position, o.quaternion, o.scale).premultiply(c.move); o.matrixWorldNeedsUpdate = true; }
    }
  }
  function park(c) {
    c.p.group.position.copy(c.home.at); c.p.group.quaternion.copy(c.home.turn); c.p.group.updateMatrixWorld(true);
    for (const w of c.lines) { w.ride = null; for (const o of [w.mesh, ...w.ends]) { o.matrixAutoUpdate = true; o.updateMatrix(); o.matrixWorldNeedsUpdate = true; } }
  }
  const there = c => parts.get(c.p.id) === c.p;

  /** do something with everything back where it was built, such as saving or drawing a wire */
  function home(fn) {
    if (!away) return fn();
    away = false;
    for (const c of cars) if (there(c)) park(c);
    try { return fn(); } finally {
      away = true;
      for (const c of cars) if (there(c)) pose(c);
    }
  }
  function stop() {
    const back = new THREE.Vector3(), c = cars[0];
    if (away && c) back.set(c.home.at.x - c.x, c.home.at.y - c.y, c.home.at.z - c.z);
    for (const q of cars) { if (there(q)) park(q); for (const k of q.kids) k.seen = null; }
    if (cars.length === 1) { camera.position.add(back); controls.target.add(back); }
    cars = []; still = []; on = away = false;
    border.clear();
  }

  /** a step of a vehicle: one direction at a time, so that it slides along what it touches */
  function go(c, dx, dz, dt, px = 0, pz = 0) {      // px, pz: how fast it is trying to go, also while something holds it back
    const others = [...still, ...cars.filter(o => o !== c).map(o => ({ ...space(o, o.x, o.z, o.a), top: o.y + o.box.max.y }))].filter(g => g.top > c.y + 0.5);
    const now = space(c, c.x, c.z, c.a), free = others.filter(g => !meets(now, g));
    for (const [sx, sz] of [[dx, 0], [0, dz]]) {
      if (!sx && !sz) continue;
      const f = space(c, c.x + sx, c.z + sz, c.a);
      const out = (sx < 0 && f.minX < -edge) || (sx > 0 && f.maxX > edge) || (sz < 0 && f.minZ < -edge) || (sz > 0 && f.maxZ > edge);
      if (out) { if (Math.max(Math.abs(sx + sz) / dt, (sx ? px : pz) * Math.sign(sx + sz)) > 3) c.touch.add(sx ? `x${Math.sign(sx)}` : `z${Math.sign(sz)}`); if (sx) c.vx *= -0.35; else c.vz *= -0.35; continue; }      // a drone bounces off a little
      if (free.some(g => meets(f, g))) { if (sx) c.vx = 0; else c.vz = 0; continue; }
      c.x += sx; c.z += sz;
    }
  }
  /** centimeters from here to the first thing in this direction. The border is only light: no sensor sees it */
  function ahead(c, from, way) {
    let best = Infinity;
    const walls = [...still, ...cars.filter(o => o !== c).map(o => ({ ...space(o, o.x, o.z, o.a), top: o.y + o.box.max.y }))].filter(g => g.top > from.y - 1);
    for (const g of walls) {
      let near = 0, far = Infinity;
      for (const [k, lo, hi] of [['x', g.minX, g.maxX], ['z', g.minZ, g.maxZ]]) {
        if (Math.abs(way[k]) < 1e-6) { if (from[k] < lo || from[k] > hi) far = -1; continue; }
        const a = (lo - from[k]) / way[k], b = (hi - from[k]) / way[k];
        near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
      }
      if (near <= far) best = Math.min(best, near);
    }
    return Math.max(2, best * CM);
  }

  function tick(dt) {
    if (!on || !dt) return;
    for (const c of cars) {
      c.touch.clear();
      if (!there(c) || c.p.burnt) continue;
      const r = c.p.reading ?? {}, was = [c.x, c.y, c.z];
      const soft = k => Math.min(1, dt * k);
      if (c.fly) {
        const t = r.throttles ?? [0, 0, 0, 0], on = !!r.on, lift = t.reduce((s, v) => s + v * v, 0) / 4 * 2;
        const floor = Math.max(0, ...still.filter(g => g.top <= c.y + 1.5 && meets(space(c, c.x, c.z, c.a), g)).map(g => g.top));
        const more = on ? lift - 1 : -1, want = Math.abs(more) < 0.07 ? 0 : Math.max(-60, (more - Math.sign(more) * 0.07) * 65);      // about its own weight: it stays at its height
        const flying = c.y > floor + 0.05 || want > 0;
        if (flying && c.tied) { tell(c); continue; }
        c.vy += (want - c.vy) * soft(2.2);
        c.y += c.vy * dt;
        if (c.y > CEILING) { c.y = CEILING; if (c.vy > 3) c.touch.add('top'); }
        if (c.y <= floor) { c.y = floor; c.vy = 0; }
        const up = c.y > floor + 0.05 && on;
        c.pitch += ((up ? (t[0] + t[1] - t[2] - t[3]) * 0.75 : 0) - c.pitch) * soft(4);      // the slow side sinks, and it flies that way
        c.roll += ((up ? (t[0] + t[3] - t[1] - t[2]) * 0.75 : 0) - c.roll) * soft(4);
        c.spin += ((up ? -(t[1] + t[3] - t[0] - t[2]) * 2.6 : 0) - c.spin) * soft(4);        // propellers that turn one way push the frame the other way
        c.a += c.spin * dt;
        const k = up ? 130 : 0, fx = c.pitch * k, fz = c.roll * k, s = Math.sin(c.a), q = Math.cos(c.a), px = fx * q + fz * s, pz = -fx * s + fz * q;
        c.vx += (px - c.vx) * soft(up ? 1.3 : 9); c.vz += (pz - c.vz) * soft(up ? 1.3 : 9);
        go(c, c.vx * dt, c.vz * dt, dt, px, pz);
      } else {
        const w = c.p.wheels ?? [], left = ((w[0]?.speed ?? 0) + (w[2]?.speed ?? 0)) / 2 * TYRE, right = ((w[1]?.speed ?? 0) + (w[3]?.speed ?? 0)) / 2 * TYRE;
        if (Math.abs(left) < 0.4 && Math.abs(right) < 0.4) continue;
        if (c.tied) { tell(c); continue; }
        c.a -= (left - right) / TRACK * 0.6 * dt;                                            // four wheels skid a little in a turn
        const v = (left + right) / 2 * dt;
        go(c, v * Math.cos(c.a), -v * Math.sin(c.a), dt);
      }
      away = true;
      pose(c);
      if (cars.length === 1) { at.set(c.x - was[0], c.y - was[1], c.z - was[2]); camera.position.add(at); controls.target.add(at); }
    }
    border.tick(dt, cars.filter(there).map(c => ({ f: space(c, c.x, c.z, c.a), x: c.x, y: c.y, z: c.z, touch: c.touch })));
    for (const c of cars) for (const k of c.kids) {
      if (!EYES.has(k.type)) continue;
      k.group.getWorldPosition(at); k.group.getWorldQuaternion(turn);
      const way = new THREE.Vector3(0, 0, 1).applyQuaternion(turn).setY(0);
      k.seen = way.lengthSq() < 0.2 ? null : Math.min(+k.props.distance || 400, ahead(c, at, way.normalize()));
    }
  }
  function tell(c) {
    if (c.told) return;
    c.told = true;
    toast(c.fly ? 'The drone is wired to a part on the table, so it cannot take off. Put every part on its plate.' : 'The car is wired to a part on the table, so it cannot drive away. Put every part on its plate.', 'warn', 6000);
  }
  return { start, stop, tick, home, get away() { return away; }, get cars() { return cars; } };
}

// ---------------------------------------------------------------- the remote control of an RC receiver
/** two sticks on the screen, or the keys W A S D and the arrows; what they do is up to the sketch that reads the receiver */
export function createRemote({ parts, wires, runSim, slider }) {
  const KEYS = { ArrowLeft: ['ch1', -1], ArrowRight: ['ch1', 1], ArrowDown: ['ch2', -1], ArrowUp: ['ch2', 1], KeyA: ['ch4', -1], KeyD: ['ch4', 1], KeyS: ['ch3', -1], KeyW: ['ch3', 1] };
  let box = null, rx = null, before = null, held = new Set(), waiting = 0, both = true;
  const pads = {};
  function set(pin, v) {
    if (!rx || parts.get(rx.id) !== rx || rx.props[pin] === v) return;
    rx.props[pin] = v;
    draw();
    if (!waiting) waiting = requestAnimationFrame(() => { waiting = 0; if (rx) { runSim(); slider?.(rx); } });
  }
  function draw() {
    for (const [x, y, dot] of Object.values(pads)) dot.style.transform = `translate(${((rx.props[x] ?? 50) - 50) * 0.72}%, ${(50 - (rx.props[y] ?? 50)) * 0.72}%)`;
  }
  function fromKeys() { const sum = {}; for (const k of held) { const [pin, d] = keyOf(k); sum[pin] = (sum[pin] ?? 0) + d; } return sum; }
  const keyOf = code => { const [pin, d] = KEYS[code]; return [both ? pin : pin === 'ch4' ? 'ch1' : pin === 'ch3' ? 'ch2' : pin, d]; };      // a car needs one stick: then both sets of keys work it
  function key(e, down) {
    if (!rx || !KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (down === held.has(e.code)) return;
    const [pin] = keyOf(e.code);
    if (down) held.add(e.code); else held.delete(e.code);
    set(pin, 50 + Math.max(-1, Math.min(1, fromKeys()[pin] ?? 0)) * (!both && pin === 'ch1' ? 30 : 50));      // a little steering at a time keeps a car easy to drive
  }
  window.addEventListener('keydown', e => key(e, true), true);
  window.addEventListener('keyup', e => key(e, false), true);
  window.addEventListener('blur', () => { for (const c of [...held]) { held.delete(c); set(keyOf(c)[0], 50); } });
  function pad(x, y, keys, name) {
    const el = document.createElement('div'), dot = document.createElement('i');
    el.className = 'rc-pad'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', name);
    for (const [side, text] of Object.entries(keys)) { const k = document.createElement('kbd'); k.className = `rc-${side}`; k.textContent = text; el.append(k); }
    el.append(dot); pads[x] = [x, y, dot];
    const to = e => { const r = el.getBoundingClientRect(), f = v => Math.round(Math.max(0, Math.min(1, v)) * 100); set(x, f((e.clientX - r.x) / r.width)); set(y, 100 - f((e.clientY - r.y) / r.height)); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); to(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) to(e); });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { set(x, 50); set(y, 50); });
    return el;
  }
  return {
    start() {
      this.stop();
      const list = [...parts.values()].filter(p => p.type === 'rcreceiver');
      const wired = (p, pin) => [...wires.values()].some(w => [w.a, w.b].some(e => e.kind === 'pin' && e.part === p.id && e.pin === pin)) || p.mount != null;
      rx = list.find(p => ['ch1', 'ch2', 'ch3', 'ch4'].some(n => wired(p, n))) ?? null;
      if (!rx) return;
      before = Object.fromEntries(['ch1', 'ch2', 'ch3', 'ch4'].map(n => [n, rx.props[n]]));
      both = wired(rx, 'ch3') || wired(rx, 'ch4');
      box = document.createElement('div'); box.id = 'remote'; box.setAttribute('aria-label', 'Remote control');
      if (both) box.append(pad('ch4', 'ch3', { up: 'W', left: 'A', down: 'S', right: 'D' }, 'Left stick'));
      box.append(pad('ch1', 'ch2', { up: '↑', left: '←', down: '↓', right: '→' }, 'Right stick'));
      document.body.append(box);
      for (const n of ['ch1', 'ch2', 'ch3', 'ch4']) rx.props[n] = 50;                         // sticks in the middle
      draw();
    },
    stop() {
      if (rx && parts.get(rx.id) === rx) for (const [n, v] of Object.entries(before)) if (v === undefined) delete rx.props[n]; else rx.props[n] = v;
      box?.remove(); box = rx = before = null; held.clear(); for (const k in pads) delete pads[k];
    },
    /** what is saved: the values from before the sticks were touched */
    saved: p => (p === rx ? { ...p.props, ...before } : p.props),
    get on() { return !!rx; },
    /** how many sticks it has: a car has one, a drone two */
    get sticks() { return !rx || parts.get(rx.id) !== rx ? 0 : both ? 2 : 1; },
    /** from a game controller: every channel from -1 to 1, 0 is the middle */
    steer(ch) { for (const pin in ch) set(pin, Math.round(50 + 50 * Math.max(-1, Math.min(1, ch[pin])))); },
  };
}
