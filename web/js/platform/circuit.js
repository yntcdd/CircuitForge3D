// Checks and cleans circuit data before it is loaded, whatever it came from:
// an imported file, the local library, the cloud or a share link.
// Nothing here trusts its input: only known fields are kept, sizes are capped
// and every reference must point at something that exists.

export const MAX_PARTS = 3000;
export const MAX_WIRES = 6000;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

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
  if (raw.version !== 2 && raw.version !== 3) return { ok: false, error: 'This circuit was saved in a format CircuitForge does not know.' };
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
    parts.push({
      id,
      type: p.type,
      x: +p.x.toFixed(3),
      z: +p.z.toFixed(3),
      rot: isNum(p.rot) ? p.rot : 0,
      props: clean(isObj(p.props) ? p.props : {}),
      burnt: p.burnt === true,
      ...(sch ? { sch } : {}),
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
      ...(joints.length ? { joints } : {}),
    });
  }
  return { ok: true, state: { version: 3, parts, wires }, dropped };
}

/** read a user-supplied file and validate it */
export async function readCircuitFile(file, ctx) {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'That file is too big to be a circuit.' };
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { return { ok: false, error: 'That file is not a CircuitForge circuit.' }; }
  return normalizeState(raw, ctx);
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
