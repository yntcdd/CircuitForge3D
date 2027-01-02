// Checks and cleans circuit data before it is loaded, whatever it came from:
// an imported file, the local library, the cloud or a share link.
// Nothing here trusts its input: only known fields are kept, sizes are capped
// and every reference must point at something that exists.

export const MAX_PARTS = 3000;
export const MAX_WIRES = 6000;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

/** how long a tutorial may get. Together this stays under the limit for `tutorial` in firestore.rules */
export const TUTORIAL_MAX = { steps: 40, title: 80, text: 1200, points: 12 };

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** a deep copy of JSON-safe data with dangerous keys removed */
export function clean(value, depth = 0) {
  if (depth > 12) return null;
  if (value === null) return null;
  if (typeof value === 'string') return value.length > 20000 ? value.slice(0, 20000) : value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 5000).map(v => clean(v, depth + 1));
  if (isObj(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (BAD_KEYS.has(k) || k.length > 64) continue;
      out[k] = clean(v, depth + 1);
    }
    return out;
  }
  return null;                                        // functions, undefined, symbols
}

/** comments written on a part before its circuit was shared. They travel with the part */
export function cleanComments(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(c => isObj(c) && typeof c.text === 'string' && c.text.trim()).slice(-100).map((c, i) => ({
    id: typeof c.id === 'string' && c.id ? c.id.slice(0, 40) : `c${i}`,
    name: typeof c.name === 'string' ? c.name.slice(0, 60) : '',
    text: c.text.slice(0, 1000),
    at: isNum(c.at) && Math.abs(c.at) < 8e15 ? Math.round(c.at) : 0,
  }));
}
/** the circuit without those comments: online, comments have a place of their own that follows who may read them */
export const withoutComments = state => ({ ...state, parts: state.parts.map(({ comments, ...p }) => p) });

/**
 * The tutorial somebody wrote about their circuit: { steps: [{ title, text, at?, cam? }] }, or null when there is none.
 * at: what the step points at, { part: id } or { wire: id }. cam: position, target and the shape of the window it was saved in.
 * @param exists  (kind, id) → whether that part or wire is in the circuit; leave it out to keep every reference
 */
export function cleanTutorial(raw, exists = () => true) {
  if (!isObj(raw) || !Array.isArray(raw.steps)) return null;
  const words = (v, max) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max) : '');
  const spot = v => (Array.isArray(v) && v.length === 3 && v.every(n => isNum(n) && Math.abs(n) <= 1000) ? v.map(n => +n.toFixed(2)) : null);
  const steps = raw.steps.slice(0, TUTORIAL_MAX.steps).filter(isObj).map(s => {
    const at = [], known = new Set();
    for (const r of Array.isArray(s.at) ? s.at.slice(0, 100) : []) {
      const kind = isNum(r?.part) ? 'part' : isNum(r?.wire) ? 'wire' : null, id = kind && Math.round(r[kind]), key = `${kind}${id}`;
      if (!kind || known.has(key) || !exists(kind, id) || at.length >= TUTORIAL_MAX.points) continue;
      known.add(key);
      at.push({ [kind]: id });
    }
    const p = spot(s.cam?.p), t = spot(s.cam?.t), a = s.cam?.a;
    const cam = p && t && Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]) > 1 ? { p, t, a: isNum(a) && a > 0.1 && a < 10 ? +a.toFixed(3) : 1.6 } : null;
    return { title: words(s.title, TUTORIAL_MAX.title).replace(/\n/g, ' '), text: words(s.text, TUTORIAL_MAX.text), ...(at.length ? { at } : {}), ...(cam ? { cam } : {}) };
  });
  return steps.length ? { steps } : null;
}
/** a state with this tutorial, or without one */
export function withTutorial({ tutorial: _, ...state }, tutorial) { return tutorial ? { ...state, tutorial } : state; }

function cleanEndpoint(ep, ctx) {
  if (!isObj(ep)) return null;
  if (ep.kind === 'hole') {
    if (!isNum(ep.board) || typeof ep.hole !== 'string' || !ctx.holeKeys.has(ep.hole)) return null;
    return { kind: 'hole', board: ep.board, hole: ep.hole.slice(0, 24) };
  }
  if (ep.kind === 'pin') {
    if (!isNum(ep.part) || typeof ep.pin !== 'string' || ep.pin.length > 24) return null;
    return { kind: 'pin', part: ep.part, pin: ep.pin };
  }
  return null;
}

/**
 * @param raw   parsed JSON
 * @param ctx   { types: Set<string>, holeKeys: Set<string>, pinNames?: (type, pin) => boolean }
 * @returns {{ ok: true, state, dropped: string[] } | { ok: false, error: string }}
 */
export function normalizeState(raw, ctx) {
  if (!isObj(raw)) return { ok: false, error: 'That is not a circuit file.' };
  if (raw.version !== 2 && raw.version !== 3) return { ok: false, error: 'This circuit was saved in a format Circuit Dynamix does not know.' };
  if (!Array.isArray(raw.parts) || !Array.isArray(raw.wires)) return { ok: false, error: 'This circuit file is incomplete.' };
  if (raw.parts.length > MAX_PARTS || raw.wires.length > MAX_WIRES) return { ok: false, error: 'This circuit is too large to open.' };

  const dropped = [];
  const parts = [];
  const seen = new Set();
  for (const p of raw.parts) {
    if (!isObj(p) || !isNum(p.id) || !ctx.types.has(p.type) || !isNum(p.x) || !isNum(p.z)) { dropped.push('a part'); continue; }
    const id = Math.round(p.id);
    if (id < 0 || seen.has(id)) { dropped.push('a part'); continue; }
    seen.add(id);
    // where the part sits on the 2D diagram, if it has been moved there by hand
    const sch = isObj(p.sch) && isNum(p.sch.x) && isNum(p.sch.y) && Math.abs(p.sch.x) < 1e5 && Math.abs(p.sch.y) < 1e5
      ? { x: +p.sch.x.toFixed(2), y: +p.sch.y.toFixed(2), r: isNum(p.sch.r) ? ((Math.round(p.sch.r) % 4) + 4) % 4 : 0 }
      : null;
    const comments = cleanComments(p.comments);
    parts.push({
      id,
      type: p.type,
      x: +p.x.toFixed(3),
      z: +p.z.toFixed(3),
      rot: isNum(p.rot) ? p.rot : 0,
      ...([1, 2, 3].includes(p.tip) ? { tip: p.tip } : {}),      // stood on its end or its back
      props: clean(isObj(p.props) ? p.props : {}),
      burnt: p.burnt === true,
      ...(p.burnt === true && ['volts', 'amps', 'watts', 'back'].includes(p.why) ? { why: p.why } : {}),      // what burnt it
      ...(sch ? { sch } : {}),
      ...(comments.length ? { comments } : {}),
    });
  }
  const byId = new Map(parts.map(p => [p.id, p]));
  const wires = [];
  const wireIds = new Set();
  for (const w of raw.wires) {
    if (!isObj(w) || !isNum(w.id)) { dropped.push('a wire'); continue; }
    const id = Math.round(w.id);
    const a = cleanEndpoint(w.a, ctx), b = cleanEndpoint(w.b, ctx);
    const ok = ep => ep && (ep.kind === 'hole' ? true : byId.has(ep.part) && (!ctx.pinNames || ctx.pinNames(byId.get(ep.part).type, ep.pin)));
    if (wireIds.has(id) || !ok(a) || !ok(b)) { dropped.push('a wire'); continue; }
    wireIds.add(id);
    const joints = [];
    if (Array.isArray(w.joints)) {
      for (const j of w.joints.slice(0, 48)) {
        if (!isObj(j) || !isNum(j.x) || !isNum(j.y) || !isNum(j.z)) continue;
        joints.push({
          x: +Math.max(-240, Math.min(240, j.x)).toFixed(3),
          y: +Math.max(0.12, Math.min(60, j.y)).toFixed(3),
          z: +Math.max(-240, Math.min(240, j.z)).toFixed(3),
        });
      }
    }
    wires.push({
      id, a, b, color: typeof w.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(w.color) ? w.color : '#2e9e44',
      ...(w.plugs === true ? { plugs: true } : {}), ...(w.soft === true ? { soft: true } : {}),
      ...(joints.length ? { joints } : {}),
    });
  }
  const tutorial = cleanTutorial(raw.tutorial, (kind, id) => (kind === 'part' ? byId : wireIds).has(id));
  return { ok: true, state: withTutorial({ version: 3, parts, wires }, tutorial), dropped };
}

/** read a user-supplied file and validate it */
export async function readCircuitFile(file, ctx) {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'That file is too big to be a circuit.' };
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { return { ok: false, error: 'That file is not a Circuit Dynamix circuit.' }; }
  const res = normalizeState(raw, ctx);
  // a comment without a name is the reader's own only as long as it stays in their browser
  for (const p of res.state?.parts ?? []) for (const c of p.comments ?? []) c.name ||= 'Someone';
  return res;
}

export const emptyState = () => ({ version: 3, parts: [], wires: [] });

export function stateSize(state) {
  return { parts: state.parts.length, wires: state.wires.length };
}

/** the parts and wires that differ between two states, ready to write to the cloud */
export function diffStates(prev, next) {
  const out = { parts: [], wires: [], removedParts: [], removedWires: [] };
  for (const kind of ['parts', 'wires']) {
    const before = new Map((prev?.[kind] ?? []).map(x => [x.id, stableStringify(x)]));
    const after = new Set();
    for (const x of next[kind] ?? []) {
      after.add(x.id);
      if (before.get(x.id) !== stableStringify(x)) out[kind].push(x);
    }
    for (const id of before.keys()) if (!after.has(id)) out[kind === 'parts' ? 'removedParts' : 'removedWires'].push(id);
  }
  return out;
}

/** JSON with object keys in a fixed order, so data that came back from the cloud compares equal to the local copy */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isObj(value)) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}
