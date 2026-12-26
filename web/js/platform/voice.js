// Talking to the others in a shared circuit. The sound goes straight from browser to browser (WebRTC);
// the cloud only carries the two short messages each pair needs to find each other.
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
export const MAX_TALKERS = 8;                 // everyone sends to everyone, so a big group would choke a slow connection
const GATHER_MS = 2500, CONNECT_MS = 14000, TRIES = 3, LOUD = 0.02;

/**
 * me(): { uid }; others(): people here, those talking have .voice = { id, mic };
 * allowed(uid): may this person speak; send(uid, message); listen(uid, onMessages) -> stop; announce(voice | null)
 */
export function createVoice({ me, others, allowed, send, listen, announce, onChange, onWarn }) {
  let id = '', joining = false, mic = false, track = null, stopListening = null, meter = 0, audio = null;
  const peers = new Map();                    // uid -> { theirId, pc, el, status, n, timer, level }
  const inbox = new Map();                    // uid -> their newest message to us
  let speaking = new Set();

  const changed = () => onChange?.();
  const wait = pc => new Promise(done => {
    if (pc.iceGatheringState === 'complete') { done(); return; }
    const t = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
  });

  function listenTo(stream) {                 // how loud somebody is, for the ring around their picture
    try {
      audio ??= new AudioContext();
      const node = audio.createAnalyser();
      node.fftSize = 512;
      const src = audio.createMediaStreamSource(stream);
      src.connect(node);
      const buf = new Float32Array(node.fftSize);
      return { read() { node.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.sqrt(s / buf.length); }, stop() { src.disconnect(); } };
    } catch { return null; }
  }
  let mine = null;

  function drop(uid) {
    const p = peers.get(uid);
    if (!p) return;
    clearTimeout(p.timer);
    p.pc.onconnectionstatechange = p.pc.ontrack = null;
    p.pc.close();
    p.level?.stop();
    p.el.srcObject = null;
    peers.delete(uid);
  }

  function open(uid, theirId, n) {
    drop(uid);
    const pc = new RTCPeerConnection({ iceServers: STUN });
    const p = { theirId, pc, n, status: 'connecting', el: new Audio(), level: null, timer: 0 };
    p.el.autoplay = true;
    peers.set(uid, p);
    pc.ontrack = e => {
      const stream = new MediaStream([e.track]);
      p.el.srcObject = stream;
      p.el.muted = !allowed(uid);
      p.el.play?.().catch(() => {});
      p.level = listenTo(stream);
    };
    pc.onconnectionstatechange = () => {
      if (peers.get(uid) !== p) return;
      if (pc.connectionState === 'connected') { clearTimeout(p.timer); p.status = 'on'; }
      else if (pc.connectionState === 'failed') retry(uid, p);
      else if (pc.connectionState === 'disconnected') p.status = 'connecting';
      changed();
    };
    p.timer = setTimeout(() => { if (peers.get(uid) === p && p.status !== 'on') retry(uid, p); }, CONNECT_MS);
    return p;
  }
  /** the side that called tries again; the other side waits for the new call */
  function retry(uid, p) {
    clearTimeout(p.timer);
    if (me().uid < uid && p.n + 1 < TRIES) { call(uid, p.theirId, p.n + 1); return; }
    p.status = p.n + 1 < TRIES ? 'connecting' : 'failed';
    if (p.status === 'connecting') p.timer = setTimeout(() => { if (peers.get(uid) === p && p.status !== 'on') { p.status = 'failed'; changed(); } }, CONNECT_MS * 2);
    changed();
  }

  async function call(uid, theirId, n) {
    const p = open(uid, theirId, n), myId = id;
    try {
      const line = p.pc.addTransceiver('audio', { direction: 'sendrecv' });
      await line.sender.replaceTrack(track);
      await p.pc.setLocalDescription(await p.pc.createOffer());
      await wait(p.pc);
      if (peers.get(uid) !== p || id !== myId) return;
      await send(uid, { kind: 'offer', fromId: myId, toId: theirId, n, sdp: p.pc.localDescription.sdp });
    } catch (e) { broke(uid, p, e); }
  }
  async function answer(uid, msg) {
    const p = open(uid, msg.fromId, msg.n), myId = id;
    try {
      await p.pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      const line = p.pc.getTransceivers()[0];
      line.direction = 'sendrecv';
      await line.sender.replaceTrack(track);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await wait(p.pc);
      if (peers.get(uid) !== p || id !== myId) return;
      await send(uid, { kind: 'answer', fromId: myId, toId: msg.fromId, n: msg.n, sdp: p.pc.localDescription.sdp });
    } catch (e) { broke(uid, p, e); }
  }
  function broke(uid, p, e) {
    console.warn('[voice]', e);
    if (peers.get(uid) === p) { p.status = 'failed'; changed(); }
  }

  /** make the connections match who is talking now */
  function sync() {
    if (!id) return;
    const here = new Map(others().filter(p => p.voice?.id).map(p => [p.uid, p.voice.id]));
    for (const [uid, p] of [...peers]) if (here.get(uid) !== p.theirId) drop(uid);
    for (const [uid, theirId] of here) {
      const p = peers.get(uid), msg = inbox.get(uid), fits = msg?.toId === id && msg.fromId === theirId;
      if (me().uid < uid) {
        if (!p) call(uid, theirId, 0);
        else if (fits && msg.kind === 'answer' && msg.n === p.n && p.pc.signalingState === 'have-local-offer' && !p.answered) {
          p.answered = true;
          p.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp }).catch(e => broke(uid, p, e));
        }
      } else if (fits && msg.kind === 'offer' && (!p || msg.n > p.n)) answer(uid, msg);
    }
    for (const [uid, p] of peers) p.el.muted = !allowed(uid);      // someone muted by the organizer is silent for everybody
    if (mic && !allowed(me().uid)) setMic(false);
    changed();
  }

  async function getMic() {
    if (track) return true;
    const mine0 = id;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (id !== mine0) { s.getTracks().forEach(t => t.stop()); return false; }
      track = s.getAudioTracks()[0];
      mine = listenTo(s);
      for (const p of peers.values()) p.pc.getTransceivers()[0]?.sender.replaceTrack(track).catch(() => {});
      return true;
    } catch (e) {
      onWarn?.(e?.name === 'NotAllowedError' ? 'Your browser is not letting this page use the microphone. You can still listen.'
        : 'No microphone was found. You can still listen.');
      return false;
    }
  }

  async function setMic(on) {
    if (!id) return;
    if (on && (!allowed(me().uid) || !await getMic())) on = false;
    if (!id) return;
    mic = on;
    if (track) track.enabled = on;
    announce({ id, mic });
    changed();
  }

  async function join() {
    if (id || joining) return;
    if (others().filter(p => p.voice?.id).length >= MAX_TALKERS - 1) { onWarn?.(`Voice is full: ${MAX_TALKERS} people can talk at once.`); return; }
    joining = true;
    id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    const myId = id;
    changed();
    try {
      const stop = await listen(me().uid, list => { if (id !== myId) return; for (const m of list) inbox.set(m.from, m); sync(); });
      if (id !== myId) { stop(); return; }
      stopListening = stop;
      if (allowed(me().uid)) mic = await getMic();
      if (id !== myId) return;
      announce({ id, mic });
      meter = setInterval(() => {
        const now = new Set();
        if (mic && mine?.read() > LOUD) now.add(me().uid);
        for (const [uid, p] of peers) if (!p.el.muted && p.level?.read() > LOUD) now.add(uid);
        if (now.size !== speaking.size || [...now].some(u => !speaking.has(u))) { speaking = now; changed(); }
      }, 200);
      audio?.resume?.();
      sync();
    } catch (e) {
      console.warn('[voice]', e);
      onWarn?.('Voice could not start. Try again in a moment.');
      leave();
    } finally { joining = false; changed(); }
  }

  function leave() {
    if (!id) return;
    id = ''; mic = false;
    clearInterval(meter);
    stopListening?.(); stopListening = null;
    for (const uid of [...peers.keys()]) drop(uid);
    inbox.clear();
    speaking = new Set();
    track?.stop(); track = null;              // the browser's recording light goes out
    mine?.stop(); mine = null;
    audio?.close?.().catch(() => {}); audio = null;
    announce(null);
    changed();
  }

  return {
    join, leave, setMic, sync,
    get joined() { return !!id; },
    get joining() { return joining; },
    get mic() { return mic; },
    speaking: uid => speaking.has(uid),
    statusOf: uid => peers.get(uid)?.status ?? null,
  };
}
