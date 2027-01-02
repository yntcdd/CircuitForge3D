// What stands behind the circuit on the Animate screen: one plain colour, or a place modelled at life size in Blender (blender/places.py
// makes web/assets/backdrops), with its light worked out beforehand, and a table under the circuit that catches its shadows.
import * as THREE from 'three';

export const COLORS = { '#ffc928': 'Yellow', '#ffffff': 'White', '#d3d8da': 'Grey', '#8ecbf0': 'Light blue', '#8fd0a0': 'Green', '#f6a9bd': 'Pink', '#8d78d8': 'Purple', '#1d2228': 'Black' };
export const PLACES = { office: 'Office', workshop: 'Electronics workshop', forest: 'Forest', fantasy: 'Fantasy' };
export const isLook = v => Object.hasOwn(PLACES, v) || /^#[0-9a-f]{6}$/.test(v ?? '');

/** the colour to draw with so that this one is on screen after the tone mapping (the reverse of three's NeutralToneMapping) */
export function onScreen(hex) {
  const c = new THREE.Color(hex), top = Math.max(c.r, c.g, c.b), start = 0.76, d = 1 - start;
  if (top > start) { const p = Math.min(top, 0.985); c.multiplyScalar((d * d / (1 - p) - d + start) / top); }
  const low = Math.min(c.r, c.g, c.b), add = low >= 0.04 ? 0.04 : Math.sqrt(low / 6.25) - low;
  return c.set(c.r + add, c.g + add, c.b + add);
}

const FOLDER = 'assets/backdrops/', CM = 1 / .254;       // the places are modelled in centimetres; a bench unit is a tenth of an inch
const PLAIN = { office: '#cfc8be', workshop: '#b3a88f', forest: '#8f9c7c', fantasy: '#2c3358' };      // the colour until the place is there

/** the file blender/places_kit.py writes: a description, then the points of every piece, packed */
async function model(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  const data = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), long = new Uint32Array(data, 0, 1)[0];
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long))), at = 4 + long;
  // every column was stored as the steps from one point to the next, high bytes apart from low ones; the graphics card wants 4 bytes at a time
  const get = (Kind, [from, n, columns], wide = columns) => {
    const bytes = new Uint8Array(data, at + from, n * columns * Kind.BYTES_PER_ELEMENT), out = new Kind(n * wide), all = n * columns, size = Kind.BYTES_PER_ELEMENT;
    for (let c = 0; c < columns; c++) {
      let sum = 0;
      for (let i = 0, q = c * n; i < n; i++, q++) {
        let step = bytes[q];
        for (let b = 1; b < size; b++) step |= bytes[q + all * b] << (8 * b);
        out[i * wide + c] = sum += step;
      }
    }
    return out;
  };
  for (const p of head.parts) {
    const g = p.geometry = new THREE.BufferGeometry(), set = (name, a, size, whole, Attribute = THREE.BufferAttribute) => g.setAttribute(name, new Attribute(a, size, whole));
    set('position', get(Uint16Array, p.pos, 4), 4, true); set('normal', get(Int8Array, p.nor, 4), 4, true);
    if (p.uv) set('uv', get(Uint16Array, p.uv), 2, false, THREE.Float16BufferAttribute);
    if (p.uv1) set('lit', get(Uint16Array, p.uv1), 2, true); else set('lit', get(Uint8Array, p.col, 4), 4, true);
    g.setIndex(new THREE.BufferAttribute(get(p.wide ? Uint32Array : Uint16Array, p.idx), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), .9);
  }
  return head;
}

/** a material whose light was worked out beforehand (light: its picture, or null when the corner points have it); it only still mirrors what is around */
function litMaterial(d, light, head, pictures) {
  const picture = d.tex && pictures[d.tex];
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...d.color), roughness: d.rough, metalness: d.metal, side: light ? THREE.FrontSide : THREE.DoubleSide });
  if (picture) { [m.map, m.normalMap, m.roughnessMap] = picture; m.roughness = Math.min(1, d.rough * 1.6); m.normalScale.setScalar(d.bump); }
  if (d.alpha < 1) { m.transparent = true; m.opacity = d.alpha; m.depthWrite = false; }
  const haze = head.haze ?? ['#ffffff', 1e6, 2e6];
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lightPicture: { value: light }, hazeColor: { value: new THREE.Color(haze[0]) }, hazeFrom: { value: new THREE.Vector2(haze[1], haze[2]) }, cm: head.cm });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 lit; varying vec4 vLit; varying float vFar; uniform float cm;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLit = lit; vFar = length(mvPosition.xyz) / cm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vLit; varying float vFar; uniform sampler2D lightPicture; uniform vec3 hazeColor; uniform vec2 hazeFrom;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 stored = ${light ? 'texture2D(lightPicture, vLit.xy).rgb' : 'vLit.rgb'}; stored *= stored * ${head.top.toFixed(1)};
        reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectDiffuse = stored * material.diffuseColor;
        reflectedLight.indirectSpecular *= min(1., dot(stored, vec3(.33)) * ${light ? '2.2' : '.7'});`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor, (1. - exp(-max(0., vFar - hazeFrom.x) / hazeFrom.y)));');
  };
  m.customProgramCacheKey = () => `place${!!light}${head.top}`;
  return m;
}

/** something that shines by itself; a crystal is brighter where a side faces the eye */
function glowMaterial(d, head, twoSided) {
  const haze = head.haze ?? ['#ffffff', 1e6, 2e6];
  return new THREE.ShaderMaterial({
    side: twoSided ? THREE.DoubleSide : THREE.FrontSide, uniforms: { color: { value: new THREE.Color(...d.glow) }, hazeColor: { value: new THREE.Color(haze[0]) }, hazeFrom: { value: new THREE.Vector2(haze[1], haze[2]) }, cm: head.cm },
    vertexShader: 'varying vec3 vWay, vSide; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vWay = p.xyz; vSide = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 color, hazeColor; uniform vec2 hazeFrom; uniform float cm; varying vec3 vWay, vSide;
      void main() {
        float face = ${d.facet ? 'pow(abs(dot(normalize(vSide), normalize(vWay))), 1.4) * 1.25 + .22' : '1.'};
        gl_FragColor = vec4(mix(color * face, hazeColor, (1. - exp(-max(0., length(vWay) / cm - hazeFrom.x) / hazeFrom.y)) * .75), 1.);
      }`,
  });
}

/** the sky, always as far away as can be */
function skyDome([top, side, low]) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { top: { value: new THREE.Color(...top) }, side: { value: new THREE.Color(...side) }, low: { value: new THREE.Color(...low) } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: 'uniform vec3 top, side, low; varying vec3 way; void main() { float h = normalize(way).y; gl_FragColor = vec4(h < 0. ? mix(side, low, min(1., -h * 14.)) : mix(side, top, smoothstep(0., .7, h)), 1.); }',
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  return dome;
}

/** the soft dark edge where something stands on the table; it comes as the piece lands */
function contact({ obj, box }) {
  const m = 4, w = (box.max.x - box.min.x) / 2, h = (box.max.z - box.min.z) / 2;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(2 * (w + m), 2 * (h + m)).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { halfSize: { value: new THREE.Vector2(w, h) }, dark: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 halfSize; uniform float dark; varying vec2 at;
      void main() { float d = length(max(abs(at) - halfSize + .5, 0.)); float a = max(0., 1. - d / ${m.toFixed(1)}); gl_FragColor = vec4(0., 0., 0., dark * a * a); }`,
  }));
  s.position.set((box.min.x + box.max.x) / 2, -.02, (box.min.z + box.max.z) / 2); s.renderOrder = 1;
  s.userData = { obj, home: obj.position.clone() };
  return s;
}

/** small lights that float about */
function fireflies(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,240,170,.95)'); r.addColorStop(.45, 'rgba(255,200,90,.22)'); r.addColorStop(1, 'rgba(255,180,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  // in units of a hundredth of the camera's distance; none in front of the circuit
  const from = new Float32Array(Array.from({ length: n }, () => [rnd(-110, 110), rnd(3, 46), rnd(-130, -28)]).flat()), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(from.slice(), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 3, color: new THREE.Color(2.2, 1.9, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.userData.from = from; p.frustumCulled = false;
  return p;
}

export function createBackdrop({ scene, sun, camera, pmrem }) {
  const was = { sun: sun.color.clone(), env: scene.environment, far: camera.far };
  const loaded = new Map();            // place -> promise of its pictures; the last place looked at stays in the memory of the graphics card
  let look = '#ffc928', set = null, files = null, spec = null, color = onScreen(look), time = 0, room = null, ready = Promise.resolve(true);

  /** the light of one group of shapes, as a picture */
  async function lightPicture(url) {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.anisotropy = 4;
    return t;
  }
  /** the light that falls on the circuit from all sides */
  async function lightOf(url) {
    const data = await fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); });
    const t = new THREE.DataTexture(new Uint16Array(data), 128, 64, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter);
    t.needsUpdate = true;
    const env = pmrem.fromEquirectangular(t); t.dispose();
    return env;
  }
  async function texture(url, isColor) {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  async function fetchPlace(place) {
    const at = FOLDER + place, [head, env, near, far] = await Promise.all([model(`${at}-model.bin`), lightOf(`${at}-light.bin`), lightPicture(`${at}-near-light.webp`), lightPicture(`${at}-room-light.webp`)]);
    const names = [...new Set(Object.values(head.mats).map(m => m.tex).filter(Boolean))], pictures = {};
    await Promise.all(names.map(async n => { pictures[n] = await Promise.all([texture(`${FOLDER}${n}-diff.webp`, true), texture(`${FOLDER}${n}-nor.webp`), texture(`${FOLDER}${n}-rough.webp`)]); }));
    head.cm = { value: CM };
    const group = new THREE.Group(), body = new THREE.Group(), kept = new Map(), lights = { near, room: far, leaf: null };
    for (const p of head.parts) {
      const d = head.mats[p.mat], key = `${p.group} ${p.mat}`;
      if (!kept.has(key)) kept.set(key, d.glow ? glowMaterial(d, head, p.group === 'leaf') : litMaterial(d, lights[p.group], head, pictures));
      const mesh = new THREE.Mesh(p.geometry, kept.get(key)); mesh.scale.setScalar(p.big); mesh.position.set(...p.lo);
      body.add(mesh);
    }
    body.rotation.x = -Math.PI / 2; group.add(body);
    return { head, env, group, dispose() { env.dispose(); near.dispose(); far.dispose(); Object.values(pictures).flat().forEach(t => t.dispose()); for (const m of kept.values()) m.dispose(); for (const p of head.parts) p.geometry.dispose(); } };
  }
  function load(place) {
    if (!loaded.has(place)) {
      const all = fetchPlace(place);
      loaded.set(place, all);
      all.catch(() => loaded.delete(place));      // tried again next time
    }
    return loaded.get(place);
  }
  function forget(place) {
    const p = loaded.get(place); if (!p) return;
    loaded.delete(place); p.then(l => l.dispose()).catch(() => {});
  }
  function clear() {
    if (set) { scene.remove(set); set.remove(files.group); set.traverse(o => { if (o.isPoints) o.material.map.dispose(); o.geometry?.dispose(); o.material?.dispose(); }); }
    set = null; spec = null; scene.environment = was.env; sun.color.copy(was.sun);
    if (camera.far !== was.far) { camera.far = was.far; camera.updateProjectionMatrix(); }
  }

  function build() {
    clear();
    const { box, dist } = room, { head, env, group } = files, mid = box.getCenter(new THREE.Vector3());
    spec = head; set = new THREE.Group();
    // life size, unless the circuit is larger than the free spot on the table
    const cm = CM * Math.max(1, (box.max.x - box.min.x) / CM / head.free[0], (box.max.z - box.min.z) / CM / head.free[1]);
    head.cm.value = cm; group.scale.setScalar(cm); group.position.set(mid.x, -.03, mid.z);
    set.add(skyDome(head.sky), group);
    // the shadows of the circuit; everything else on the table has its own in the stored light
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(head.free[0] * 1.9, head.free[1] * 2.2).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: head.shade ?? .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    shade.scale.setScalar(cm); shade.position.set(mid.x, -.025, mid.z); shade.receiveShadow = true; set.add(shade);
    if (head.flies) { const f = fireflies(head.flies), k = cm * 1.6; f.scale.setScalar(k); f.position.set(mid.x, 0, mid.z); f.material.size = 2.2 * k; set.add(f); }
    for (const f of room.feet) set.add(contact(f));
    scene.add(set); scene.environment = env.texture; sun.color.set(head.sun[0]);
    camera.far = Math.max(was.far, head.far * cm); camera.updateProjectionMatrix();
  }

  return {
    get look() { return look; },
    set look(v) { if (v === look) return; clear(); if (PLACES[look]) forget(look); files = null; look = v; ready = Promise.resolve(true); color = onScreen(PLAIN[v] ?? v); },
    /** a place, not a colour */
    get place() { return Object.hasOwn(PLACES, look); },
    /** the colour behind the circuit: also of a place, until it is there; null when it is */
    get color() { return set ? null : color; },
    get light() { return spec ? { hemi: 0, sun: spec.power, env: spec.around ?? 1, bg: 0, lamp: 0, rim: 0 } : null; },
    /** where the light comes from in this place */
    get sunAt() { return this.place ? new THREE.Vector3(...(spec ?? files?.head)?.sun.slice(1) ?? [-40, 44, 30]) : null; },
    /** true once everything is there, false if it could not be loaded */
    get ready() { return ready; },
    clear() { clear(); room = null; },
    /** put the place around a circuit. box: everything that must stay free; dist: how far away the camera is; feet: what stands on the table */
    fit(box, dist, feet) {
      if (!this.place) return;
      if (set && room?.dist === dist && room.box.equals(box)) return;
      room = { box: box.clone(), dist, feet };
      if (files) { build(); return; }
      const want = look;
      ready = load(want).then(l => { if (look === want) { files = l; if (room) build(); } return true; }, e => { console.warn('[background]', e); return look !== want; });
    },
    tick(dt) {
      time += dt;
      for (const s of set?.children ?? []) if (s.userData.home) s.material.uniforms.dark.value = s.userData.obj.visible ? .85 * Math.max(0, 1 - s.userData.obj.position.distanceTo(s.userData.home) / 5) : 0;
      const p = set?.children.find(o => o.isPoints); if (!p) return;
      const at = p.geometry.attributes.position, from = p.userData.from;
      for (let i = 0; i < at.count; i++) at.setXYZ(i, from[i * 3] + 2.5 * Math.sin(time * .5 + i), from[i * 3 + 1] + 1.8 * Math.sin(time * .8 + i * 2.1), from[i * 3 + 2] + 2.5 * Math.cos(time * .4 + i * 1.7));
      at.needsUpdate = true;
    },
  };
}
