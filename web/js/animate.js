// The Animate screen: the circuit on its own, its pieces falling into place, free to turn and to
// download as a video or a picture. It borrows the editor's scene and hands it back untouched.
import * as THREE from 'three';
import { createRobot } from './robot.js';
import { KINDS } from './robot-figure.js';
import { createBackdrop, COLORS, PLACES, isLook } from './backdrops.js';

const HIGH = 30;                      // how far above its place a piece starts
const FALL = 0.62;                    // seconds one piece is in the air
const LONGEST = 5;                    // seconds between the first and the last piece, however many there are
const VIDEO_TURN = 9;                 // seconds a video spends going round the finished circuit
const ROBOT_AFTER = 7;                // seconds a video goes on after the robot has finished: it waves and the camera comes closer
const FPS = 30;

/** height above its place, t seconds after a piece was let go: a fall, then one small hop */
const height = t => {
  const k = t / FALL;
  if (k <= 0) return HIGH;
  if (k < 1) return HIGH * (1 - k * k);
  return k < 1.4 ? 0.8 * (1 - ((k - 1.2) * 5) ** 2) : 0;
};

const VIDEO_TYPES = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4d0028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const videoType = () => (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? VIDEO_TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null);

export function createAnimate({ parts, wires, camera, controls, canvas, render, resize, isBoard, powerWire, leadOf, before, after, toast, title, scene, sun, pmrem, nameOf }) {
  const bar = document.getElementById('animate-bar'), $ = id => document.getElementById(id);
  let robot = null, shots = null, framed = 0, button = null, sway = 0;
  let on = false, t = 0, end = 0, list = [], touched = false, saved = null, rec = null, wantPicture = false;
  const type = videoType();
  $('animate-video').hidden = !type;

  // ---- the picture on screen has the shape of the video, and is all that the video shows
  const SHAPES = { '16:9': 16 / 9, '9:16': 9 / 16 }, KEEP = 'circuitdynamix.videoShape', shapes = [...$('animate-shape').querySelectorAll('button')];
  let shape = window.innerHeight > window.innerWidth ? '9:16' : '16:9', sharp = false;
  try { if (SHAPES[localStorage.getItem(KEEP)]) shape = localStorage.getItem(KEEP); } catch { /* private window */ }
  const markShape = () => shapes.forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === shape));
  markShape();
  // how many pixels a video and a saved picture have: the length of the short side
  const SIDES = { 720: '720p', 1080: '1080p', 1440: '1440p', 2160: '4K' }, KEEP_SIDE = 'circuitdynamix.videoSide', pick = $('animate-size');
  let side = 1080;
  try { if (SIDES[localStorage.getItem(KEEP_SIDE)]) side = +localStorage.getItem(KEEP_SIDE); } catch { /* private window */ }
  const pixels = (s = side) => { const long = s * 16 / 9; return SHAPES[shape] > 1 ? [long, s] : [s, long]; };
  const listSizes = () => { pick.replaceChildren(...Object.entries(SIDES).map(([s, name]) => new Option(`${name} (${pixels(+s).join(' × ')})`, s, false, +s === side))); };
  listSizes();
  pick.onchange = () => { side = +pick.value; try { localStorage.setItem(KEEP_SIDE, side); } catch { /* private window */ } };
  // how carefully a video and a saved picture are drawn, whatever the screen is set to
  const KEEP_LEVEL = 'circuitdynamix.videoGraphics', pickLevel = $('animate-graphics');
  let level = 'high';
  try { const kept = localStorage.getItem(KEEP_LEVEL); if ([...pickLevel.options].some(o => o.value === kept)) level = kept; } catch { /* private window */ }
  pickLevel.value = level;
  pickLevel.onchange = () => { level = pickLevel.value; if (level === 'high') toast('High graphics can make a video stutter on slower computers. If it does, choose Medium or Low.', 'warn', 8000); try { localStorage.setItem(KEEP_LEVEL, level); } catch { /* private window */ } };
  // ---- what stands behind the circuit: a colour or a place
  const KEEP_LOOK = 'circuitdynamix.videoBackground', backdrop = createBackdrop({ scene, sun, camera, pmrem }), looks = $('animate-looks'), lookButton = $('animate-back'), ownColor = $('animate-color');
  const FARTHEST = controls.maxDistance, SWAY = 0.5;      // in a place the camera swings to both sides, so that the best part of it stays in the picture
  try { const kept = localStorage.getItem(KEEP_LOOK); if (isLook(kept)) backdrop.look = kept; } catch { /* private window */ }
  const swatch = (look, name) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.look = look; b.title = name; b.setAttribute('aria-label', name); return b; };
  $('animate-colors').prepend(...Object.entries(COLORS).map(([c, name]) => { const b = swatch(c, name); b.style.background = c; return b; }));
  $('animate-places').append(...Object.entries(PLACES).map(([id, name]) => {
    const b = swatch(id, name), pic = document.createElement('img'), text = document.createElement('span');
    pic.src = `assets/backdrops/${id}.webp?v=3`; pic.alt = ''; pic.width = 132; pic.height = 74; pic.loading = 'lazy'; text.textContent = name; b.removeAttribute('title'); b.append(pic, text); return b;
  }));
  const markLook = () => {
    looks.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === backdrop.look));
    const own = !backdrop.place && !COLORS[backdrop.look];
    ownColor.parentElement.classList.toggle('on', own); if (own) ownColor.value = backdrop.look;
  };
  markLook();
  const showLooks = open => { looks.hidden = !open; lookButton.setAttribute('aria-expanded', open); };
  function setLook(look) {
    if (rec) return;
    const place = backdrop.place;
    backdrop.look = look; markLook();
    try { localStorage.setItem(KEEP_LOOK, look); } catch { /* private window */ }
    if (place || backdrop.place) { touched = false; lookFrom(); frame(); }
    render(); isThere();
  }
  /** in a place the camera stays near enough for the table to fill the picture */
  function lookFrom() { if (!on || !backdrop.place) controls.maxDistance = FARTHEST; }
  /** waits for a place; says so if it cannot be had */
  async function isThere() {
    const look = backdrop.look, ok = await backdrop.ready;
    if (!ok && on && look === backdrop.look) toast('This place could not be loaded. Check your connection, or choose a color.', 'warn', 8000);
    if (ok && on && backdrop.place && !robot) turnSun?.();
    return ok && on;
  }
  let waiting = false;
  async function whenThere(then) { if (waiting) return; waiting = true; try { if (await isThere()) then(); } finally { waiting = false; } }
  lookButton.onclick = () => showLooks(looks.hidden);
  looks.onclick = e => { const b = e.target.closest('[data-look]'); if (b) setLook(b.dataset.look); };
  ownColor.oninput = () => setLook(ownColor.value);
  document.addEventListener('pointerdown', e => { if (!looks.hidden && !looks.contains(e.target) && !lookButton.contains(e.target)) showLooks(false); }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && on && !looks.hidden) { e.stopImmediatePropagation(); showLooks(false); lookButton.focus(); } }, true);

  /** the largest picture of that shape above the buttons; a recording and a saved picture have the size and the graphics that were chosen */
  function size() {
    const aspect = SHAPES[shape], small = window.innerWidth <= 560, room = bar.offsetHeight + (small ? 32 : 52);
    const h = Math.max(120, Math.min(window.innerHeight - room, (window.innerWidth - (small ? 0 : 32)) / aspect)), w = h * aspect;
    return rec || sharp ? { w, h, ratio: (side + 0.01) / Math.min(w, h), level } : { w, h };
  }
  function setShape(s) {
    if (rec || s === shape) return;
    shape = s; markShape(); listSizes();
    try { localStorage.setItem(KEEP, s); } catch { /* private window */ }
    touched = false;
    resize(); frame(); render();
  }

  /** from the bottom up: breadboards, then every component, then the wires, those of the battery last, each layer down before the next one starts */
  function line() {
    const low = p => new THREE.Box3().setFromObject(p.model).min.y, x = p => p.group.getWorldPosition(new THREE.Vector3()).x;
    const ps = [...parts.values()].map(p => ({ p, y: Math.round(low(p)), x: x(p) })).sort((a, b) => a.y - b.y || a.x - b.x).map(o => o.p);
    const piece = p => ({ objs: [p.model], y: [p.model.position.y] });
    const wire = w => { const objs = [w.mesh, ...w.ends]; return { objs, y: objs.map(o => o.position.y) }; };
    const layers = [ps.filter(p => isBoard(p.type)).map(piece), ps.filter(p => !isBoard(p.type)).map(piece), ...[false, true].map(last => [...wires.values()].filter(w => powerWire(w) === last).map(wire))].filter(l => l.length);
    const all = layers.flat(), gap = Math.min(0.2, LONGEST / all.length);
    let at = 0.3;
    for (const layer of layers) {
      for (const p of layer) { p.at = at; at += gap; }
      at += FALL - gap;                       // the last piece of this layer touches down as the next layer is let go
    }
    end = all.at(-1).at + FALL * 1.4;
    return all;
  }
  function pose() {
    if (robot) { robot.pose(t); return; }
    for (const p of list) {
      const y = t >= end ? 0 : height(t - p.at);
      p.objs.forEach((o, i) => { o.visible = t > p.at; o.position.y = p.y[i] + y; });
    }
  }
  function settle() { if (robot) robot.settle(); for (const p of list) p.objs.forEach((o, i) => { o.visible = true; o.position.y = p.y[i]; }); }
  function start() { if (robot) { list = []; end = robot.end; } else list = line(); t = 0; pose(); }
  function replay() { settle(); start(); }

  /** two places for the camera with the robot: one that shows the rack as well, one for the circuit alone */
  function robotShots() {
    framed = camera.aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), back = new THREE.Vector3(-0.3, backdrop.place ? 0.33 : 0.52, 0.8).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, back).normalize(), up = new THREE.Vector3().crossVectors(back, right), v = new THREE.Vector3();
    shots = robot.views.map((boxes, i) => {
      const target = boxes[0].getCenter(new THREE.Vector3()), wide = half * camera.aspect * (i ? 0.82 : 0.93), tall = half * (i ? 0.82 : 0.9) * (backdrop.place ? 0.72 : 1), corners = []; let d = 14;
      for (const box of boxes) for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
      // stand back far enough for every corner, then move the middle until there is as much room on every side, and again
      for (let k = 0; k < 14; k++) {
        const seen = corners.map(c => { v.copy(c).sub(target); return [v.dot(right), v.dot(up), v.dot(back)]; });
        d = Math.max(14, ...seen.map(([a, b, near]) => near + Math.max(Math.abs(a) / wide, Math.abs(b) / tall)));
        if (k === 13) break;
        const mid = j => { const l = seen.map(s => s[j] / (d - s[2])); return (Math.min(...l) + Math.max(...l)) / 2 * d; };
        target.addScaledVector(right, mid(0)).addScaledVector(up, mid(1));
      }
      if (backdrop.place) target.addScaledVector(up, d * half * 0.1);      // leave more room above the circuit, for the place around it
      return { target, d: Math.min(d, FARTHEST), back };
    });
  }
  /** everything that stands on the table itself, measured where it belongs */
  const feet = () => [...parts.values()].map(p => ({ obj: p.model, box: new THREE.Box3().setFromObject(p.model) })).filter(f => !f.box.isEmpty() && f.box.min.y < 0.6);
  function robotFrame() {
    robotShots();
    if (backdrop.place) { backdrop.fit(robot.views.flat().reduce((all, b) => all.union(b), new THREE.Box3()), shots[0].d, []); controls.maxDistance = Math.min(FARTHEST, shots[0].d * 1.4); }
  }
  function robotCamera() {
    const k = robot.closer(t), [a, b] = shots, turn = 0.16 * Math.sin(sway * 0.16);
    controls.target.lerpVectors(a.target, b.target, k);
    camera.position.copy(a.back).applyAxisAngle(camera.up, turn).multiplyScalar(THREE.MathUtils.lerp(a.d, b.d, k)).add(controls.target);
  }

  function frame() {
    if (robot) { robotFrame(); robotCamera(); controls.update(); return; }
    settle();                                // measured with every piece in its place
    const box = new THREE.Box3(), corners = [];
    for (const o of [...[...parts.values()].map(p => p.model), ...[...wires.values()].map(w => w.mesh)]) {
      const b = new THREE.Box3().setFromObject(o);
      if (b.isEmpty()) continue;
      box.union(b);
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(new THREE.Vector3(x, y, z));
    }
    const c = box.getCenter(new THREE.Vector3()), half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const target = c.clone().setY(Math.min(c.y, 6)), v = new THREE.Vector3();
    if (backdrop.place) { frameInPlace(box, corners, half); pose(); return; }
    // step back until every corner stays in the picture all the way round; a tall picture looks down more steeply, to fill it better
    const rise = camera.aspect < 1 ? 0.76 : 0.57, out = Math.sqrt(1 - rise * rise);
    let d = 14;
    for (let a = 0; a < 24; a++) {
      const back = new THREE.Vector3(Math.sin(a * Math.PI / 12) * out, rise, Math.cos(a * Math.PI / 12) * out);
      const right = new THREE.Vector3().crossVectors(camera.up, back).normalize(), up = new THREE.Vector3().crossVectors(back, right);
      for (const p of corners) {
        v.copy(p).sub(target);
        d = Math.max(d, v.dot(back) + Math.abs(v.dot(right)) / (half * camera.aspect * 0.92), v.dot(back) + Math.abs(v.dot(up)) / (half * 0.9));
      }
    }
    controls.target.copy(target);
    camera.position.copy(target).add(new THREE.Vector3(-0.476 * out, rise, 0.879 * out).multiplyScalar(Math.min(d, controls.maxDistance)));
    controls.update();
    pose();
  }

  /** in a place the camera is lower and looks over the circuit, so that the place is in the picture too */
  function frameInPlace(box, corners, half) {
    const mid = box.getCenter(new THREE.Vector3()), target = new THREE.Vector3(), v = new THREE.Vector3(), rise = camera.aspect < 1 ? 0.2 : 0.12, out = Math.sqrt(1 - rise * rise);
    const ways = [-3, -2, -1, 0, 1, 2, 3].map(k => {
      const a = MIDDLE + k * SWAY / 3, back = new THREE.Vector3(Math.sin(a) * out, rise, Math.cos(a) * out), right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
      return { back, right, up: new THREE.Vector3().crossVectors(back, right) };
    });
    const aim = d => target.set(mid.x, box.min.y + d * 0.19, mid.z);
    const fits = d => { aim(d); return ways.every(({ back, right, up }) => corners.every(p => { v.copy(p).sub(target); const far = d - v.dot(back), y = v.dot(up) / far / half; return far > 1 && Math.abs(v.dot(right)) / far < half * camera.aspect * 0.9 && y > -0.88 && y < 0.45; })); };
    let lo = 10, hi = FARTHEST;
    for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; if (fits(d)) hi = d; else lo = d; }
    controls.maxDistance = Math.min(FARTHEST, hi * 1.4);
    controls.target.copy(aim(hi)); swing = 0;
    camera.position.copy(target).addScaledVector(ways[3].back, hi);
    controls.update();
    backdrop.fit(box, hi, feet());
    // the shadows reach as far as the circuit
    const wide = Math.max(70, box.getSize(v).length() / 2 + 20), S = sun.shadow.camera;
    Object.assign(S, { left: -wide, right: wide, top: wide, bottom: -wide, far: 200 + wide * 2 }); S.updateProjectionMatrix();
    turnSun = () => { sun.position.copy(backdrop.sunAt).multiplyScalar(Math.max(1, wide / 62)).add(mid); sun.target.position.copy(mid); sun.target.updateMatrixWorld(); };
    turnSun();
  }
  const MIDDLE = -0.12;
  let turnSun = null;
  let swing = 0;
  // the light as the editor has it; a place changes it, and so does the robot, which puts it back by itself
  const lit = { pos: sun.position.clone(), aim: sun.target.position.clone(), cam: ['left', 'right', 'top', 'bottom', 'far'].map(k => [k, sun.shadow.camera[k]]) };
  function lightBack() { sun.position.copy(lit.pos); sun.target.position.copy(lit.aim); sun.target.updateMatrixWorld(); for (const [k, x] of lit.cam) sun.shadow.camera[k] = x; sun.shadow.camera.updateProjectionMatrix(); }

  // ---- which robot builds: the one on legs or the one that flies. A click on it, or the button, changes it, also while it works
  const KEEP_KIND = 'circuitdynamix.robot', kindButton = $('animate-kind'), HINT = $('animate-hint').textContent;
  let kind = 'robot', down = null;
  try { if (KINDS[localStorage.getItem(KEEP_KIND)]) kind = localStorage.getItem(KEEP_KIND); } catch { /* private window */ }
  const otherKind = () => Object.keys(KINDS).find(k => k !== kind);
  function showKind() {
    kindButton.hidden = !robot;
    kindButton.textContent = kind === 'robot' ? 'Switch to the drone' : 'Switch to the robot';
    $('animate-hint').textContent = robot ? kind === 'robot' ? 'Click the robot to turn it into a drone. Right-drag to turn, drag to move, scroll to zoom' : 'Click the drone to turn it into a robot. Right-drag to turn, drag to move, scroll to zoom' : HINT;
  }
  function swapKind() {
    if (!robot) return;
    kind = otherKind(); robot.become(kind); pose(); showKind(); keepKind();
  }
  function keepKind() { try { localStorage.setItem(KEEP_KIND, kind); } catch { /* private window */ } }
  kindButton.onclick = swapKind;
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  /** is the robot under the pointer? A finger needs more room than its thin arms and legs give, so its whole box counts */
  const box = new THREE.Box3(), hitAt = new THREE.Vector3();
  function overRobot(e) {
    if (!robot || rec) return false;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    return !!ray.ray.intersectBox(box.setFromObject(robot.duck), hitAt);
  }
  canvas.addEventListener('pointerdown', e => { down = on && e.button === 0 && e.isPrimary && overRobot(e) ? { x: e.clientX, y: e.clientY, touched } : null; }, true);
  canvas.addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || !on || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    touched = d.touched;                                       // a click is not a hand on the camera: it goes on by itself
    swapKind();
  });

  function open(withRobot = false) {
    if (on) return;
    if (!parts.size) { toast('Put some parts on the bench first, then press Animate.'); return; }
    button = $(withRobot ? 'btn-robot' : 'btn-animate');
    before();
    if (withRobot) { robot = createRobot({ scene, sun, parts, wires, isBoard, powerWire, leadOf, nameOf, kind }); sway = 0; }
    showKind();
    saved = { pos: camera.position.clone(), target: controls.target.clone() };
    on = true; touched = false;
    document.body.classList.add('animating');
    bar.hidden = false; showLooks(false); lookFrom();
    resize();
    start();
    frame(); isThere();
    $('animate-done').focus({ preventScroll: true });
  }
  function close() {
    if (!on) return;
    stopVideo(false);
    settle();
    robot?.remove(); robot = null; showKind();
    on = false; list = [];
    backdrop.clear(); lightBack(); lookFrom();
    document.body.classList.remove('animating');
    bar.hidden = true;
    resize();
    camera.position.copy(saved.pos); controls.target.copy(saved.target); controls.update();
    after();
    button.focus({ preventScroll: true });
  }

  /** what a download was made with, for its name: 1920x1080 16-9 high graphics (a : cannot be in the name of a file) */
  const madeWith = () => `${pixels().join('x')} ${shape.replace(':', '-')} ${level} graphics`;
  function save(blob, ext, how) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(title() || 'my circuit').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'my circuit'} ${how}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // ---- video: every frame drawn on screen is copied to a second canvas of a steady size, and that one is recorded
  function startVideo() {
    if (rec) { stopVideo(false); return; }
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = pixels();
    const stream = copy.captureStream(FPS), chunks = [];
    let recorder;
    try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(12e6 * (side / 1080) ** 1.6) }); }
    catch { toast('This browser could not record a video. Download a picture instead.', 'warn'); return; }
    const mine = rec = { recorder, copy, g: copy.getContext('2d'), how: madeWith(), keep: false, started: false };
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => { mine.keep = false; toast(side > 1080 ? 'This device could not record at that size. Choose a smaller resolution and try again.' : 'The recording stopped early. Please try again.', 'warn', 8000); if (rec === mine) stopVideo(false); };
    recorder.onstop = () => {
      stream.getTracks().forEach(s => s.stop());
      if (mine.keep && chunks.length) { save(new Blob(chunks, { type: type.split(';')[0] }), type.includes('mp4') ? 'mp4' : 'webm', mine.how); toast('Your video is in your downloads.', 'good'); }
      else if (mine.keep) toast('This device could not record at that size. Choose a smaller resolution and try again.', 'warn', 8000);
    };
    touched = false; showLooks(false);
    resize(); frame(); replay();
    bar.classList.add('recording');
    $('animate-video').textContent = 'Cancel';
  }
  function stopVideo(keep) {
    if (!rec) return;
    rec.keep = keep;
    if (rec.recorder.state !== 'inactive') rec.recorder.stop();
    rec = null;
    bar.classList.remove('recording');
    $('animate-video').textContent = 'Download video';
    $('animate-note').textContent = '';
    resize(); render();
  }

  $('btn-animate').onclick = () => open();
  $('animate-done').onclick = close;
  $('animate-replay').onclick = () => { stopVideo(false); replay(); };
  $('animate-video').onclick = () => (rec ? startVideo() : whenThere(startVideo));
  for (const b of shapes) b.onclick = () => setShape(b.dataset.shape);
  $('animate-picture').onclick = () => whenThere(() => { wantPicture = true; });
  // a phone turned on its side gets the whole circuit back in the picture
  window.addEventListener('resize', () => { if (on) frame(); });
  // a hidden page draws nothing, so a video would freeze: say so instead of saving a broken one
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rec) { stopVideo(false); toast('The recording stopped because you left this tab. Keep it open while it records.', 'warn', 8000); }
  });

  return {
    get on() { return on; },
    /** nothing lights up and no current moves until the last piece is down */
    get falling() { return on && t < end; },
    get robot() { return robot; },
    /** the colour behind the circuit, or null in a place, which has a floor and a light of its own */
    get color() { return backdrop.place ? null : backdrop.color; },
    get light() { return backdrop.light; },
    open, close, size, overRobot,
    /** which of them builds: 'robot' or 'drone'. Remembered for next time */
    get kind() { return kind; },
    set kind(k) { if (k === kind || !KINDS[k]) return; if (robot) swapKind(); else { kind = k; keepKind(); } },
    touch() { touched = true; },
    /** before the picture is drawn */
    tick(dt) {
      if (!on) return;
      t += dt;
      backdrop.tick(dt);
      if (robot || t < end + 0.1) pose();
      if (touched) return;
      if (robot) { sway += dt; if (camera.aspect !== framed) robotFrame(); robotCamera(); return; }
      // turn slowly by itself until someone takes hold; a video goes once round
      const after = Math.min(1, Math.max(0, t - end) / 0.8);
      if (backdrop.place) {                       // from side to side; a video goes there and back once
        const pace = Math.PI * 2 / (rec ? VIDEO_TURN : 24) * (rec ? after : 1), old = Math.sin(swing);
        swing += pace * dt;
        const arm = camera.position.clone().sub(controls.target).applyAxisAngle(camera.up, SWAY * (Math.sin(swing) - old));
        camera.position.copy(controls.target).add(arm);
        return;
      }
      const speed = rec ? 0.12 + (Math.PI * 2 / VIDEO_TURN - 0.12) * after : 0.12;
      const arm = camera.position.clone().sub(controls.target).applyAxisAngle(camera.up, speed * dt);
      camera.position.copy(controls.target).add(arm);
    },
    /** right after it is drawn, while the picture is still there to copy */
    drawn() {
      if (!on) return;
      if (rec) {
        rec.g.drawImage(canvas, 0, 0, rec.copy.width, rec.copy.height);
        if (!rec.started) { rec.started = true; rec.recorder.start(1000); }
        const left = end + (robot ? ROBOT_AFTER : VIDEO_TURN) - t;
        $('animate-note').textContent = `Recording, ${Math.max(1, Math.ceil(left))} s left. You can turn the circuit.`;
        if (left <= 0) stopVideo(true);
      }
      if (wantPicture) {
        wantPicture = false;
        const how = madeWith();
        sharp = true; resize(); render();
        canvas.toBlob(b => { if (b) { save(b, 'png', how); toast('Your picture is in your downloads.', 'good'); } }, 'image/png');
        sharp = false; resize(); render();
      }
    },
  };
}
