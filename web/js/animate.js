// The Animate screen: the circuit on its own, its pieces falling into place, free to turn and to
// download as a video or a picture. It borrows the editor's scene and hands it back untouched.
import * as THREE from 'three';

const HIGH = 30;                      // how far above its place a piece starts
const FALL = 0.62;                    // seconds one piece is in the air
const LONGEST = 5;                    // seconds between the first and the last piece, however many there are
const VIDEO_TURN = 9;                 // seconds a video spends going round the finished circuit
const FPS = 30;

/** height above its place, t seconds after a piece was let go: a fall, then one small hop */
const height = t => {
  const k = t / FALL;
  if (k <= 0) return HIGH;
  if (k < 1) return HIGH * (1 - k * k);
  return k < 1.4 ? 0.8 * (1 - ((k - 1.2) * 5) ** 2) : 0;
};

const VIDEO_TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4d0028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const videoType = () => (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? VIDEO_TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null);

export function createAnimate({ parts, wires, camera, controls, canvas, render, isBoard, before, after, toast, title }) {
  const bar = document.getElementById('animate-bar'), $ = id => document.getElementById(id);
  let on = false, t = 0, end = 0, list = [], touched = false, saved = null, rec = null, wantPicture = false;
  const type = videoType();
  $('animate-video').hidden = !type;

  /** from the bottom up: breadboards, then every component, then the wires, each layer down before the next one starts */
  function line() {
    const low = p => new THREE.Box3().setFromObject(p.model).min.y, x = p => p.group.getWorldPosition(new THREE.Vector3()).x;
    const ps = [...parts.values()].map(p => ({ p, y: Math.round(low(p)), x: x(p) })).sort((a, b) => a.y - b.y || a.x - b.x).map(o => o.p);
    const piece = p => ({ objs: [p.model], y: [p.model.position.y] });
    const wire = w => { const objs = [w.mesh, ...w.ends]; return { objs, y: objs.map(o => o.position.y) }; };
    const layers = [ps.filter(p => isBoard(p.type)).map(piece), ps.filter(p => !isBoard(p.type)).map(piece), [...wires.values()].map(wire)].filter(l => l.length);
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
    for (const p of list) {
      const y = t >= end ? 0 : height(t - p.at);
      p.objs.forEach((o, i) => { o.visible = t > p.at; o.position.y = p.y[i] + y; });
    }
  }
  function settle() { for (const p of list) p.objs.forEach((o, i) => { o.visible = true; o.position.y = p.y[i]; }); }
  function replay() { settle(); list = line(); t = 0; pose(); }

  function frame() {
    const box = new THREE.Box3();
    for (const p of parts.values()) box.expandByObject(p.model);
    for (const w of wires.values()) box.expandByObject(w.mesh);
    const c = box.getCenter(new THREE.Vector3()), half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const target = c.clone().setY(Math.min(c.y, 6)), v = new THREE.Vector3();
    // step back until every corner stays in the picture all the way round, with room for the buttons below
    let d = 14;
    for (let a = 0; a < 24; a++) {
      const back = new THREE.Vector3(Math.sin(a * Math.PI / 12) * 0.82, 0.57, Math.cos(a * Math.PI / 12) * 0.82).normalize();
      const right = new THREE.Vector3().crossVectors(camera.up, back).normalize(), up = new THREE.Vector3().crossVectors(back, right);
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        v.set(x, y, z).sub(target);
        d = Math.max(d, v.dot(back) + Math.abs(v.dot(right)) / (half * camera.aspect * 0.92), v.dot(back) + Math.abs(v.dot(up)) / (half * 0.74));
      }
    }
    controls.target.copy(target);
    camera.position.copy(target).add(new THREE.Vector3(-0.39, 0.57, 0.72).normalize().multiplyScalar(Math.min(d, controls.maxDistance)));
    controls.update();
  }

  function open() {
    if (on) return;
    if (!parts.size) { toast('Put some parts on the bench first, then press Animate.'); return; }
    before();
    saved = { pos: camera.position.clone(), target: controls.target.clone() };
    on = true; touched = false;
    document.body.classList.add('animating');
    bar.hidden = false;
    frame();
    list = line(); t = 0; pose();
    $('animate-done').focus({ preventScroll: true });
  }
  function close() {
    if (!on) return;
    stopVideo(false);
    settle();
    on = false; list = [];
    document.body.classList.remove('animating');
    bar.hidden = true;
    camera.position.copy(saved.pos); controls.target.copy(saved.target); controls.update();
    after();
    $('btn-animate').focus({ preventScroll: true });
  }

  function save(blob, ext) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(title() || 'my circuit').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'my circuit'}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // ---- video: every frame drawn on screen is copied to a second canvas of a steady size, and that one is recorded
  function startVideo() {
    if (rec) { stopVideo(false); return; }
    const k = Math.min(1, 1920 / Math.max(canvas.width, canvas.height)), copy = document.createElement('canvas');
    copy.width = Math.round(canvas.width * k / 2) * 2; copy.height = Math.round(canvas.height * k / 2) * 2;
    const stream = copy.captureStream(FPS), chunks = [];
    let recorder;
    try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }); }
    catch { toast('This browser could not record a video. Download a picture instead.', 'warn'); return; }
    const mine = rec = { recorder, copy, g: copy.getContext('2d'), keep: false, started: false };
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => { mine.keep = false; toast('The recording stopped early. Please try again.', 'warn'); if (rec === mine) stopVideo(false); };
    recorder.onstop = () => {
      stream.getTracks().forEach(s => s.stop());
      if (mine.keep && chunks.length) { save(new Blob(chunks, { type: type.split(';')[0] }), type.includes('mp4') ? 'mp4' : 'webm'); toast('Your video is in your downloads.', 'good'); }
    };
    touched = false;
    replay();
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
  }

  $('btn-animate').onclick = open;
  $('animate-done').onclick = close;
  $('animate-replay').onclick = () => { stopVideo(false); replay(); };
  $('animate-video').onclick = startVideo;
  $('animate-picture').onclick = () => { wantPicture = true; };
  // a phone turned on its side gets the whole circuit back in the picture
  window.addEventListener('resize', () => { if (on) { settle(); frame(); pose(); } });
  // a hidden page draws nothing, so a video would freeze: say so instead of saving a broken one
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rec) { stopVideo(false); toast('The recording stopped because you left this tab. Keep it open while it records.', 'warn', 8000); }
  });

  return {
    get on() { return on; },
    /** nothing lights up and no current moves until the last piece is down */
    get falling() { return on && t < end; },
    open, close,
    touch() { touched = true; },
    /** before the picture is drawn */
    tick(dt) {
      if (!on) return;
      t += dt;
      if (t < end + 0.1) pose();
      if (touched) return;
      // turn slowly by itself until someone takes hold; a video goes once round
      const after = Math.min(1, Math.max(0, t - end) / 0.8);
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
        const left = end + VIDEO_TURN - t;
        $('animate-note').textContent = `Recording, ${Math.max(1, Math.ceil(left))} s left. You can turn the circuit.`;
        if (left <= 0) stopVideo(true);
      }
      if (wantPicture) {
        wantPicture = false;
        render();
        canvas.toBlob(b => { if (b) { save(b, 'png'); toast('Your picture is in your downloads.', 'good'); } }, 'image/png');
      }
    },
  };
}
