/* Draws a circuit in 3D, runs its simulation, and reports back. Used by every 3D view on the site. */
(function (CF) {
  const THREE_DIR = '../../vendor/three/'; // relative to this file
  let lib;
  const roundedBox = (T, art) => function (...size) { return art.roundedBoxGeometry(T, ...size); };
  const load = () => lib || (lib = Promise.all([import(THREE_DIR + 'build/three.module.js'), import(THREE_DIR + 'addons/controls/OrbitControls.js'), import(THREE_DIR + 'addons/environments/RoomEnvironment.js'), import('../../js/flow.js'), import('../../js/rewire.js'), import('../../js/led-light.js'), import('../../js/parts-look.js'), import(THREE_DIR + 'addons/loaders/GLTFLoader.js')])
    .then(([T, o, e, flowing, { tidyWires }, led, look, { GLTFLoader }]) => ({ T, Loader: GLTFLoader, flowing, tidyWires, led, look, OrbitControls: o.OrbitControls, Room: e.RoomEnvironment, RoundedBox: roundedBox(T, look) }))
    .catch(e => { lib = null; throw e; }));

  // the parts are the editor's own models, prepared the way it does that (boot in web/js/main.js)
  const MODELS = { timer: 'timer555', pot: 'pot', switch: 'switch', capacitor: 'capacitor', resistor: 'resistor', battery: 'battery' };
  let stock;
  const loadModels = (T, Loader, art) => stock || (stock = (async () => {
    const loader = new Loader(), get = f => loader.loadAsync(`assets/models/${f}.glb?v=30`), out = {};
    await Promise.all(Object.entries(MODELS).map(async ([type, file]) => {
      const { scene } = await get(file).catch(() => new Promise(r => setTimeout(r, 600)).then(() => get(file)));
      if (type === 'timer') scene.scale.z = 1.5 / 1.35;                             // its legs stand a little off the holes
      if (art.WIRE_LEGS[file]) art.drawLegs(T, file, scene);
      const gone = [];                                                             // legs and leads are drawn to where they go
      scene.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true; o.userData.kept = true; if (o.material.map) o.material.map.anisotropy = 8;
        // on this page the battery lies with its back to the reader, so its print is turned round to be read from there
        if (/^Battery_(Label|Side)$/.test(o.material.name)) { const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
        if (o.userData.leg || /^Lead_/.test(o.material.name)) gone.push(o);
      });
      gone.forEach(o => o.removeFromParent()); out[type] = { scene, legs: gone[0]?.material };
    }));
    return out;
  })().catch(e => { stock = null; throw e; }));

  const ROWZ = { '-t': -8.5, '+t': -7.5, j: -5.5, i: -4.5, h: -3.5, g: -2.5, f: -1.5, e: 1.5, d: 2.5, c: 3.5, b: 4.5, a: 5.5, '-b': 7.5, '+b': 8.5 };      // the same board as the editor's half-size breadboard
  const pos = h => { const p = CF.parse(h); return [p.col - (p.row.length > 1 ? 15 : 15.5), ROWZ[p.row]]; };      // the holes of a rail stand between the columns
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const BOARD = { w: 31.99, d: 21.19 };      // as wide and deep as the editor's
  const allHoles = () => Object.keys(ROWZ).flatMap(r => Array.from({ length: 30 }, (_, i) => r + (i + 1))).filter(CF.parse).map(h => { const [x, z] = pos(h); return { key: h, x, z }; });
  function labelTexture(T, w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  /* opts: parts, view {az,el, and either target,w,h,shift:[x,y] or fit: the space to leave on every side, as a share of the shorter side}, interactive, traces, flow, onTick(sim), onPart(part), onHole(hole|null), onHover(hole|null) */
  CF.createBench = async function (canvas, opts) {
    const { T, OrbitControls, RoundedBox, Room, tidyWires, flowing: { newFlow, beadCount, stepFlows, beadSize }, led: { ledLight, ledHalo, ledPool, LED_GLOW }, look: art, Loader } = await load();
    const models = await loadModels(T, Loader, art);
    const THICK = art.BOARD_THICK, TABLE = -THICK - .02;      // the top of the board is at height 0, and it lies on the table
    // opts.bleed: draw on a bigger sheet laid over the page, so a turned board or a falling battery is never cut off at the edge of
    // its box. The canvas itself stays where it is: it sets the size and takes the pointer, and the sheet lets every click through.
    const sheet = opts.bleed ? document.createElement('canvas') : canvas, over = { l: 0, t: 0, r: 0, b: 0 };
    if (opts.bleed) { sheet.className = 'bench-sheet'; sheet.setAttribute('aria-hidden', 'true'); }
    const renderer = new T.WebGLRenderer({ canvas: sheet, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.capture });
    renderer.setPixelRatio(opts.capture ? 1 : Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 5, 400);
    const pm = new T.PMREMGenerator(renderer), room = new Room(); scene.environment = pm.fromScene(room, .04).texture; scene.environmentIntensity = .38; pm.dispose();
    const sun = new T.DirectionalLight('#fff', 2.5); sun.position.set(-10, 34, 12); sun.target.position.set(10, 0, 0); sun.castShadow = true;      // aimed between the board and the battery beside it, so its shadow area holds both
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 100 }); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    scene.add(sun, sun.target, new T.HemisphereLight('#fff', '#d9d5c8', .35));

    const std = (color, rough = .55, metal = 0, extra) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    const M = { steel: std('#b9bcbe', .3, .9), black: std('#1d1f21', .5), body: std('#dcc095', .6), shell: std('#f7f7f4', .6), grey: std('#8d9194', .5), copper: std('#c8803f', .35, .7) };
    const shared = new Set(Object.values(M)); Object.values(models).forEach(m => { m.scene.traverse(o => o.material && shared.add(o.material)); if (m.legs) shared.add(m.legs); });
    const BATTERY = [18.7, 5.5];      // where the battery lies when its circuit does not say
    const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
    const cyl = (r, h, s = 28, r2 = r) => new T.CylinderGeometry(r2, r, h, s);

    const tube = (curve, r, mat, seg = 28) => { const m = new T.Mesh(new T.TubeGeometry(curve, seg, r, 8), mat); m.castShadow = true; return m; };
    const v3 = (x, y, z) => new T.Vector3(x, y, z);
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .26 })); floor.rotation.x = -Math.PI / 2; floor.position.y = TABLE; floor.receiveShadow = true;
    const board = new T.Group(), [base, top] = art.boardMeshes(T, { ...BOARD, map: art.boardTexture(T, art.boardPrint({ ...BOARD, holes: allHoles() })) }); board.add(base, top, ...art.boardEdges(T, BOARD));
    // the board, its parts and the battery stand on a plate that can be spun round; what lies on the table stays where it is
    const PIVOT = 6, plate = new T.Group(), circuit = new T.Group(); plate.position.x = PIVOT; circuit.position.x = -PIVOT; plate.add(circuit); circuit.add(board); scene.add(plate, floor);
    const root = new T.Group(), marks = new T.Group(); circuit.add(root, marks);

    /* opts.traces: copper lines of a circuit board run out from under the breadboard over the table, with light running along some of them */
    let stepTraces = null;
    if (opts.traces) {
      const Y = TABLE + .02, WIDE = .07, ways = [];
      // each side sends out bundles that lean away from the middle; the outer lines bend first, so none ever cross
      const side = (half, edge, n, turn, long) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        if ((i * 7 + (s > 0 ? 3 : 0) + n) % 5 === 4) continue;                       // gaps make it look laid out, not combed
        const u = (i + .6) / n * half, out = edge + .8 + (n - 1 - i) * .5, lean = .9 + i * i * .06 + i * .5, end = 1 + ((i * 5 + n + (s > 0 ? 2 : 0)) % 4) * 1.1 * long;
        ways.push([[s * u, edge - 1.5], [s * u, out], [s * (u + lean), out + lean], [s * (u + lean), out + lean + end]].map(([a, o]) => turn(a, o)));
      } };
      side(14.6, 10, 9, (a, o) => [a, o], 4.2); side(14.6, 10, 9, (a, o) => [a, -o], .7);
      side(8.6, 16, 6, (a, o) => [-o, a], 1.2); side(8.6, 16, 6, (a, o) => [o, a], 1);
      const at = [], tone = [], idx = [], far = (x, z) => Math.max(0, 1 - Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - 16), Math.max(0, Math.abs(z) - 10)) - 3) / (z > 10 ? 40 : 24));
      const quad = (pts) => { const k = at.length / 3; pts.forEach(([x, z]) => { at.push(x, Y, z); tone.push(1, 1, 1, far(x, z)); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const ring = (x, z, r0, r1) => { for (let i = 0; i < 20; i++) { const p = (r, j) => [x + r * Math.cos(j * Math.PI / 10), z + r * Math.sin(j * Math.PI / 10)]; quad([p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)]); } };
      ways.forEach((w, n) => {
        for (let i = 0; i < 3; i++) { const [a, b] = [w[i], w[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * WIDE / 2, nz = (b[0] - a[0]) / L * WIDE / 2, m = Math.ceil(L / 2);
          for (let j = 0; j < m; j++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], c = q(j / m), d = q((j + 1) / m); quad([[c[0] + nx, c[1] + nz], [c[0] - nx, c[1] - nz], [d[0] - nx, d[1] - nz], [d[0] + nx, d[1] + nz]]); } }
        const [x, z] = w[3], v = [Math.sign(w[3][0] - w[2][0]), Math.sign(w[3][1] - w[2][1])]; n % 3 ? ring(x + v[0] * .28, z + v[1] * .28, .2, .3) : ring(x + v[0] * .2, z + v[1] * .2, 0, .25);
      });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(at, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(tone, 4)); geo.setIndex(idx);
      const lines = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#a87700', vertexColors: true, transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide, toneMapped: false })); lines.raycast = () => { }; scene.add(lines);
      // the light: a bright head with a fading tail, on every fourth line
      const runs = ways.filter((_, i) => i % 4 === 1).map((w, i) => ({ w, L: w.slice(1).reduce((t, q, k) => t + Math.hypot(q[0] - w[k][0], q[1] - w[k][1]), 0), t: (i * .37) % 1, v: 5.5 + i % 3 * 1.4 }));
      const TAIL = 34, spark = new T.BufferGeometry(), sp = new Float32Array(runs.length * TAIL * 3), sc = new Float32Array(runs.length * TAIL * 4);
      spark.setAttribute('position', new T.BufferAttribute(sp, 3)); spark.setAttribute('color', new T.BufferAttribute(sc, 4));
      const dots = new T.Points(spark, new T.PointsMaterial({ size: 2.6, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, map: labelTexture(T, 64, 64, c => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.2, 'rgba(255,255,255,1)'); q.addColorStop(.34, 'rgba(255,253,232,.6)'); q.addColorStop(.6, 'rgba(255,248,200,.2)'); q.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }) }));
      dots.frustumCulled = false; dots.raycast = () => { }; dots.renderOrder = 2; scene.add(dots);
      // two spare jumper wires lie on the table: soft wire, black plugs, a steel pin at each end
      const spare = (pts, color) => {
        const c = new T.CatmullRomCurve3(pts.map(([x, z, y = .2]) => v3(x, TABLE + y, z)), false, 'centripetal'); scene.add(tube(c, .22, std(color, .45), 80));
        [0, 1].forEach(t => {
          const p = c.getPoint(t), d = c.getTangent(t).multiplyScalar(t ? 1 : -1).setY(0).normalize(), end = new T.Group(); end.position.copy(p).setY(TABLE + .42); end.quaternion.setFromUnitVectors(v3(0, 1, 0), d);
          end.add(mesh(cyl(.3, .5, 20, .4), M.black, 0, .1, 0), mesh(cyl(.42, 2.5, 20), M.black, 0, 1.5, 0), mesh(cyl(.1, 1.5, 12), M.steel, 0, 3.4, 0)); scene.add(end);
        });
      };
      spare([[21, 15], [25, 13.2], [29, 15.6], [33, 19.5], [38, 19]], CF.WIRE.green); spare([[23.5, 20.5], [26.5, 18], [29.6, 14.9, .67], [33.5, 12.6], [38, 14]], CF.WIRE.red);
      let power = 0;
      stepTraces = dt => {
        const bat = parts.find(p => p.type === 'battery'); power += ((bat && !bat.off ? 1 : 0) - power) * Math.min(1, dt * 3 + (calm.matches ? 1 : 0));
        runs.forEach((R, i) => { R.t = (R.t + dt * R.v / (R.L + 9)) % 1; for (let j = 0; j < TAIL; j++) {
          let d = R.t * (R.L + 9) - j * .22, k = (i * TAIL + j), show = d > 1.6 && d < R.L; let n = 0, x = R.w[0][0], z = R.w[0][1];
          if (show) for (; n < 3; n++) { const a = R.w[n], b = R.w[n + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) { x = a[0] + (b[0] - a[0]) * d / l; z = a[1] + (b[1] - a[1]) * d / l; break; } d -= l; }
          sp.set([x, Y + .02, z], k * 3); sc.set([1, 1, 1, show ? power * (1 - j / TAIL) ** 1.6 * Math.min(1, far(x, z) * 2) : 0], k * 4);
        } });
        spark.attributes.position.needsUpdate = spark.attributes.color.needsUpdate = true;
      };
    }

    const leg = (g, x, z, y) => g.add(mesh(cyl(.09, y + .5, 8), M.steel, x, (y - .5) / 2, z));

    const sim = new CF.Sim([]);
    let parts = [], built = new Map(), dirty = true, dead = false, tick = 0;

    // jumper wires lie the way the editor's Tidy wires lays them: flat, in straight runs with square corners, around the parts.
    // An end may be drawn in another hole of the same strip, which is the same connection; the part itself keeps the hole it was given
    const LOW = .4; let lanes = new Map();
    function bent(pts) {                 // straight stretches with rounded corners
      const wide = pts.length > 4 ? .5 : .3, c = new T.CurvePath(); let cur = pts[0];
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i], a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), r = Math.min(wide, a.length() * .45, b.length() * .45);
        a.setLength(r).add(p); b.setLength(r).add(p);
        if (cur.distanceTo(a) > 1e-5) c.add(new T.LineCurve3(cur, a)); c.add(new T.QuadraticBezierCurve3(a, p, b)); cur = b;
      }
      c.add(new T.LineCurve3(cur, pts[pts.length - 1])); return c;
    }
    function layWires(rest) {            // rest: the parts already built, by id
      const solid = [], legs = parts.filter(p => p.type !== 'wire').flatMap(CF.holes);
      const strip = h => { const { row, col, rail } = CF.parse(h); return rail ? Array.from({ length: 30 }, (_, i) => row + (i + 1)).filter(CF.parse) : [...(row <= 'e' ? 'abcde' : 'fghij')].map(r => r + col); };
      const end = h => { const all = strip(h); return { spots: all.map(k => { const [x, z] = pos(k); return { x, y: 0, z, key: k }; }), now: all.indexOf(h) }; };
      rest.forEach(({ box }, id) => { if (box) solid.push({ id, onBoard: true, x1: box.min.x, x2: box.max.x, z1: box.min.z, z2: box.max.z, top: box.max.y }); });
      const plan = tidyWires({ boards: [{ x1: -BOARD.w / 2, x2: BOARD.w / 2, z1: -BOARD.d / 2, z2: BOARD.d / 2 }], topY: 0, parts: solid, legs, wires: parts.filter(p => p.type === 'wire' && !p.via).map(p => ({ id: p.id, a: end(p.a), b: end(p.b) })) });
      lanes = new Map([...plan].map(([id, r]) => [id, [[r.a.x, -.1, r.a.z], ...(r.joints.length ? r.joints : [r.a, r.b].map(s => ({ ...s, y: LOW }))).map(j => [j.x, j.y, j.z]), [r.b.x, -.1, r.b.z]]]));
      for (const p of parts) if (p.via) { const [a, b] = [pos(p.a), pos(p.b)]; lanes.set(p.id, [[a[0], -.15, a[1]], ...(p.via.length ? p.via : [a, b]).map(([x, z]) => [x, LOW, z]), [b[0], -.15, b[1]]]); }
    }

    function build(p) {
      const g = new T.Group(); g.userData.part = p; let path = null, update = null;
      const stand = (x, z, rot, type = p.type) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = rot; const m = models[type].scene.clone(true); o.add(m); g.add(o); return { o, m }; };
      const role = (m, r, name) => { let f; m.traverse(o => { if (o.userData.role === r) f = o; }); f.name = name; return f; };
      if (p.type === 'pot') {
        const [x, z] = pos(p.at), knob = role(stand(x + 1, z + 1, Math.PI).m, 'knob', 'knob');
        update = () => { knob.rotation.y = (p.pos - .5) * TURNS; };
      } else if (p.type === 'timer') {
        stand(pos(p.at)[0] + 1.5, 0, 0);
      } else {
        const [ax, az] = pos(p.a), [bx, bz] = pos(p.b), len = Math.hypot(bx - ax, bz - az) || 1, ang = -Math.atan2(bz - az, bx - ax);
        const mid = new T.Group(); mid.position.set((ax + bx) / 2, 0, (az + bz) / 2); mid.rotation.y = ang; g.add(mid);
        if (p.type === 'wire') {
          const c = bent((lanes.get(p.id) || [[ax, -.1, az], [ax, LOW, az], [bx, LOW, bz], [bx, -.1, bz]]).map(q => v3(...q)));
          g.add(tube(c, .15, std(CF.WIRE[p.color], .45), Math.round(c.getLength() * 4) + 32)); path = c;
        } else if (p.type === 'battery') {
          const [X, Z] = p.mid ?? BATTERY, { o, m } = stand(X, Z, Math.PI); o.position.y = -THICK;      // it lies on the table beside the board, with its snap cap towards it
          // a red and a black wire leave the cap, each next to its own terminal, and go to the board in one curve, as in the editor (batteryLead)
          const lead = (pin, side, hx, hz, color) => {
            const r = art.LEADS[pin].root, from = v3(X - r[0], r[1] - THICK, Z - r[2]), to = v3(hx, -.15, hz), h = Math.min(12, Math.max(1.4, 1 + Math.hypot(to.x - from.x, to.z - from.z) * .16));
            const c = new T.CubicBezierCurve3(from, from.clone().addScaledVector(v3(-.22, 1, 0).normalize(), Math.max(h, 4.5)).add(v3(0, 0, side)), to.clone().add(v3(0, h, 0)), to);
            const t = tube(c, .24, std(CF.WIRE[color], .45), 56); t.userData.lead = { curve: c, color: CF.WIRE[color] }; g.add(t); return c;
          };
          const plus = lead('pos', 1, ax, az, 'red'), minus = lead('neg', -1, bx, bz, 'black');
          // out of the + terminal to the board, then from the board back into the - terminal
          path = { runs: 2, getLength: () => plus.getLength() + minus.getLength(), getPointAt(t, v) { return t < .5 ? plus.getPointAt(t * 2, v) : minus.getPointAt(2 - t * 2, v); } };
          // another voltage is written over the 9 V in the print (blender/textures/battery_label.png)
          let label, shown = 9; m.traverse(q => { if (q.material?.name === 'Battery_Label') label = q; }); const print = label.material;
          update = () => {
            if (shown === p.volts) return; shown = p.volts; if (label.material !== print) { label.material.map.dispose(); label.material.dispose(); } label.material = print; if (shown === 9) return;
            const im = print.map.image, map = labelTexture(T, im.width, im.height, c => {
              c.drawImage(im, 0, 0); c.fillStyle = `rgb(${[...c.getImageData(20, 20, 1, 1).data].slice(0, 3)})`; c.fillRect(60, 290, 740, 280); c.fillStyle = '#fff'; c.font = '700 336px "Familjen Grotesk",sans-serif'; c.textAlign = 'center'; c.fillText(+shown.toFixed(1) + ' V', 430, 542, 700);
            });
            map.flipY = false; for (const k of ['wrapS', 'wrapT']) map[k] = print.map[k]; label.material = print.clone(); label.material.map = map;
          };
        } else if (p.type === 'resistor' || p.type === 'capacitor') {
          // the body lies halfway between its legs, or where `mid` says; the legs are bent to their holes
          const cap = p.type === 'capacitor', [x, z, rot] = p.mid ? [p.mid[0], p.mid[1], p.mid[2] * Math.PI / 2] : [(ax + bx) / 2, (az + bz) / 2, ang + (cap ? Math.PI : 0)], { o, m } = stand(x, z, rot);
          const cos = Math.cos(rot), sin = Math.sin(rot), own = (hx, hz) => ({ x: (hx - x) * cos - (hz - z) * sin, z: (hx - x) * sin + (hz - z) * cos }), ends = [own(ax, az), own(bx, bz)];
          (cap ? ['pos', 'neg'] : ['p1', 'p2']).forEach((pin, i) => { const q = new T.Mesh(art.legGeometry(T, art.legPoints(art.LED_LEGS[p.type][pin], ends[i])), models[p.type].legs); q.castShadow = q.receiveShadow = true; o.add(q); });
          if (!cap) {
            const bands = []; m.traverse(q => { const k = /^Band([1-4])$/.exec(q.material?.name); if (k) { q.material = q.material.clone(); q.material.metalness = k[1] === '4' ? .8 : 0; bands[k[1] - 1] = q.material; } });
            update = () => { [...CF.bands(p.ohms).map(d => CF.BANDHEX[d]), '#c9a227'].forEach((c, i) => bands[i].color.set(c)); };
            // beads run level along the wire and half out of the body: inside it they would drop out of sight and seem to stop
            const y = art.WIRE_LEGS.resistor.y + .3, c = new T.CurvePath(), [a, b] = ends, P = [v3(a.x, -.1, a.z), v3(a.x, y, a.z), v3(Math.sign(a.x), y, 0), v3(Math.sign(b.x), y, 0), v3(b.x, y, b.z), v3(b.x, -.1, b.z)];
            for (let i = 0; i < 5; i++) if (P[i].distanceTo(P[i + 1]) > 1e-4) c.add(new T.LineCurve3(P[i], P[i + 1]));
            o.updateMatrix();                                                      // not its place in the world: the whole scene can be raised or turned, and the beads with it
            path = { getLength: () => c.getLength(), getPointAt: (t, v) => v.copy(c.getPointAt(t)).applyMatrix4(o.matrix) };
          }
        } else if (p.type === 'led') {
          const col = CF.LED[p.color].hex, mat = art.ledPlastic(T, col), body = new T.Group(); mid.add(body); body.rotation.y = Math.PI;      // its anode is the leg at a
          const lens = mesh(art.ledLens(T), mat); lens.renderOrder = 2; body.add(lens, ...art.ledInside(T, M.steel));
          Object.values(art.LED_LEGS.led).forEach(leg => { const x = Math.sign(leg.x) * len / 2; const m = new T.Mesh(art.legGeometry(T, art.legPoints({ ...leg, x, root: Math.max(-1, Math.min(1, x)) })), M.steel); m.castShadow = m.receiveShadow = true; body.add(m); });
          const inner = ledLight(T, mat, lens.geometry.boundingBox); inner.color(p.color);
          const air = ledHalo(T, 9.6), halo = air.material; halo.color.set((LED_GLOW[p.color] ?? [col])[0]); halo.toneMapped = false; air.visible = true; air.position.y = 3.5; air.renderOrder = 1; air.userData.glow = true; mid.add(air);
          // on the board: the light colours the white plastic, strongest right under the LED, and leaves the holes dark
          const wash = new T.Color(col).lerp(new T.Color('#fff'), .12);
          const pool = ledPool(T, 17); pool.material.color.copy(wash);
          pool.position.y = .03; pool.userData.glow = true; mid.add(pool);
          // and a real lamp, so the parts around it pick up the colour on the side that faces it
          const lamp = parts.filter(q => q.type === 'led').indexOf(p) < 6 ? new T.PointLight(col, 0, 16, 1.7) : null; if (lamp) { lamp.position.y = 3.7; lamp.userData.glow = true; mid.add(lamp); }
          let glow = 0;
          update = (now) => { const b = Math.min(1, Math.sqrt(Math.max(0, sim.state[p.id]?.i || 0) / .018)); glow += (b - glow) * (now ? 1 : .35); mat.color.set(col).multiplyScalar(.6 + glow * .4); inner.lit(glow); halo.opacity = glow * .7; pool.material.opacity = glow * .8; if (lamp) lamp.intensity = glow * 26; opts.onGlow?.(p, glow); return Math.abs(b - glow) > .01; };
          // no beads here: the legs are so short that they would only bob in place, and the light already shows the current
        } else if (p.type === 'switch') {
          const lev = role(stand(ax, az, ang).m, 'slider', 'lever'), WAY = .42, goal = () => (p.on ? WAY : -WAY);      // its middle leg stands in a, and the lever goes to b
          lev.position.x = goal(); lev.userData.way = 2 * WAY;
          update = () => { const d = goal() - lev.position.x; lev.position.x += Math.abs(d) < .01 ? d : d * .4; return d !== 0; };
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
      let box = null;                    // what the wires go around: the solid part, not the light an LED throws on the board
      if (p.type !== 'wire' && p.type !== 'battery') { box = new T.Box3(); g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && o.castShadow) box.union(new T.Box3().setFromObject(o)); }); }
      return { g, box, path, update, len: path ? path.getLength() : 0, flow: newFlow(), sig: sig(p) };
    }
    // geometry only depends on these; value changes go through update()
    const sig = p => [p.type, p.a, p.b, p.at, p.color, p.mid, p.type === 'wire' && lanes.get(p.id)].join();
    const drop = o => o.traverse(m => { if (!m.userData.kept) m.geometry?.dispose(); if (m.material && !shared.has(m.material)) { m.material.map?.dispose(); m.material.dispose(); } });

    function setParts(next) {
      parts = next; sim.load(parts);
      const keep = new Map();
      const wire = p => p.type === 'wire', add = p => {
        let b = built.get(p.id);
        if (b && b.sig === sig(p) && b.g.userData.part === p) built.delete(p.id);
        else b = build(p);
        root.add(b.g); keep.set(p.id, b);
      };
      parts.filter(p => !wire(p)).forEach(add); layWires(keep); parts.filter(wire).forEach(add);
      built.forEach(b => { root.remove(b.g); drop(b.g); });
      built = keep; findSteady(); sim.run(.02); dirty = true; tick = 0; if (selected) select(selected);
    }

    // beads that show current
    const beads = new T.InstancedMesh(new T.SphereGeometry(.34, 14, 10), new T.MeshStandardMaterial({ color: '#ffc928', emissive: '#ffb400', emissiveIntensity: .5, roughness: .4 }), 420);
    beads.frustumCulled = false; beads.raycast = () => { }; circuit.add(beads);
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
      nets.forEach(n => /^[+-]/.test(n) ? add(0, ROWZ[n], 29.6, .8, markMat.strip) : add(+n.slice(1) - 15.5, n[0] === 'T' ? 3.5 : -3.5, .8, 4.9, markMat.strip));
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
      const togo = turn ? (1 - turn.t) ** 2 : 0, d = distance(), c = Math.cos(view.el), az = view.az + togo * TURN; ctl.target.set(...view.target);
      cam.position.set(view.target[0] + d * c * Math.sin(az), view.target[1] + d * Math.sin(view.el), view.target[2] + d * c * Math.cos(az));
      ctl.minDistance = d * .35; ctl.maxDistance = d * 1.8; ctl.update(); dirty = true;
    }
    /* where to stand so the board and every part on it sit in the middle, with the same space left on each side */
    function fitted(v) {
      if (!v.fit || !W || !H) return v;
      // v.steady: every view the board is shown from. All are seen from the same distance, so it never grows or shrinks between them
      const own = fitOne(v), far = (v.steady || []).map(s => fitOne({ ...v, ...s })).reduce((a, b) => b.h > a.h ? b : a, own);
      return { ...own, w: far.w, h: far.h };
    }
    function fitOne(v, given) {
      const pts = given ?? [], box = new T.Box3();
      const add = o => { if (!o.isMesh || !o.castShadow) return; box.setFromObject(o); for (let i = 0; i < 8; i++) pts.push(v3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)); };
      scene.updateMatrixWorld(true); if (!given) { add(base); root.traverse(add); }
      const eye = new T.PerspectiveCamera(cam.fov, W / H, 1, 900), aim = v3(6, 0, 0), dir = v3(Math.cos(v.el) * Math.sin(v.az), Math.sin(v.el), Math.cos(v.el) * Math.cos(v.az)), q = v3(0, 0, 0);
      const pad = v.fit * Math.min(W, H), tan = Math.tan(cam.fov * Math.PI / 360); let d = 90;
      for (let k = 0; k < 12; k++) {
        eye.position.copy(aim).addScaledVector(dir, d); eye.lookAt(aim); eye.updateMatrixWorld(true);
        let l = 9, r = -9, b = 9, t = -9; for (const p of pts) { q.copy(p).project(eye); l = Math.min(l, q.x); r = Math.max(r, q.x); b = Math.min(b, q.y); t = Math.max(t, q.y); }
        aim.addScaledVector(q.setFromMatrixColumn(eye.matrixWorld, 0), (l + r) / 2 * d * tan * W / H).addScaledVector(q.setFromMatrixColumn(eye.matrixWorld, 1), (b + t) / 2 * d * tan);
        d *= Math.max((r - l) / 2 * W / (W - 2 * pad), (t - b) / 2 * H / (H - 2 * pad));
      }
      d /= v.size || 1;                                      // size .8 draws it at 80% of the room there is
      return { ...v, target: aim.toArray(), w: 2 * d * tan * W / H, h: 2 * d * tan, shift: null };
    }
    let glide = null;
    function setView(v, animate, secs) {   // secs: a slow move that also starts gently, for views that change by themselves
      const from = { ...view, az: Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), el: Math.asin((cam.position.y - ctl.target.y) / cam.position.distanceTo(ctl.target)) };
      const to = fitted({ ...view, ...v }); if (animate) turn = null;
      if (!animate || calm.matches) { glide = null; view = to; resize(true); return; }
      glide = { from, to, t: 0, secs };
    }
    let W = 0, H = 0;
    function resize(force) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (!force && w === W && h === H)) return;
      const refit = view.fit && (w !== W || h !== H); if (refit) { W = w; H = h; glide = null; view = fitted(view); force = true; }
      const first = !W || force; const old = first ? 1 : cam.position.distanceTo(ctl.target) / distance();
      W = w; H = h; cam.aspect = w / h;
      if (opts.bleed) {
        const r = canvas.getBoundingClientRect(), page = document.documentElement.clientWidth, up = opts.bleed.top ?? .45, down = opts.bleed.bottom ?? .45;
        Object.assign(over, { l: Math.round(Math.max(0, Math.min(r.left, w * .3))), r: Math.round(Math.max(0, Math.min(page - r.right, w * .3))), t: Math.round(h * up), b: Math.round(h * down) });
        sheet.style.cssText = `position:absolute;left:${canvas.offsetLeft - over.l}px;top:${canvas.offsetTop - over.t}px;width:${w + over.l + over.r}px;height:${h + over.t + over.b}px;max-width:none;margin:0;opacity:1;pointer-events:none;z-index:${opts.bleed.under ? 0 : 2}`;
      }
      const fw = w + over.l + over.r, fh = h + over.t + over.b; renderer.setSize(fw, fh, false);
      const s = view.shift || [0, 0]; if (view.shift || opts.bleed) cam.setViewOffset(w, h, -s[0] * w - over.l, -s[1] * h - over.t, fw, fh); else cam.clearViewOffset();
      cam.updateProjectionMatrix();
      if (first) place(); else { cam.position.sub(ctl.target).setLength(distance() * old).add(ctl.target); dirty = true; }
    }

    // pointer
    const ray = new T.Raycaster(), ptr = new T.Vector2();
    const cast = e => { const r = sheet.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam); };
    const partAt = e => { cast(e); return ray.intersectObjects(root.children, true)[0]?.object.userData.part || null; };
    function holeAt(e) {
      cast(e); const hit = ray.intersectObject(top)[0]; if (!hit) return null;
      let best = null, bd = .75;
      for (const r in ROWZ) { const d = Math.abs(ROWZ[r] - hit.point.z); if (d < bd) { bd = d; best = r; } }
      if (!best) return null;
      const h = best + Math.round(hit.point.x + (best.length > 1 ? 15 : 15.5)); return CF.parse(h) ? h : null;
    }
    // a knob is turned by taking hold of it and going round it, as on a real one. It stops at both ends
    const TURNS = Math.PI * 1.5, level = new T.Plane(), hub = v3(0, 0, 0), spotOn = v3(0, 0, 0); let turningKnob = null;
    function knobAt(e) {
      if (!opts.interactive || intro) return null; cast(e); const o = ray.intersectObjects(root.children, true)[0]?.object, p = o?.userData.part;
      return p?.type === 'pot' ? { p, knob: built.get(p.id).g.getObjectByName('knob') } : null;
    }
    /** the way from the middle of the knob to the pointer, as an angle seen from above; null right on the middle, where there is none */
    function bearing(e, knob) {
      cast(e); knob.getWorldPosition(hub); hub.y += 1.3; level.setFromNormalAndCoplanarPoint(v3(0, 1, 0), hub);
      if (!ray.ray.intersectPlane(level, spotOn)) return null; spotOn.sub(hub); return Math.hypot(spotOn.x, spotOn.z) < .3 ? null : Math.atan2(spotOn.z, spotOn.x);
    }
    canvas.addEventListener('pointerdown', e => {
      if (e.button || !e.isPrimary) return; const k = knobAt(e); if (!k) return;
      turningKnob = { ...k, id: e.pointerId, was: bearing(e, k.knob), pos: k.p.pos, look: ctl.enabled }; ctl.enabled = false; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
    }, { capture: true });
    canvas.addEventListener('touchstart', e => { if (turningKnob) e.preventDefault(); }, { passive: false });      // the finger turns the knob and not the page
    canvas.addEventListener('pointermove', e => {
      const k = turningKnob; if (k?.id !== e.pointerId) return; const now = bearing(e, k.knob);
      if (now !== null && k.was !== null) {
        k.pos -= Math.atan2(Math.sin(now - k.was), Math.cos(now - k.was)) / TURNS; const pos = Math.min(1, Math.max(opts.lowest ?? 0, k.pos)); k.pos = Math.min(1.12, Math.max((opts.lowest ?? 0) - .12, k.pos));
        if (pos !== k.p.pos) { k.p.pos = pos; if (opts.onTurn) opts.onTurn(k.p); else api.refresh(); }
      }
      k.was = now;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => { if (turningKnob?.id !== e.pointerId) return; ctl.enabled = turningKnob.look; turningKnob = null; canvas.style.cursor = 'grab'; });
    let down = null;
    const on = (t, f) => canvas.addEventListener(t, f);
    on('pointerdown', e => {
      if (turningKnob) { down = null; return; }
      down = [e.clientX, e.clientY]; glide = turn = null;
      const r = canvas.getBoundingClientRect(), middle = .5 + (view.shift?.[1] || 0);   // the board can sit below the canvas centre
      if (e.isPrimary) fromTop = e.clientY < r.top + r.height * middle;
    });
    on('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; down = null;
      if (opts.onHole?.(holeAt(e))) return;
      const p = partAt(e); if (opts.onPart) opts.onPart(p); else if (p && 'on' in p) { p.on = !p.on; if (opts.onToggle) opts.onToggle(p); else api.refresh(); }
    });
    on('pointermove', e => { if (e.buttons) return; if (opts.onHover) opts.onHover(holeAt(e)); const p = partAt(e); canvas.style.cursor = opts.cursor?.() || (p && ('on' in p || opts.onPart) ? 'pointer' : p?.type === 'pot' && opts.interactive ? 'grab' : opts.interactive ? 'grab' : ''); });
    on('pointerleave', () => opts.onHover?.(null));

    // opening: parts fall into their holes one after another, chips first and the battery last
    let intro = null;
    const FALL = .46, GAP = .085, HIGH = 24, ORDER = { timer: 0, capacitor: 1, resistor: 2, led: 3, wire: 4, battery: 6 };
    // the board turns by this much meanwhile and comes to rest as the last part lands; taking hold of it stops the turn
    const TURN = -1.35;
    /** the bare board exactly where it stands once these parts are on it */
    function stand(list) {
      setParts(list); turn = null; setView({});
      built.forEach(b => b.g.visible = false); dirty = true;
    }
    function dropIn(done, turning = true) {
      if (calm.matches) { built.forEach(b => b.g.visible = true); dirty = true; return done?.(); }
      const list = [...built.values()].sort((a, b) => (ORDER[a.g.userData.part.type] ?? 5) - (ORDER[b.g.userData.part.type] ?? 5));
      list.forEach(b => { const p = b.g.userData.part; b.g.visible = false; b.home = p.type !== 'battery' && pos(p.at || p.a); });
      intro = { list, t: -.35, done }; if (turning) turn = { t: 0, secs: .35 + (list.length - 1) * GAP + FALL * 1.5 }; place();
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

    /* the robot of the "Animate with robot" screen builds the circuit here. It works on a floor at height 0, so the whole scene is raised to it */
    let show = null;
    const pixels = p => { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * (W + over.l + over.r) - over.l, y: (1 - q.y) / 2 * (H + over.t + over.b) - over.t }; };
    /** turns the circuit by hand to this angle, in radians */
    let whirling = null;
    function spin(angle) { whirling = null; plate.rotation.set(0, angle, 0); dirty = true; wake(); }
    /** lets it whirl on from there: so many times round, slower and slower, until it stands as before */
    function whirl(times = 2, secs = 3.4) { whirling = { from: plate.rotation.y, t: 0, times, secs }; dirty = true; wake(); }
    function stepWhirl(dt) {
      const w = whirling; w.t = Math.min(1, w.t + dt / w.secs); const left = 1 - w.t, a = w.from + (w.times * 2 * Math.PI - w.from) * (1 - left ** 2.7), tip = .035 * left ** 1.5 * Math.min(1, w.t * 14);
      plate.rotation.set(tip * Math.sin(a * 1.3), a, tip * Math.cos(a * 1.3)); plate.position.y = tip * 26; dirty = true;      // it wobbles, as something heavy that was pushed hard does
      if (w.t === 1) { whirling = null; plate.rotation.set(0, 0, 0); plate.position.y = 0; }
    }
    /** the front left corner of the board, in pixels inside the canvas, and the direction (0 is towards the reader) in which it moves when the circuit turns */
    function corner(atRest) {      // atRest: where it is when the circuit does not turn
      cam.updateMatrixWorld(); const d = v3(-16 - PIVOT, -THICK / 2, 10).applyAxisAngle(v3(0, 1, 0), atRest ? 0 : plate.rotation.y), p = d.clone().add(v3(PIVOT, 0, 0)), az = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z);
      return { ...pixels(p), az: Math.atan2(d.x * Math.sin(az) + d.z * Math.cos(az), -(d.x * Math.cos(az) - d.z * Math.sin(az))) };
    }
    /** the way from this part, off the back of the board, along its back and down its left side to the front left corner, in pixels inside the canvas. It stays away from the battery.
     *  near: how large something is there compared with the front left corner, as what is further away looks smaller */
    function around(id) {
      scene.updateMatrixWorld(true); cam.updateMatrixWorld(); const box = new T.Box3().setFromObject(base), OUT = 2.6, CUT = 3;      // how far it stays away, and how much of the corners it cuts off
      const l = box.min.x - OUT, b = box.min.z - OUT, f = box.max.z + OUT, x = built.get(id).g.getObjectByName('lever').getWorldPosition(v3(0, 0, 0)).x - 4;
      const pts = [[x, b], [l + CUT, b], [l, b + CUT], [l, f - CUT]].map(([x, z]) => v3(x, TABLE, z)), front = cam.position.distanceTo(pts.at(-1));
      return pts.map(p => ({ ...pixels(p), near: front / cam.position.distanceTo(p) }));
    }
    /** how far down the page the table is, in pixels inside the canvas: along the front of the circuit, as seen from here. Left and right of the circuit it goes on as it is at its ends */
    function tableAt(x) {
      cam.updateMatrixWorld(); const B = (parts.find(p => p.type === 'battery')?.mid ?? BATTERY)[0], at = [[-17, 11], [17, 11], [-17, -11], [17, -11], [B - 1.2, 6.5], [B + 18.8, 6.5], [B + 18.8, -5.5]].map(([a, b]) => pixels(v3(a, TABLE, b))).sort((a, b) => a.x - b.x), front = [];
      for (const p of at) { while (front.length > 1) { const [a, b] = front.slice(-2); if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) < 0) break; front.pop(); } front.push(p); }
      if (x <= front[0].x) return front[0].y; const i = front.findIndex(p => p.x >= x); if (i < 0) return front.at(-1).y;
      const a = front[i - 1], b = front[i]; return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
    }
    function robotShow(createRobot, { nameOf, pace, longest, onBuilt, kind }) {
      const LIFT = -TABLE, holder = new T.Group(), bat = parts.find(p => p.type === 'battery'), glow = [], list = new Map([['board', { type: 'breadboard', model: board }]]), wires = new Map(), leads = new Map();
      holder.position.y = -LIFT; scene.position.y = LIFT; scene.add(holder);
      const wire = (id, curve, mesh, color) => wires.set(id, { mesh, color, length: curve.getLength(), ends: [new T.Object3D(), new T.Object3D()], curve: { getPointAt(u) { const p = curve.getPointAt(u).clone(); p.y += LIFT; return p; } } });
      built.forEach((b, id) => {
        const p = b.g.userData.part, o = []; b.g.traverse(m => o.push(m));
        if (p.type === 'wire') return wire(id, b.path, o.find(m => m.geometry?.type === 'TubeGeometry'), CF.WIRE[p.color]);
        // the battery is carried with its two leads hanging on it, which the robot then plugs in; and the light of an LED is no part of its body
        o.filter(m => m.userData.lead).forEach((m, i) => { root.add(m); wire(id + i, m.userData.lead.curve, m, m.userData.lead.color); leads.set(id + i, id); });
        o.filter(m => m.userData.glow).forEach(m => glow.push([m, m.parent]));
        list.set(id, { type: p.type, model: b.g });
      });
      const sw = parts.find(p => p.type === 'switch');
      const dark = off => { glow.forEach(([m, g]) => off ? g.remove(m) : g.add(m)); bat.off = off; if (sw) sw.on = !off; api.refresh(); };
      dark(true); scene.updateMatrixWorld(true);
      let flick = null;
      if (sw) { const lev = built.get(sw.id).g.getObjectByName('lever'), at = x => lev.parent.localToWorld(v3(x, lev.position.y + .3, 0)), k = lev.userData.way / 2; flick = { from: at(-k), to: at(k) }; }
      const robot = createRobot({ scene: holder, sun, parts: list, wires, isBoard: t => t === 'breadboard', leadOf: w => { const id = [...leads.keys()].find(k => wires.get(k) === w); return id === undefined ? null : { p: list.get(leads.get(id)), end: 0 }; }, nameOf, pace, longest, flick, kind });
      const night = () => { robot.night(document.documentElement.classList.contains('dark')); dirty = true; wake(); };
      night(); new MutationObserver(night).observe(document.documentElement, { attributeFilter: ['class'] });
      let shots = [], w = 0, h = 0, done = false, lit = false, clock = 0, act = null, next = null, wait = 0, swing = null;
      /** it arrives looking another way than it stood here: first it turns, and only then it goes on. az: as seen by the reader, 0 is towards them */
      const face = az => {
        robot.turned(0, 0, 0); swing = null; if (az == null) return;
        const d = az + view.az - robot.facing(stage.t), by = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(by) > .03) { swing = { by, t: 0, secs: .35 + Math.abs(by) * .32 }; robot.turned(by, 0, 0); }
      };
      const { encore, trick, flicked } = robot, rest = robot.end + 6, calmDown = () => { wait = 4 + Math.random() * 5; next = trick; };      // act: what it does now that the circuit is finished; next: what comes after the wait
      /** the circuit is on once it has pushed the switch over, except while it has it switched off for a moment */
      const light = () => { const on = stage.t >= flicked && !(encore && stage.t >= encore.off && stage.t < encore.on); if (on !== lit) { lit = on; dark(!on); } };
      const stage = show = {
        t: 0, on: false, robot,
        step(dt) {
          if (stage.on && swing) {
            clock += dt; swing.t = Math.min(1, swing.t + dt / swing.secs); const u = swing.t;
            robot.turned(swing.by * (1 - u * u * (3 - 2 * u)), Math.min(1, Math.abs(swing.by)) * Math.sin(u * Math.PI), dt); if (u === 1) face();
          } else if (stage.on) {
            stage.t += dt; clock += dt;
            if (act && stage.t >= act.t1) { act = null; stage.t = rest; calmDown(); }
            else if (!act && stage.t >= rest) { stage.t = rest; if (next && (wait -= dt) <= 0) { act = next; stage.t = act.t0; } }
            light(); if (stage.t >= robot.end && !done) { done = true; calmDown(); onBuilt?.(); }
          }
          if (w !== W || h !== H) {
            w = W; h = H;
            shots = robot.views.map(boxes => { const pts = []; boxes.forEach(({ min, max }) => { for (let i = 0; i < 8; i++) pts.push(v3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)); }); return { ...fitOne({ az: -.34, el: .56, fit: .03 }, pts), fit: 0 }; });
          } else if (!stage.on) return;
          robot.pose(stage.t, clock);
          const k = robot.closer(stage.t) * .55, [a, b] = shots, m = (x, y) => x + (y - x) * k;
          view = { ...b, w: m(a.w, b.w), h: m(a.h, b.h), target: b.target.map((y, i) => m(a.target[i], y)) }; place();
        },
        /** where the robot stands inside the canvas (where it begins, or where it was last), and how tall it is there, in pixels */
        spot(tall) { stage.step(0); cam.updateMatrixWorld(); const p = robot.duck.position, a = pixels(p), b = pixels(p.clone().setY(p.y + tall)); return { ...a, h: a.y - b.y }; },
        become(k) { const seen = robot.duck.visible; robot.become(k); robot.duck.visible = seen; robot.pose(stage.t, clock); dirty = true; wake(); },
        visible(yes) { robot.duck.visible = yes; robot.away = !yes; robot.pose(stage.t, clock); dirty = true; wake(); },
        start(az) { if (lit) dark(true); done = lit = false; act = next = null; stage.t = 0; face(az); stage.on = true; dirty = true; wake(); },
        finish() { face(); stage.on = true; stage.t = robot.end + 3; stage.step(0); stage.on = false; dirty = true; wake(); },
        /** stops where it is, and goes on from there */
        pause() { face(); stage.on = false; if (!done && stage.t > robot.leap) stage.t = robot.end; if (done) { act = null; stage.t = rest; light(); } },
        resume(az) { face(az); stage.on = true; stage.greet(); dirty = true; wake(); },
        /** the reader is back at the finished circuit: it shows the switch once more */
        greet() { if (stage.on && done && encore && !act) { stage.t = rest; next = encore; wait = .7; } },
        /** where it looks now, as seen by the reader */
        get facing() { return robot.facing(stage.t) + robot.twist - view.az; },
        get begun() { return stage.t > 0; }, get done() { return done; },
        get busy() { return stage.on && !done; },
      };
      resize(true); stage.step(0);
      return stage;
    }

    // loop, paused whenever the canvas is off screen
    let seen = false, raf = 0, last = 0;
    function frame(now) {
      raf = 0; if (dead || !seen) return;
      const gone = (now - last) / 1000 || 0, dt = Math.min(.05, gone); last = now;
      if (intro) stepIntro(Math.min(.12, gone));
      show?.step(Math.min(.12, gone));
      if (whirling) stepWhirl(Math.min(.12, gone));
      if (turn) { turn.t = Math.min(1, turn.t + Math.min(.12, gone) / turn.secs); place(); if (turn.t === 1) turn = null; }
      if (glide) {
        glide.t = Math.min(1, glide.t + (glide.secs ? Math.min(.12, gone) / glide.secs : dt / .7)); const k = glide.secs ? glide.t ** 3 * (glide.t * (glide.t * 6 - 15) + 10) : 1 - (1 - glide.t) ** 4, { from: a, to: b } = glide, m = (x, y) => x + (y - x) * k;
        view = { ...b, az: m(a.az, b.az), el: m(a.el, b.el), w: m(a.w, b.w), h: m(a.h, b.h), target: b.target.map((y, i) => m(a.target[i], y)) }; place(); if (glide.t === 1) { glide = null; }
      } else ctl.update();
      const steps = Math.min(12, Math.max(1, Math.round(dt / .004))); for (let i = 0; i < steps; i++) sim.step(dt / steps || .004);
      let busy = dirty; dirty = false; built.forEach(b => { if (b.update?.()) busy = true; });
      const n = drawBeads(calm.matches ? 0 : Math.min(.12, gone), calm.matches);   // keeps its pace on a slow machine
      stepTraces?.(calm.matches ? 0 : Math.min(.12, gone));
      if (busy) renderer.shadowMap.needsUpdate = true;                                // beads cast none, so they alone never need it
      if (busy || n || stepTraces || sim.parts.some(p => p.type === 'timer' || p.type === 'buzzer')) renderer.render(scene, cam);
      if (opts.onTick && now - tick > 90) { tick = now; opts.onTick(sim); }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && seen && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const ro = new ResizeObserver(() => { resize(); }), io = new IntersectionObserver(es => { const was = seen; seen = es[es.length - 1].isIntersecting; if (seen && !was) show?.greet?.(); dirty = true; wake(); });

    const api = {
      sim, setParts, setView, mark, select, stand, dropIn, endIntro, robotShow, spin, whirl, corner, around, tableAt,
      refresh() { sim.load(parts); findSteady(); built.forEach(b => b.update?.()); dirty = true; tick = 0; },
      /** where the lever of a switch is, or a place on the rim of a knob that goes round with it, in pixels inside the canvas. The place is at the front when the knob stands at `front` */
      handle(id, front = 0) {
        const b = built.get(id), o = b.g.getObjectByName(b.g.userData.part.type === 'pot' ? 'knob' : 'lever'); scene.updateMatrixWorld(); cam.updateMatrixWorld();
        const p = o.getWorldPosition(v3(0, 0, 0));
        if (o.name === 'knob') { const a = Math.atan2(cam.position.z - p.z, cam.position.x - p.x) - (b.g.userData.part.pos - front) * TURNS; p.add(v3(1.4 * Math.cos(a), .9, 1.4 * Math.sin(a))); } else p.y += .4;
        return pixels(p);
      },
      /** the part under the pointer */
      partAt,
      setFlow(f) { flow = f; dirty = true; },
      get view() { return view; },
      get beads() { return [...built].filter(([, b]) => b.path).map(([id, b]) => ({ id, len: b.len / (b.path.runs || 1), count: b.runs?.[0].count || 0, ...b.flow })); },
      // where every bead is on screen (-1 to 1), by part and bead: lets a test see what a visitor sees
      get spots() { const o = []; built.forEach((b, id) => { if (b.runs && b.flow.level) b.runs.forEach((R, r) => { const k = R.count; for (let j = 0; j < k; j++) { placeBead(R, (j + R.flow.phase) / k, tmp); const q = tmp.clone().project(cam); o.push([id + '.' + r, j, q.x, q.y, placeBead(R, (j + R.flow.phase) / k, tmp)]); } }); }); return o; },
      snapshot() { resize(true); sim.run(1.2); built.forEach(b => { (b.runs || [b]).forEach(R => R.flow.phase = .3); b.update?.(true); }); drawBeads(0, true); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); return sheet.toDataURL('image/webp', .86); },
      dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); ctl.dispose(); room.dispose?.(); renderer.dispose(); renderer.forceContextLoss(); if (sheet !== canvas) sheet.remove(); }
    };
    if (sheet !== canvas) canvas.after(sheet);
    setParts(opts.parts); resize(true); ro.observe(canvas); io.observe(canvas);
    return api;
  };
})(window.CF);
