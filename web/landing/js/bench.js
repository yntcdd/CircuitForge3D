/* Draws a circuit in 3D, runs its simulation, and reports back. Used by every 3D view on the site. */
(function (CF) {
  const THREE_DIR = '../../vendor/three/'; // relative to this file
  let lib;
  // a box whose edges are rounded to radius r: split a cube at its middle and push each corner out along a sphere
  const roundedBox = T => class extends T.BoxGeometry {
    constructor(w, h, d, seg, r) {
      const n = seg * 2 + 1; super(1, 1, 1, n, n, n);
      const p = this.attributes.position, q = this.attributes.normal, v = new T.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); const s = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)]; v.normalize();
        q.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, s[0] * half[0] + v.x * r, s[1] * half[1] + v.y * r, s[2] * half[2] + v.z * r);
      }
    }
  };
  const load = () => lib || (lib = Promise.all([import(THREE_DIR + 'build/three.module.js'), import(THREE_DIR + 'addons/controls/OrbitControls.js'), import(THREE_DIR + 'addons/environments/RoomEnvironment.js'), import('../../js/flow.js')])
    .then(([T, o, e, flowing]) => ({ T, flowing, OrbitControls: o.OrbitControls, Room: e.RoomEnvironment, RoundedBox: roundedBox(T) }))
    .catch(e => { lib = null; throw e; }));

  const ROWZ = { '+t': -9, '-t': -8, a: -5.5, b: -4.5, c: -3.5, d: -2.5, e: -1.5, f: 1.5, g: 2.5, h: 3.5, i: 4.5, j: 5.5, '-b': 8, '+b': 9 };
  const pos = h => { const p = CF.parse(h); return [p.col - 15.5, ROWZ[p.row]]; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function boardTexture(T) {
    const U = 88, c = document.createElement('canvas'); c.width = 32 * U; c.height = 20 * U;
    const g = c.getContext('2d'), X = x => (x + 16) * U, Y = z => (z + 10) * U;
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#dcdcd6'; g.fillRect(0, Y(-.55), c.width, 1.1 * U);
    g.fillStyle = '#c4c4bd'; g.fillRect(0, Y(-.55), c.width, .14 * U);
    g.fillStyle = '#e2e2dc'; [-7, 7].forEach(z => g.fillRect(0, Y(z) - 3, c.width, 6));
    [['+t', -9.62, '#cf3a28'], ['-t', -7.4, '#2b5bbd'], ['-b', 7.4, '#2b5bbd'], ['+b', 9.62, '#cf3a28']].forEach(([, z, col]) => { g.fillStyle = col; g.fillRect(X(-14.9), Y(z) - 4, 29.8 * U, 8); });
    const hole = (x, z) => {
      const s = .44 * U, px = X(x) - s / 2, py = Y(z) - s / 2;
      g.fillStyle = '#d3d3cc'; g.fillRect(px - 5, py - 5, s + 10, s + 10);
      g.fillStyle = '#2c2d2d'; g.fillRect(px, py, s, s); g.fillStyle = '#0f1010'; g.fillRect(px, py, s, s * .4);
    };
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7b7d7a'; g.font = `500 ${.52 * U}px sans-serif`;
    for (let i = 1; i <= 30; i++) {
      for (const r in ROWZ) if (!(r.length > 1 && i % 6 === 0)) hole(i - 15.5, ROWZ[r]);
      if (i === 1 || i % 5 === 0) { g.fillText(i, X(i - 15.5), Y(-6.35)); g.fillText(i, X(i - 15.5), Y(6.35)); }
    }
    'abcdefghij'.split('').forEach(r => { g.fillText(r, X(-15.4), Y(ROWZ[r])); g.fillText(r, X(15.4), Y(ROWZ[r])); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t;
  }
  function labelTexture(T, w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  /* opts: parts, view {target,az,el,w,h,shift:[x,y]}, interactive, flow, onTick(sim), onPart(part), onHole(hole|null), onHover(hole|null) */
  CF.createBench = async function (canvas, opts) {
    const { T, OrbitControls, RoundedBox, Room, flowing: { newFlow, beadCount, stepFlows, beadSize } } = await load();
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.capture });
    renderer.setPixelRatio(opts.capture ? 1 : Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 5, 400);
    const pm = new T.PMREMGenerator(renderer), room = new Room(); scene.environment = pm.fromScene(room, .04).texture; scene.environmentIntensity = .38; pm.dispose();
    const sun = new T.DirectionalLight('#fff', 2.5); sun.position.set(-20, 34, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    scene.add(sun, new T.HemisphereLight('#fff', '#d9d5c8', .35));

    const std = (color, rough = .55, metal = 0, extra) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    const M = { steel: std('#b9bcbe', .3, .9), black: std('#1d1f21', .5), body: std('#dcc095', .6), shell: std('#f7f7f4', .6), grey: std('#8d9194', .5), copper: std('#c8803f', .35, .7) };
    const shared = new Set(Object.values(M));
    const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
    const cyl = (r, h, s = 28, r2 = r) => new T.CylinderGeometry(r2, r, h, s);

    const base = mesh(new RoundedBox(32.2, 1.7, 20.2, 3, .25), M.shell, 0, -.87, 0);
    const top = new T.Mesh(new T.PlaneGeometry(31.8, 19.8), std('#fff', .65, 0, { map: boardTexture(T) })); top.rotation.x = -Math.PI / 2; top.position.y = 0; top.receiveShadow = true;
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .26 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.72; floor.receiveShadow = true;
    scene.add(base, top, floor);
    const root = new T.Group(), marks = new T.Group(); scene.add(root, marks);

    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    const tube = (curve, r, mat, seg = 28) => { const m = new T.Mesh(new T.TubeGeometry(curve, seg, r, 8), mat); m.castShadow = true; return m; };
    const leg = (g, x, z, y) => g.add(mesh(cyl(.09, y + .5, 8), M.steel, x, (y - .5) / 2, z));

    const sim = new CF.Sim([]);
    let parts = [], built = new Map(), dirty = true, dead = false, tick = 0;

    function build(p) {
      const g = new T.Group(); g.userData.part = p; let path = null, update = null;
      if (p.type === 'pot') {
        const [x, z] = pos(p.at), back = 1.5;
        [0, 1, 2].forEach(i => leg(g, x + i, z, .8));
        g.add(mesh(new RoundedBox(4, 1.5, 4, 2, .15), std('#2f62b5', .5), x + 1, 1.1, z + back));
        const knob = new T.Group(); knob.position.set(x + 1, 1.85, z + back);
        knob.add(mesh(cyl(1.45, 1.3, 40, 1.3), M.black, 0, .65, 0), mesh(new T.BoxGeometry(.18, .06, 1.1), std('#fff'), 0, 1.33, -.65)); g.add(knob);
        update = () => knob.rotation.y = -(p.pos - .5) * 4.7;
      } else if (p.type === 'timer') {
        const [x] = pos(p.at);
        CF.holes(p).forEach(h => { const [px, pz] = pos(h); g.add(mesh(new T.BoxGeometry(.22, 1.3, .12), M.steel, px, .1, pz), mesh(new T.BoxGeometry(.42, .1, .5), M.steel, px, .75, pz - Math.sign(pz) * .2)); });
        g.add(mesh(new RoundedBox(4, 1.15, 2.5, 2, .1), M.black, x + 1.5, 1.05, 0));
        const lab = new T.Mesh(new T.PlaneGeometry(3.7, 2.2), std('#fff', .7, 0, { transparent: true, map: labelTexture(T, 370, 220, (c) => { c.fillStyle = '#c9cccd'; c.font = '600 84px sans-serif'; c.textAlign = 'center'; c.fillText('NE555', 195, 135); c.beginPath(); c.arc(30, 180, 13, 0, 7); c.fill(); }) }));
        lab.rotation.x = -Math.PI / 2; lab.position.set(x + 1.5, 1.64, 0); g.add(lab);
      } else {
        const [ax, az] = pos(p.a), [bx, bz] = pos(p.b), len = Math.hypot(bx - ax, bz - az) || 1, ang = -Math.atan2(bz - az, bx - ax);
        const mid = new T.Group(); mid.position.set((ax + bx) / 2, 0, (az + bz) / 2); mid.rotation.y = ang; g.add(mid);
        if (p.type === 'wire') {
          const h = (.9 + Math.min(len, 18) * .2) * 1.33, c = new T.CubicBezierCurve3(v3(ax, -.1, az), v3(ax, h, az), v3(bx, h, bz), v3(bx, -.1, bz));
          g.add(tube(c, .23, std(CF.WIRE[p.color], .45), 40)); path = c;
        } else if (p.type === 'battery') {
          const col = std('#25282b', .45), X = 22.6; // stands beside the board
          g.add(mesh(new RoundedBox(10, 6.6, 13, 3, .5), col, X, 1.6, 1.7), mesh(new RoundedBox(10.02, 6.62, 4.4, 3, .5), M.copper, X, 1.6, -5.6), mesh(new RoundedBox(9.2, 5.6, .8, 2, .2), M.black, X, 1.6, -8.1));
          const lab = new T.Mesh(new T.PlaneGeometry(8.6, 8.6), std('#fff', .5, 0, { transparent: true })); lab.rotation.x = -Math.PI / 2; lab.position.set(X, 4.92, 2.4); g.add(lab);
          let shown;
          update = () => { if (shown === p.volts) return; shown = p.volts; lab.material.map?.dispose(); lab.material.map = labelTexture(T, 430, 430, c => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 170px "Familjen Grotesk",sans-serif'; c.fillText(+p.volts.toFixed(1) + ' V', 215, 270); c.font = '600 110px sans-serif'; c.fillText('−', 75, 100); c.fillText('+', 355, 100); }); lab.material.needsUpdate = true; };
          const lead = (x, hx, hz, colr) => { const c = new T.CubicBezierCurve3(v3(x, 2.4, -8.3), v3(x, 5, -14.5), v3(hx + 1, 6.5, hz - 2.5), v3(hx, -.1, hz)); g.add(tube(c, .26, std(CF.WIRE[colr], .45), 48)); return c; };
          const plus = lead(24.6, ax, az, 'red'), minus = lead(20.4, bx, bz, 'black');
          // out of the + terminal to the board, then from the board back into the - terminal
          path = { runs: 2, getLength: () => plus.getLength() + minus.getLength(), getPointAt(t, v) { return t < .5 ? plus.getPointAt(t * 2, v) : minus.getPointAt(2 - t * 2, v); } };
        } else if (p.type === 'resistor') {
          const y = .75, L = Math.min(2.6, len - .5), c = new T.CurvePath();
          // beads ride over the top of the body: inside it they would drop out of sight and seem to stop
          const P = [v3(-len / 2, -.1, 0), v3(-len / 2, y, 0), v3(-L / 2, y + .5, 0), v3(L / 2, y + .5, 0), v3(len / 2, y, 0), v3(len / 2, -.1, 0)];
          for (let i = 0; i < 5; i++) c.add(new T.LineCurve3(P[i], P[i + 1]));
          leg(mid, -len / 2, 0, y); leg(mid, len / 2, 0, y);
          const rod = mesh(cyl(.09, len, 8), M.steel, 0, y, 0); rod.rotation.z = Math.PI / 2; mid.add(rod);
          const body = new T.Group(); body.position.y = y; body.rotation.z = Math.PI / 2; mid.add(body);
          const prof = [[0, -.5], [.3, -.5], [.47, -.42], [.47, -.28], [.38, -.2], [.38, .2], [.47, .28], [.47, .42], [.3, .5], [0, .5]].map(([r, t]) => new T.Vector2(r, t * L));
          body.add(mesh(new T.LatheGeometry(prof, 24), M.body));
          const bandM = [-.35, -.13, .05, .35].map((t, i) => { const m = mesh(cyl(i % 3 ? .4 : .485, L * .085, 24), std('#c9a13b', .5), 0, -t * L * -1, 0); body.add(m); return m; });
          bandM.forEach((m, i) => m.position.y = [.35, .12, -.06, -.35][i] * L);
          update = () => CF.bands(p.ohms).forEach((d, i) => bandM[i].material.color.set(CF.BANDHEX[d]));
          mid.updateMatrixWorld(true);
          path = { getLength: () => c.getLength(), getPointAt: (t, v) => v.copy(c.getPointAt(t)).applyMatrix4(mid.matrixWorld) };
        } else if (p.type === 'led') {
          const col = CF.LED[p.color].hex, mat = new T.MeshPhysicalMaterial({ color: col, roughness: .18, transparent: true, opacity: .82, emissive: col, emissiveIntensity: 0, clearcoat: 1 });
          leg(mid, -len / 2, 0, 1.4); leg(mid, len / 2, 0, 1.4);
          mid.add(mesh(cyl(1.16, .3), mat, 0, 1.45, 0), mesh(cyl(1, 1.7), mat, 0, 2.4, 0));
          const dome = mesh(new T.SphereGeometry(1, 28, 14, 0, 7, 0, Math.PI / 2), mat, 0, 3.25, 0); mid.add(dome);
          const core = mesh(new T.SphereGeometry(.36, 16, 12), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0 }), 0, 2.7, 0); core.castShadow = false; mid.add(core);
          const pool = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, map: labelTexture(T, 128, 128, c => { const q = c.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) }));
          pool.rotation.x = -Math.PI / 2; pool.position.y = .03; pool.raycast = () => { }; mid.add(pool);
          let glow = 0;
          update = (now) => { const b = Math.min(1, Math.sqrt(Math.max(0, sim.state[p.id]?.i || 0) / .018)); glow += (b - glow) * (now ? 1 : .35); mat.color.set(col).multiplyScalar(.42 + glow * .58); mat.emissiveIntensity = glow * .75; core.material.opacity = glow * .7; pool.material.opacity = glow * .75; return Math.abs(b - glow) > .01; };
          // no beads here: the legs are so short that they would only bob in place, and the light already shows the current
        } else if (p.type === 'capacitor') {
          leg(mid, -len / 2, 0, .6); leg(mid, len / 2, 0, .6);
          const r = p.uF >= 470 ? 1.7 : 1.15, h = p.uF >= 470 ? 5 : 3.6;
          mid.add(mesh(cyl(r, h, 36), std('#23365e', .4), 0, .5 + h / 2, 0), mesh(cyl(r * .88, .06, 36), M.steel, 0, .52 + h, 0));
          const stripe = mesh(new T.CylinderGeometry(r + .02, r + .02, h * .96, 8, 1, true, Math.PI / 2 - .3, .6), std('#cfd6e4', .5), 0, .5 + h / 2, 0); mid.add(stripe);
        } else if (p.type === 'switch') {
          leg(mid, -len / 2, 0, .4); leg(mid, len / 2, 0, .4);
          mid.add(mesh(new RoundedBox(len + 1.1, 1.3, 1.5, 2, .1), M.grey, 0, .9, 0), mesh(new T.BoxGeometry(len - .1, .06, .6), M.black, 0, 1.56, 0));
          const lev = mesh(new RoundedBox(.75, .95, .55, 2, .08), std('#fff', .4), 0, 1.9, 0); mid.add(lev);
          update = () => { lev.position.x = p.on ? len * .27 : -len * .27; };
        } else if (p.type === 'button') {
          leg(mid, -len / 2, 0, .4); leg(mid, len / 2, 0, .4);
          mid.add(mesh(new RoundedBox(len + .3, 1.2, 2.7, 2, .1), M.black, 0, .9, 0));
          const cap = mesh(cyl(.95, .9, 32), std('#cf3a28', .4), 0, 1.9, 0); mid.add(cap);
          update = () => { cap.position.y = p.on ? 1.62 : 2; };
        } else if (p.type === 'buzzer') {
          leg(mid, -len / 2, 0, .4); leg(mid, len / 2, 0, .4);
          mid.add(mesh(cyl(2.3, 3, 44), M.black, 0, 1.9, 0), mesh(cyl(.45, .05, 20), std('#000', 1), 0, 3.42, 0));
          const ring = new T.Mesh(new T.RingGeometry(2.7, 2.9, 48), new T.MeshBasicMaterial({ color: '#26282b', transparent: true, opacity: 0 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 3.6; ring.raycast = () => { }; mid.add(ring);
          update = () => { const live = Math.abs(sim.state[p.id]?.i || 0) > .003, t = calm.matches || opts.capture ? .3 : (sim.time * 2.4) % 1; ring.scale.setScalar(.6 + t * .9); ring.material.opacity = live ? (1 - t) * .7 : 0; };
        }
      }
      g.traverse(o => o.userData.part = p);
      update?.(true);
      return { g, path, update, len: path ? path.getLength() : 0, flow: newFlow(), sig: sig(p) };
    }
    // geometry only depends on these; value changes go through update()
    const sig = p => [p.type, p.a, p.b, p.at, p.color, p.type === 'capacitor' && p.uF >= 470].join();
    const drop = o => o.traverse(m => { m.geometry?.dispose(); if (m.material && !shared.has(m.material)) { m.material.map?.dispose(); m.material.dispose(); } });

    function setParts(next) {
      parts = next; sim.load(parts);
      const keep = new Map();
      parts.forEach(p => {
        let b = built.get(p.id);
        if (b && b.sig === sig(p) && b.g.userData.part === p) built.delete(p.id);
        else b = build(p);
        root.add(b.g); keep.set(p.id, b);
      });
      built.forEach(b => { root.remove(b.g); drop(b.g); });
      built = keep; findSteady(); sim.run(.02); dirty = true; tick = 0; if (selected) select(selected);
    }

    // beads that show current
    const beads = new T.InstancedMesh(new T.SphereGeometry(.34, 14, 10), new T.MeshStandardMaterial({ color: '#ffc928', emissive: '#ffb400', emissiveIntensity: .5, roughness: .4 }), 420);
    beads.frustumCulled = false; beads.raycast = () => { }; scene.add(beads);
    let flow = opts.flow !== false; const mat4 = new T.Matrix4(), tmp = v3(0, 0, 0);
    // A 555 switches its branches on and off with every flash, and beads that copied that would shake and stall. So the
    // current is worked out once over one whole flash and the beads run steadily on that. The capacitor's wires carry as
    // much back as they carry in; theirs run the way the current goes while it charges.
    let steady = null;
    function findSteady() {
      steady = null;
      const timer = parts.find(p => p.type === 'timer'), bat = parts.find(p => p.type === 'battery');
      if (!timer || !bat || bat.off) return;
      const trial = new CF.Sim(bat.off ? parts.map(p => p === bat ? { ...p, off: false } : p) : parts), DT = .008, sum = {}, size = {}, up = {}; let was = true, rises = 0, steps = 0, ups = 0;
      const clear = () => { steps = ups = 0; parts.forEach(p => { sum[p.id] = size[p.id] = up[p.id] = 0; }); };
      clear();
      for (let t = 0; t < 16; t += DT) {
        trial.step(DT);
        const high = trial.state[timer.id].high;
        if (high && !was && ++rises === 1) clear();                                 // a whole flash runs from one rise to the next
        was = high; if (rises === 2) break;
        steps++; if (high) ups++;
        parts.forEach(p => { const i = trial.state[p.id].i || 0; sum[p.id] += i; size[p.id] += Math.abs(i); if (high) up[p.id] += i; });
      }
      const amps = {}; parts.forEach(p => { amps[p.id] = Math.abs(sum[p.id]) > size[p.id] * .2 ? sum[p.id] / steps : up[p.id] / Math.max(1, ups); });
      steady = { amps, supply: Math.abs(amps[parts.find(p => p.type === 'battery').id]) };
    }
    // Beads are spaced and paced by the distance they cover as seen on screen, so a wire that points away from the camera
    // or lies further back runs as fast to the eye as any other. That is worked out for one direction of view and kept
    // while the camera only sways with the mouse: redoing it on every small turn would push the beads to and fro.
    const SEGS = 48, right = v3(0, 0, 0), upward = v3(0, 0, 0), ahead = v3(0, 0, 0);
    function look(b, dt) {
      const runs = b.path.runs || 1, first = !b.runs;
      if (first) {
        b.g.updateMatrixWorld(true);
        b.runs = Array.from({ length: runs }, (_, r) => ({ at: Array.from({ length: SEGS + 1 }, (_, i) => b.path.getPointAt((r + Math.min(i / SEGS, .9999)) / runs, v3(0, 0, 0)).clone()), sum: new Float32Array(SEGS + 1), want: new Float32Array(SEGS + 1), flow: r ? newFlow() : b.flow }));
      }
      const q = cam.quaternion;
      if (first || Math.abs(b.seenFrom.dot(q)) < .985) {                            // about 20 degrees
        (b.seenFrom ||= q.clone()).copy(q); right.set(1, 0, 0).applyQuaternion(q); upward.set(0, 1, 0).applyQuaternion(q); ahead.set(0, 0, -1).applyQuaternion(q);
        const far = cam.position.distanceTo(ctl.target);
        b.runs.forEach(R => {
          let x0 = 0, y0 = 0;
          R.at.forEach((p, i) => {
            tmp.subVectors(p, cam.position); const k = far / tmp.dot(ahead), x = tmp.dot(right) * k, y = tmp.dot(upward) * k;
            if (i) R.want[i] = R.want[i - 1] + Math.hypot(x - x0, y - y0) + .002;    // never quite nothing, so there is always a way along
            x0 = x; y0 = y;
          });
        });
        b.easing = true;
      }
      const jump = first || !b.flow.level;
      if (!b.easing) return;
      const k = jump ? 1 : Math.min(1, dt * 3); let off = 0;                        // after a big turn, ease over to the new spacing
      b.runs.forEach(R => { for (let i = 1; i <= SEGS; i++) { R.sum[i] += (R.want[i] - R.sum[i]) * k; off = Math.max(off, Math.abs(R.want[i] - R.sum[i])); } });
      b.easing = off > .01;
      // the number of beads never changes while they can be seen
      b.runs.forEach(R => { const long = R.sum[SEGS]; if (jump) R.count = Math.max(long > 2.5 ? 2 : 1, beadCount(long)); R.gap = long / R.count; });
    }
    // where a bead is after the fraction s of a run, as seen; returns the fraction of the real wire it has covered
    function placeBead(R, s, out) {
      const want = s * R.sum[SEGS]; let lo = 0, hi = SEGS;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.sum[m] <= want) lo = m; else hi = m; }
      const k = (want - R.sum[lo]) / (R.sum[hi] - R.sum[lo] || 1); out.lerpVectors(R.at[lo], R.at[hi], k); return (lo + k) / SEGS;
    }
    function drawBeads(dt, settle) {
      const items = []; let n = 0;
      // one speed for the whole circuit, set by what the battery gives: more current runs faster, but never one wire faster than another
      const bat = parts.find(p => p.type === 'battery'), pace = steady ? steady.supply : Math.abs(sim.state[bat?.id]?.i || 0);
      built.forEach((b, id) => {
        if (!b.path) return;
        const i = steady ? steady.amps[id] || 0 : sim.state[id]?.i || 0;
        const live = flow && Math.abs(i) >= (steady ? 1e-6 : 5e-5);
        if (!live && !b.flow.level) return;
        look(b, dt);
        // a part such as the battery has two separate stretches, one each side of its body
        for (const R of b.runs) items.push({ flow: R.flow, b, R, amps: i, speed: live ? 1.2 + Math.min(1, pace / .03) * 4 : 0, gap: R.gap });
      });
      stepFlows(items, dt, settle);
      for (const { b, R, flow: f } of items) {
        const len = b.len / b.runs.length, k = R.count;
        for (let j = 0; j < k && n < 420; j++) {
          const u = placeBead(R, (j + f.phase) / k, tmp), z = beadSize(f, u, len, k, .3); if (z < .01) continue;
          beads.setMatrixAt(n++, mat4.makeScale(z, z, z).setPosition(tmp));
        }
      }
      beads.count = n; beads.instanceMatrix.needsUpdate = true; return n;
    }

    // hole / strip highlighting
    const markGeo = new T.PlaneGeometry(1, 1);
    const markMat = { strip: new T.MeshBasicMaterial({ color: '#ffb800', transparent: true, opacity: .5, depthWrite: false }), pin: new T.MeshBasicMaterial({ color: '#1a4fd0', transparent: true, opacity: .85, depthWrite: false }) };
    function mark(nets = [], pins = []) {
      marks.clear();
      const add = (x, z, w, h, m) => { const q = new T.Mesh(markGeo, m); q.rotation.x = -Math.PI / 2; q.position.set(x, .04, z); q.scale.set(w, h, 1); q.raycast = () => { }; marks.add(q); };
      nets.forEach(n => /^[+-]/.test(n) ? add(0, ROWZ[n], 29.6, .8, markMat.strip) : add(+n.slice(1) - 15.5, n[0] === 'T' ? -3.5 : 3.5, .8, 4.9, markMat.strip));
      pins.forEach(h => add(...pos(h), .72, .72, markMat.pin)); dirty = true;
    }
    let selected = null, box = null;
    function select(id) {
      if (box) { scene.remove(box); box.geometry.dispose(); box = null; }
      selected = built.has(id) ? id : null;
      if (selected) { const b3 = new T.Box3(); built.get(id).g.traverse(o => { if (o.isMesh && o.castShadow) b3.expandByObject(o); }); box = new T.Box3Helper(b3, '#1a4fd0'); box.raycast = () => { }; scene.add(box); } dirty = true;
    }

    // camera
    const ctl = new OrbitControls(cam, canvas); ctl.enabled = !!opts.interactive; ctl.enableDamping = !calm.matches; ctl.enablePan = false; ctl.enableZoom = !!opts.zoom; ctl.minPolarAngle = .05; ctl.maxPolarAngle = 1.42; ctl.rotateSpeed = .6;
    canvas.style.touchAction = opts.interactive ? (opts.zoom ? 'none' : 'pan-y') : 'auto';
    ctl.addEventListener('change', () => dirty = true);
    // same as the editor: grab above the middle of the board and it turns the opposite way, settled when the button goes down
    let fromTop = false;
    const rotateLeft = ctl._rotateLeft.bind(ctl); ctl._rotateLeft = angle => rotateLeft(fromTop ? -angle : angle);
    let view = { target: [0, 0, 0], az: .3, el: .8, w: 34, h: 22, ...opts.view };
    function distance() { const t = Math.tan(cam.fov * Math.PI / 360) * 2; return Math.max(view.h / t, view.w / (t * cam.aspect)); }
    let turn = null;                                       // the opening turn: how far round the camera still has to come
    function place() {
      const togo = turn ? (1 - turn.t) ** 2 : 0, d = distance() * (1 + togo * (turn?.back || 0)), c = Math.cos(view.el), az = view.az + togo * TURN; ctl.target.set(...view.target);
      cam.position.set(view.target[0] + d * c * Math.sin(az), view.target[1] + d * Math.sin(view.el), view.target[2] + d * c * Math.cos(az));
      ctl.minDistance = d * .35; ctl.maxDistance = d * 1.8; ctl.update(); dirty = true;
    }
    let glide = null;
    function setView(v, animate, secs) {   // secs: a slow move that also starts gently, for views that change by themselves
      const from = { ...view, az: Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), el: Math.asin((cam.position.y - ctl.target.y) / cam.position.distanceTo(ctl.target)) };
      const to = { ...view, ...v }; if (animate) turn = null;
      if (!animate || calm.matches) { glide = null; view = to; resize(true); return; }
      glide = { from, to, t: 0, secs };
    }
    let W = 0, H = 0;
    function resize(force) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (!force && w === W && h === H)) return;
      const first = !W || force; const old = first ? 1 : cam.position.distanceTo(ctl.target) / distance();
      W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h;
      const s = view.shift; if (s) cam.setViewOffset(w, h, -s[0] * w, -s[1] * h, w, h); else cam.clearViewOffset();
      cam.updateProjectionMatrix();
      if (first) place(); else { cam.position.sub(ctl.target).setLength(distance() * old).add(ctl.target); dirty = true; }
    }

    // pointer
    const ray = new T.Raycaster(), ptr = new T.Vector2();
    const cast = e => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam); };
    const partAt = e => { cast(e); return ray.intersectObjects(root.children, true)[0]?.object.userData.part || null; };
    function holeAt(e) {
      cast(e); const hit = ray.intersectObject(top)[0]; if (!hit) return null;
      const col = Math.round(hit.point.x + 15.5); let best = null, bd = .75;
      for (const r in ROWZ) { const d = Math.abs(ROWZ[r] - hit.point.z); if (d < bd) { bd = d; best = r; } }
      const h = best + col; return best && CF.parse(h) ? h : null;
    }
    let down = null;
    const on = (t, f) => canvas.addEventListener(t, f);
    on('pointerdown', e => {
      down = [e.clientX, e.clientY]; glide = turn = null;
      const r = canvas.getBoundingClientRect(), middle = .5 + (view.shift?.[1] || 0);   // the board can sit below the canvas centre
      fromTop = e.pointerType !== 'touch' && e.clientY < r.top + r.height * middle;
    });
    on('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; down = null;
      if (opts.onHole?.(holeAt(e))) return;
      const p = partAt(e); if (opts.onPart) opts.onPart(p); else if (p && 'on' in p) { p.on = !p.on; api.refresh(); }
    });
    on('pointermove', e => { if (e.buttons) return; if (opts.onHover) opts.onHover(holeAt(e)); const p = partAt(e); canvas.style.cursor = opts.cursor?.() || (p && ('on' in p || opts.onPart) ? 'pointer' : opts.interactive ? 'grab' : ''); });
    on('pointerleave', () => opts.onHover?.(null));

    // opening: parts fall into their holes one after another, chips first and the battery last
    let intro = null;
    const FALL = .46, GAP = .085, HIGH = 24, ORDER = { timer: 0, capacitor: 1, resistor: 2, led: 3, wire: 4, battery: 6 };
    // the board turns by this much meanwhile and comes to rest as the last part lands; taking hold of it stops the turn
    const TURN = -1.35;
    function dropIn(done, back = 0) {   // back: how much further away to start, for a canvas too short for the board end on
      if (calm.matches) return done?.();
      const list = [...built.values()].sort((a, b) => (ORDER[a.g.userData.part.type] ?? 5) - (ORDER[b.g.userData.part.type] ?? 5));
      list.forEach(b => { const p = b.g.userData.part; b.g.visible = false; b.home = p.type !== 'battery' && pos(p.at || p.a); });
      intro = { list, t: -.35, done }; turn = { back, t: 0, secs: .35 + (list.length - 1) * GAP + FALL * 1.5 }; place();
    }
    function stepIntro(dt) {
      intro.t += dt; let left = 0; const az = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z);
      intro.list.forEach((b, i) => {
        const k = (intro.t - i * GAP) / FALL; b.g.visible = k > 0;
        if (k < 1.5) left++;
        // falls under gravity, then one small hop as the legs seat
        const y = b.g.position.y = k <= 0 ? HIGH : k < 1 ? HIGH * (1 - k * k) : k < 1.5 ? .55 * (1 - ((k - 1.25) * 4) ** 2) : 0;
        // the further left a part belongs on screen, the more it swings in from the right, clear of the headline
        const side = b.home && k < 1 ? y * .8 * Math.min(1, Math.max(0, (3 - b.home[0] * Math.cos(az) + b.home[1] * Math.sin(az)) / 8)) : 0; b.g.position.x = side * Math.cos(az); b.g.position.z = -side * Math.sin(az);
      });
      dirty = true; if (!left) endIntro();
    }
    function endIntro() {
      if (!intro) return; const { list, done } = intro; intro = null;
      list.forEach(b => { b.g.visible = true; b.g.position.set(0, 0, 0); }); dirty = true; done?.();
    }

    // loop, paused whenever the canvas is off screen
    let seen = false, raf = 0, last = 0;
    function frame(now) {
      raf = 0; if (dead || !seen) return;
      const gone = (now - last) / 1000 || 0, dt = Math.min(.05, gone); last = now;
      if (intro) stepIntro(Math.min(.12, gone));
      if (turn) { turn.t = Math.min(1, turn.t + Math.min(.12, gone) / turn.secs); place(); if (turn.t === 1) turn = null; }
      if (glide) {
        glide.t = Math.min(1, glide.t + (glide.secs ? Math.min(.12, gone) / glide.secs : dt / .7)); const k = glide.secs ? glide.t ** 3 * (glide.t * (glide.t * 6 - 15) + 10) : 1 - (1 - glide.t) ** 4, { from: a, to: b } = glide, m = (x, y) => x + (y - x) * k;
        view = { ...b, az: m(a.az, b.az), el: m(a.el, b.el), w: m(a.w, b.w), h: m(a.h, b.h), target: b.target.map((y, i) => m(a.target[i], y)) }; place(); if (glide.t === 1) { glide = null; }
      } else ctl.update();
      const steps = Math.min(12, Math.max(1, Math.round(dt / .004))); for (let i = 0; i < steps; i++) sim.step(dt / steps || .004);
      let busy = dirty; dirty = false; built.forEach(b => { if (b.update?.()) busy = true; });
      const n = drawBeads(calm.matches ? 0 : Math.min(.12, gone), calm.matches);   // keeps its pace on a slow machine
      if (busy) renderer.shadowMap.needsUpdate = true;                                // beads cast none, so they alone never need it
      if (busy || n || sim.parts.some(p => p.type === 'timer' || p.type === 'buzzer')) renderer.render(scene, cam);
      if (opts.onTick && now - tick > 90) { tick = now; opts.onTick(sim); }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && seen && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const ro = new ResizeObserver(() => { resize(); }), io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; dirty = true; wake(); });

    const api = {
      sim, setParts, setView, mark, select, dropIn, endIntro,
      refresh() { sim.load(parts); findSteady(); built.forEach(b => b.update?.()); dirty = true; tick = 0; },
      setFlow(f) { flow = f; dirty = true; },
      get view() { return view; },
      get beads() { return [...built].filter(([, b]) => b.path).map(([id, b]) => ({ id, len: b.len / (b.path.runs || 1), count: b.runs?.[0].count || 0, ...b.flow })); },
      // where every bead is on screen (-1 to 1), by part and bead: lets a test see what a visitor sees
      get spots() { const o = []; built.forEach((b, id) => { if (b.runs && b.flow.level) b.runs.forEach((R, r) => { const k = R.count; for (let j = 0; j < k; j++) { placeBead(R, (j + R.flow.phase) / k, tmp); const q = tmp.clone().project(cam); o.push([id + '.' + r, j, q.x, q.y, placeBead(R, (j + R.flow.phase) / k, tmp)]); } }); }); return o; },
      snapshot() { resize(true); sim.run(1.2); built.forEach(b => { (b.runs || [b]).forEach(R => R.flow.phase = .3); b.update?.(true); }); drawBeads(0, true); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); return canvas.toDataURL('image/webp', .86); },
      dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); ctl.dispose(); room.dispose?.(); renderer.dispose(); renderer.forceContextLoss(); }
    };
    setParts(opts.parts); resize(true); ro.observe(canvas); io.observe(canvas);
    return api;
  };
})(window.CF);
