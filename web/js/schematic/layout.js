// Turns the circuit the 3D editor holds into a proper circuit diagram:
// standard symbols laid out on a grid, orthogonal wires, junction dots and
// ground symbols. The parts and the connections are the same data; only the
// drawing changes.
import { holesOf, holeInfo, pinPos, holeNear } from './geom.js';
import { SYMBOLS, terminalsOf, rotate, outward, text, LIGHT, LINE_PX } from './symbols.js';

const f = n => +n.toFixed(2);
const EPS = 1e-6;
const GAP = 3.5;                      // space kept between neighbouring symbols, enough for a wire to pass
const ROW_WIDTH = 56;                 // how wide a row of automatically placed symbols may get
const FIXED_UPRIGHT = new Set(['battery', 'supply', 'isource']);   // sources always stand with + on top
const SOURCE_TYPES = new Set(['battery', 'supply', 'aabattery', 'usbpower', 'isource']);   // parts that feed the power and ground rails
const RAIL_GAP = 4;                   // distance from the nearest symbol to the power or ground rail
const RAIL_STEP = 2.5;                // spacing when several rails stack up
const TAP_LEAD = 2.5;                 // how far a sideways pin runs out before turning to its rail

const boxOf = (box, x, y, r) => {
  const cs = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([px, py]) => rotate({ x: px, y: py }, r));
  const xs = cs.map(c => c.x), ys = cs.map(c => c.y);
  return { x1: x + Math.min(...xs), y1: y + Math.min(...ys), x2: x + Math.max(...xs), y2: y + Math.max(...ys) };
};

function symbolOf(part, def, x, y, r) {
  const pins = {};
  const terms = [];
  const map = terminalsOf(part.type);
  for (const [pin, local] of Object.entries(def.pins)) {
    const p = rotate(local, r);
    pins[pin] = { x: x + p.x, y: y + p.y };
    const i = map[pin];
    terms[i] ??= { key: `${part.id}#${i}`, part: part.id, x: x + p.x, y: y + p.y, dir: rotate(outward(local), r), net: null };
  }
  return { id: part.id, part, type: part.type, def, x, y, r, box: boxOf(def.box, x, y, r), pins, terms: terms.filter(Boolean), designator: '', value: def.value?.(part) ?? null };
}

/** a part nobody has placed on the diagram yet follows its position on the workbench */
function autoRotation(part, def) {
  const names = Object.keys(def.pins);
  if (names.length !== 2 || FIXED_UPRIGHT.has(part.type)) return 0;
  const a = pinPos(part, names[0]), b = pinPos(part, names[1]);
  if (!a || !b) return 0;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dy) > Math.abs(dx)) return dy > 0 ? 1 : 3;
  return dx > 0 ? 0 : 2;
}

function placeSymbols(parts) {
  const out = [];
  const waiting = [];
  for (const p of parts) {
    const def = SYMBOLS[p.type];
    if (!def) continue;
    const sch = p.sch && Number.isFinite(p.sch.x) && Number.isFinite(p.sch.y)
      ? { x: p.sch.x, y: p.sch.y, r: ((Math.round(p.sch.r ?? 0) % 4) + 4) % 4 } : null;
    if (sch) out.push(symbolOf(p, def, sch.x, sch.y, sch.r));
    else waiting.push({ p, def });
  }

  // Loop layout: place source at top, arrange others in a chain below forming a loop
  const sourceTypes = new Set(['battery', 'supply', 'isource']);
  const sourceIdx = waiting.findIndex(w => sourceTypes.has(w.p.type));
  
  if (sourceIdx >= 0 && waiting.length > 1) {
    // Extract source and sort others by connectivity
    const source = waiting.splice(sourceIdx, 1)[0];
    const sourceSize = boxOf(source.def.box, 0, 0, 0);
    const sourceW = sourceSize.x2 - sourceSize.x1;
    
    // Place source at top center
    const sourceX = ROW_WIDTH / 2 - sourceW / 2;
    const sourceY = 0;
    out.push(symbolOf(source.p, source.def, sourceX, sourceY - sourceSize.y1, 0));
    
    // Arrange others in a loop: top row goes right, bottom row comes back left
    const half = Math.ceil(waiting.length / 2);
    const topRow = waiting.slice(0, half);
    const bottomRow = waiting.slice(half).reverse();
    
    let cursorX = 0, topY = sourceSize.y2 - sourceSize.y1 + GAP * 2;
    let rowH = 0;
    
    // Top row: left to right
    for (const { p, def } of topRow) {
      const r = autoRotation(p, def);
      const size = boxOf(def.box, 0, 0, r);
      const w = size.x2 - size.x1, h = size.y2 - size.y1;
      let x = cursorX - size.x1, y = topY - size.y1;
      for (let i = 0; i < 60; i++) {
        const box = boxOf(def.box, x, y, r);
        const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
        if (!hit) break;
        y = hit.box.y2 + GAP - size.y1;
      }
      out.push(symbolOf(p, def, x, y, r));
      cursorX += w + GAP;
      rowH = Math.max(rowH, h);
    }
    
    // Bottom row: right to left (creates the loop return path)
    let bottomX = cursorX - GAP;
    const bottomY = topY + rowH + GAP * 2;
    for (const { p, def } of bottomRow) {
      const r = autoRotation(p, def);
      const size = boxOf(def.box, 0, 0, r);
      const w = size.x2 - size.x1, h = size.y2 - size.y1;
      bottomX -= w + GAP;
      let x = bottomX - size.x1, y = bottomY - size.y1;
      for (let i = 0; i < 60; i++) {
        const box = boxOf(def.box, x, y, r);
        const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
        if (!hit) break;
        y = hit.box.y2 + GAP - size.y1;
      }
      out.push(symbolOf(p, def, x, y, r));
    }
  } else {
    // Fallback: original row-based layout
    const rows = [];
    for (const item of [...waiting].sort((a, b) => a.p.z - b.p.z || a.p.id - b.p.id)) {
      const row = rows[rows.length - 1];
      if (row && item.p.z - row[0].p.z <= 4) row.push(item);
      else rows.push([item]);
    }
    let cursorX = 0, cursorY = 0;
    for (const row of rows) {
      row.sort((a, b) => a.p.x - b.p.x || a.p.id - b.p.id);
      let rowH = 0;
      for (const { p, def } of row) {
        const r = autoRotation(p, def);
        const size = boxOf(def.box, 0, 0, r);
        const w = size.x2 - size.x1, h = size.y2 - size.y1;
        if (cursorX > 0 && cursorX + w > ROW_WIDTH) { cursorY += rowH + GAP; cursorX = 0; rowH = 0; }
        let x = cursorX - size.x1, y = cursorY - size.y1;
        for (let i = 0; i < 60; i++) {
          const box = boxOf(def.box, x, y, r);
          const hit = out.find(s => box.x1 < s.box.x2 + 1 && box.x2 > s.box.x1 - 1 && box.y1 < s.box.y2 + 1 && box.y2 > s.box.y1 - 1);
          if (!hit) break;
          y = hit.box.y2 + GAP - size.y1;
        }
        out.push(symbolOf(p, def, x, y, r));
        cursorX += w + GAP;
        rowH = Math.max(rowH, h);
      }
      cursorY += rowH + GAP;
      cursorX = 0;
    }
  }

  // designators: R1, R2, C1, ... numbered by the order the parts were created
  const counters = new Map();
  for (const s of [...out].sort((a, b) => a.id - b.id)) {
    const n = (counters.get(s.def.prefix) ?? 0) + 1;
    counters.set(s.def.prefix, n);
    s.designator = s.def.prefix + n;
  }
  return out;
}

// ---------------------------------------------------------------- connections
const nodeOf = ep => (ep?.kind === 'hole' ? `B${ep.board}:${ep.hole}` : ep?.kind === 'pin' ? `P${ep.part}:${ep.pin}` : null);

/**
 * Which pins are joined, following the breadboard strips, the legs plugged
 * into them and the wires. `mounts` (part id -> board id) comes from the 3D
 * scene when it is available; without it the legs are matched by position.
 */
function netsOf(state, symbols, boards, mounts) {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    for (let c = k; parent.get(c) !== r;) { const n = parent.get(c); parent.set(c, r); c = n; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  const adj = new Map();
  const edge = (a, b, wireId) => {
    find(a); find(b);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push({ to: b, wireId });
    adj.get(b).push({ to: a, wireId });
  };

  const holes = holesOf();
  for (const b of boards) for (const [key, h] of holes) {
    const strip = `B${b.id}:G:${h.group}`;
    union(`B${b.id}:${key}`, strip);
    edge(`B${b.id}:${key}`, strip, null);       // so a path can be traced from a hole to the legs sharing its strip
  }

  const byId = new Map(state.parts.map(p => [p.id, p]));
  const termNode = new Map();          // node -> { key, term }
  for (const s of symbols) {
    const map = terminalsOf(s.type);
    const firstOfTerm = new Map();
    for (const pin of Object.keys(s.def.pins)) {
      const node = `P${s.id}:${pin}`;
      union(node, node);
      const t = s.terms[map[pin]];
      t.node = node;
      termNode.set(node, { key: t.key, term: t });
      if (!firstOfTerm.has(t.key)) firstOfTerm.set(t.key, node);
      // pins that share a spot on the symbol are tied inside the part
      for (const [other, idx] of Object.entries(map)) if (idx === map[pin] && other !== pin) union(node, `P${s.id}:${other}`);
    }
    const board = mounts ? byId.get(mounts[s.id]) : null;
    const candidates = mounts ? (board ? [board] : []) : boards;
    if (!candidates.length) continue;
    for (const pin of Object.keys(s.def.pins)) {
      const pos = pinPos(s.part, pin);
      if (!pos) continue;
      for (const b of candidates) {
        const key = holeNear(b, pos, 0.3);
        const group = key != null ? holeInfo(key)?.group : null;
        if (group == null) continue;
        const strip = `B${b.id}:G:${group}`;
        union(`P${s.id}:${pin}`, strip);
        edge(`P${s.id}:${pin}`, strip, null);
        break;
      }
    }
  }

  for (const w of state.wires) {
    const a = nodeOf(w.a), b = nodeOf(w.b);
    if (!a || !b) continue;
    union(a, b);
    edge(a, b, w.id);
  }

  const nets = new Map();              // root -> terminal list
  for (const { key, term } of termNode.values()) {
    const root = find(term.node);
    if (!nets.has(root)) nets.set(root, new Map());
    const net = nets.get(root);
    if (!net.has(key)) net.set(key, term);
    term.net = root;
  }

  // the + pin of a source feeds a power rail; its - pin feeds a ground rail
  const posRoots = new Set(), negRoots = new Set();
  for (const s of symbols) {
    if (!SOURCE_TYPES.has(s.type)) continue;
    if (s.pins.pos) posRoots.add(find(`P${s.id}:pos`));
    if (s.pins.neg) negRoots.add(find(`P${s.id}:neg`));
  }

  const links = [];
  const grounds = [];
  const railNets = [];
  for (const [root, terms] of nets) {
    const list = [...terms.values()];
    for (const t of list) t.net = root;
    const power = posRoots.has(root), ground = negRoots.has(root) && !power;
    if (power || ground) {
      // a lone ground terminal keeps its own ground symbol; everything else shares a rail
      if (ground && list.length === 1) { grounds.push({ x: list[0].x, y: list[0].y, dir: list[0].dir }); continue; }
      if (list.length >= 2) railNets.push({ root, list, ground });
      continue;
    }
    if (list.length < 2) continue;

    // a spanning tree over the terminals, so every drawn line is a real connection
    const start = list[0].node;
    const seen = new Map([[start, { parent: null, wireId: null }]]);
    const queue = [start];
    while (queue.length) {
      const n = queue.shift();
      for (const e of adj.get(n) ?? []) {
        if (seen.has(e.to)) continue;
        seen.set(e.to, { parent: n, wireId: e.wireId });
        queue.push(e.to);
      }
    }
    for (const t of list.slice(1)) {
      let n = t.node, wireId = null;
      for (;;) {
        const step = seen.get(n);
        if (!step || step.parent == null) break;
        if (wireId == null && step.wireId != null) wireId = step.wireId;
        n = step.parent;
        const other = termNode.get(n);
        if (other && other.key !== t.key) {
          const a = other.term;
          if (a.x !== t.x || a.y !== t.y) links.push({ a: { x: a.x, y: a.y, dir: a.dir, part: a.part }, b: { x: t.x, y: t.y, dir: t.dir, part: t.part }, wireId, net: root });
          break;
        }
      }
    }
  }

  // one bus above the circuit for each power net and one below it for each ground net,
  // with a tap from every terminal on that net
  const rails = [];
  if (railNets.length && symbols.length) {
    let top = Infinity, bottom = -Infinity;
    for (const s of symbols) {
      top = Math.min(top, s.box.y1); bottom = Math.max(bottom, s.box.y2);
      for (const t of s.terms) { top = Math.min(top, t.y); bottom = Math.max(bottom, t.y); }
    }
    const attach = t => f(t.dir.x !== 0 ? t.x + t.dir.x * TAP_LEAD : t.x);
    const sized = railNets.map(r => {
      // taps that would land on the same rail point are spread out, so each one gets its own junction
      const placed = r.list.map(t => ({ t, x: attach(t) })).sort((p, q) => p.x - q.x);
      for (let i = 1; i < placed.length; i++) {
        if (placed[i].x - placed[i - 1].x < 1.2) placed[i].x = f(placed[i - 1].x + 1.5);
      }
      const xs = placed.map(p => p.x);
      return { ...r, taps: placed, x1: f(Math.min(...xs) - 1.5), x2: f(Math.max(...xs) + 1.5) };
    });
    // narrower rails sit nearest the circuit, so an outer supply's rail can span above them
    // without any of its taps having to cross another supply's rail
    const bySpan = (p, q) => {
      const d = (p.x2 - p.x1) - (q.x2 - q.x1);
      if (Math.abs(d) > 0.05) return d;
      return p.x1 - q.x1 || (p.root < q.root ? -1 : 1);
    };
    const groups = [
      { kind: 'power', dir: -1, from: top, list: sized.filter(r => !r.ground).sort(bySpan) },
      { kind: 'ground', dir: 1, from: bottom, list: sized.filter(r => r.ground).sort(bySpan) },
    ];
    for (const g of groups) {
      g.list.forEach((r, i) => {
        const y = f(g.from + g.dir * (RAIL_GAP + i * RAIL_STEP));
        const { x1, x2 } = r;
        rails.push({ x1, y1: y, x2, y2: y, net: r.root, kind: g.kind });
        // the single ground symbol hangs off the far end of the ground rail
        if (g.kind === 'ground') grounds.push({ x: x1, y, dir: { x: 0, y: 1 } });
        for (const { t, x } of r.taps) {
          links.push({
            a: { x: t.x, y: t.y, dir: t.dir, part: t.part },
            b: { x, y, dir: { x: 0, y: -g.dir }, part: null },
            wireId: null, net: r.root, rail: true,
          });
        }
      });
    }
  }
  return { links, grounds, rails };
}

// ---------------------------------------------------------------- routing
const spanX = s => [Math.min(s.x1, s.x2), Math.max(s.x1, s.x2)];
const spanY = s => [Math.min(s.y1, s.y2), Math.max(s.y1, s.y2)];

function onSegment(s, p) {
  const [x1, x2] = spanX(s), [y1, y2] = spanY(s);
  return p.x >= x1 - EPS && p.x <= x2 + EPS && p.y >= y1 - EPS && p.y <= y2 + EPS;
}

// ---------------------------------------------- routing around the symbols
const CLEAR = 0.5;                 // preferred gap between a wire and a symbol body
const BEND = 3;                    // a turn costs this much, so routes stay simple
const HUG = 12;                    // slipping inside that gap is allowed when space is tight, at a cost
const CROSS_WIRE = 40;             // crossing another net's wire (no junction dot)
const CROSS_RAIL = 160;            // crossing another net's rail
const BODY = 0.15;                 // a wire through a symbol body this deep is inside it
const STEP = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];   // E, S, W, N
const dirIndex = d => (d?.x > 0 ? 0 : d?.y > 0 ? 1 : d?.x < 0 ? 2 : d?.y < 0 ? 3 : -1);

/** drop repeated and collinear points so the drawing and the junction dots stay simple */
function simplify(pts) {
  const out = [];
  for (const raw of pts) {
    const q = { x: f(raw.x), y: f(raw.y) };
    let dup = false;
    while (out.length) {
      const b = out[out.length - 1];
      if (Math.abs(b.x - q.x) < EPS && Math.abs(b.y - q.y) < EPS) { dup = true; break; }
      if (out.length < 2) break;
      const a = out[out.length - 2];
      const sameX = Math.abs(a.x - b.x) < EPS && Math.abs(b.x - q.x) < EPS;
      const sameY = Math.abs(a.y - b.y) < EPS && Math.abs(b.y - q.y) < EPS;
      if (!sameX && !sameY) break;
      const between = sameX ? (b.y - a.y) * (q.y - b.y) >= -EPS : (b.x - a.x) * (q.x - b.x) >= -EPS;
      if (!between) break;            // a reversal is not collinear: keep the point
      out.pop();
    }
    if (!dup) out.push(q);
  }
  return out;
}

/** the lines a wire may run along near a link: whole units plus every terminal row and column */
function lattice(a, b, terms, pad) {
  const x1 = Math.floor(Math.min(a.x, b.x) - pad), x2 = Math.ceil(Math.max(a.x, b.x) + pad);
  const y1 = Math.floor(Math.min(a.y, b.y) - pad), y2 = Math.ceil(Math.max(a.y, b.y) + pad);
  const xs = new Set(), ys = new Set();
  for (let x = x1; x <= x2; x++) xs.add(x);
  for (let y = y1; y <= y2; y++) ys.add(y);
  for (const t of terms) {
    if (t.x >= x1 - EPS && t.x <= x2 + EPS) xs.add(f(t.x));
    if (t.y >= y1 - EPS && t.y <= y2 + EPS) ys.add(f(t.y));
  }
  // the endpoints are always valid lines, even when they fall between whole units
  xs.add(f(a.x)); xs.add(f(b.x));
  ys.add(f(a.y)); ys.add(f(b.y));
  return { xs: [...xs].sort((p, q) => p - q), ys: [...ys].sort((p, q) => p - q) };
}

/**
 * Cost of one orthogonal step (px,py) -> (qx,qy), or -1 when the step is not allowed.
 * `prev` is the direction index the path arrived with (-1 at the start), `final` marks the step into b.
 * The obstacle lists in `c` are flat number arrays so the inner search loop allocates nothing:
 *   bars   x1,y1,x2,y2,own     symbol bodies and ground glyphs (own = part id or -1)
 *   pads   x1,y1,x2,y2,own     the same boxes grown by CLEAR (hugging them costs HUG)
 *   other  x1,y1,x2,y2,rail    ink of other nets (normalised: x1<=x2, y1<=y2)
 *   mine   x1,y1,x2,y2         ink of the same net already routed
 *   foreign tx,ty              pins of other nets
 *
 * Hard rules: no wire through a symbol body (beyond a short pin stub), no wire through another net's
 * pin, along another net's ink or across another net's rail, corners never rest on other ink, and a
 * rail tap reaches its rail straight from the circuit side without riding on it.
 */
function moveCost(px, py, qx, qy, prev, final, c) {
  const first = prev < 0;
  const dx = qx - px, dy = qy - py;
  const horiz = Math.abs(dy) < EPS;
  let cost = Math.abs(dx) + Math.abs(dy);
  if (cost < EPS) return -1;
  const k = horiz ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
  const bend = !first && prev !== k;
  if (first) {
    if (c.startDir >= 0 && k !== c.startDir) {
      if (!c.firstFree && !c.relax) return -1;
      cost += 60;
    }
  } else if (bend) cost += BEND;
  const lo = horiz ? Math.min(px, qx) : Math.min(py, qy);
  const hi = horiz ? Math.max(px, qx) : Math.max(py, qy);
  const fix = horiz ? py : px;
  const relax = c.relax;
  let i, own, x1, y1, x2, y2;

  // symbol bodies and ground glyphs: only a short stub inside a link's own part is allowed
  const bars = c.bars;
  for (i = 0; i < bars.length; i += 5) {
    x1 = bars[i]; y1 = bars[i + 1]; x2 = bars[i + 2]; y2 = bars[i + 3];
    let hit = false, stub = 0;
    if (horiz) {
      if (fix > y1 + BODY && fix < y2 - BODY && Math.min(hi, x2 - BODY) - Math.max(lo, x1 + BODY) > EPS) {
        hit = true; stub = Math.max(lo, x1); stub = Math.min(hi, x2) - stub;
      }
    } else if (fix > x1 + BODY && fix < x2 - BODY && Math.min(hi, y2 - BODY) - Math.max(lo, y1 + BODY) > EPS) {
      hit = true; stub = Math.min(hi, y2) - Math.max(lo, y1);
    }
    if (!hit) continue;
    own = bars[i + 4];
    if (own >= 0 && stub <= 2 && ((first && own === c.aPart) || (final && own === c.bPart))) continue;
    if (!relax) return -1;
    cost += 5000;
  }
  // preferred clearance: costly but not forbidden, so tight layouts still route
  const pads = c.pads;
  for (i = 0; i < pads.length; i += 5) {
    own = pads[i + 4];
    if (own >= 0 && ((first && own === c.aPart) || (final && own === c.bPart))) continue;
    x1 = pads[i]; y1 = pads[i + 1]; x2 = pads[i + 2]; y2 = pads[i + 3];
    if (horiz
      ? fix > y1 + EPS && fix < y2 - EPS && Math.min(hi, x2) - Math.max(lo, x1) > EPS
      : fix > x1 + EPS && fix < x2 - EPS && Math.min(hi, y2) - Math.max(lo, y1) > EPS) { cost += HUG; break; }
  }
  // pins of other nets (with a small clearance so no wire grazes a fractional pin)
  const foreign = c.foreign;
  for (i = 0; i < foreign.length; i += 2) {
    const on = horiz
      ? Math.abs(foreign[i + 1] - fix) <= 0.05 && foreign[i] >= lo - 0.05 && foreign[i] <= hi + 0.05
      : Math.abs(foreign[i] - fix) <= 0.05 && foreign[i + 1] >= lo - 0.05 && foreign[i + 1] <= hi + 0.05;
    if (on) { if (!relax) return -1; cost += 5000; }
  }
  const isTap = c.railY === c.railY;
  // ink of other nets
  const other = c.other;
  for (i = 0; i < other.length; i += 5) {
    x1 = other[i]; y1 = other[i + 1]; x2 = other[i + 2]; y2 = other[i + 3];
    const oHoriz = Math.abs(y1 - y2) < EPS;
    if (oHoriz === horiz) {
      // parallel wires stay visibly apart: a fractional wire 0.01 from a lattice line must not hug it
      const ov = horiz
        ? (Math.abs(fix - y1) < 0.05 ? Math.min(hi, x2) - Math.max(lo, x1) : 0)
        : (Math.abs(fix - x1) < 0.05 ? Math.min(hi, y2) - Math.max(lo, y1) : 0);
      if (ov > 0.01) return -1;      // never share ink with another net, not even when relaxing
    }
    // an end of theirs on our segment?
    const ends = horiz
      ? (Math.abs(y1 - fix) <= EPS && x1 >= lo - EPS && x1 <= hi + EPS) || (Math.abs(y2 - fix) <= EPS && x2 >= lo - EPS && x2 <= hi + EPS)
      : (Math.abs(x1 - fix) <= EPS && y1 >= lo - EPS && y1 <= hi + EPS) || (Math.abs(x2 - fix) <= EPS && y2 >= lo - EPS && y2 <= hi + EPS);
    if (ends) return -1;
    // P (start) resting on their line: a corner there reads as a joint
    const pOn = oHoriz
      ? Math.abs(py - y1) <= EPS && px >= x1 - EPS && px <= x2 + EPS
      : Math.abs(px - x1) <= EPS && py >= y1 - EPS && py <= y2 + EPS;
    if ((first || bend) && pOn) return -1;
    if (final && (oHoriz
      ? Math.abs(qy - y1) <= EPS && qx >= x1 - EPS && qx <= x2 + EPS
      : Math.abs(qx - x1) <= EPS && qy >= y1 - EPS && qy <= y2 + EPS)) return -1;
    // passing straight through their line at a lattice point is an ordinary crossing
    const cross = (!first && !bend && pOn) || (oHoriz !== horiz && (horiz
      ? x1 > lo + EPS && x1 < hi - EPS && fix > y1 + EPS && fix < y2 - EPS
      : fix > x1 + EPS && fix < x2 - EPS && y1 > lo + EPS && y1 < hi - EPS));
    if (cross) {
      if (isTap && other[i + 4] === 1) return -1;    // a tap never crosses another net's rail
      cost += other[i + 4] === 1 ? CROSS_RAIL : CROSS_WIRE;
    }
  }
  // ink of the same net: sharing a track would double the ink and fake junction dots, so avoid it
  const mine = c.mine;
  for (i = 0; i < mine.length; i += 4) {
    x1 = mine[i]; y1 = mine[i + 1]; x2 = mine[i + 2]; y2 = mine[i + 3];
    const oHoriz = Math.abs(y1 - y2) < EPS;
    if (oHoriz === horiz) {
      const ov = horiz
        ? (Math.abs(fix - y1) < EPS ? Math.min(hi, x2) - Math.max(lo, x1) : 0)
        : (Math.abs(fix - x1) < EPS ? Math.min(hi, y2) - Math.max(lo, y1) : 0);
      if (ov > 0.01) return -1;      // same-net tracks never share ink either
    }
    const pOn = oHoriz
      ? Math.abs(py - y1) <= EPS && px >= x1 - EPS && px <= x2 + EPS
      : Math.abs(px - x1) <= EPS && py >= y1 - EPS && py <= y2 + EPS;
    if (!first && bend && pOn) { if (!relax) return -1; cost += 5000; }
    // joining the same net is allowed; the cost just keeps routes tidy
    if ((!first && !bend && pOn)
      || (horiz
        ? (Math.abs(y1 - fix) <= EPS && x1 >= lo - EPS && x1 <= hi + EPS) || (Math.abs(y2 - fix) <= EPS && x2 >= lo - EPS && x2 <= hi + EPS)
        : (Math.abs(x1 - fix) <= EPS && y1 >= lo - EPS && y1 <= hi + EPS) || (Math.abs(x2 - fix) <= EPS && y2 >= lo - EPS && y2 <= hi + EPS))
      || (oHoriz !== horiz && (horiz
        ? x1 > lo + EPS && x1 < hi - EPS && fix > y1 + EPS && fix < y2 - EPS
        : fix > x1 + EPS && fix < x2 - EPS && y1 > lo + EPS && y1 < hi - EPS))) {
      cost += CROSS_WIRE;
    }
  }
  // reserved approach lanes of rail taps: nobody else may enter the little column just in front
  // of an unrouted tap's rail point, so every tap keeps a clear perpendicular approach.
  // Each lane runs from the rail line (open end, so stacked rails never collide) to LANE units
  // into the circuit (closed end, so no corner may park on the edge of the approach).
  const lanes = c.lanes;
  for (i = 0; i < lanes.length; i += 3) {
    const lx = lanes[i], far = lanes[i + 1], rail = lanes[i + 2];
    let blocked;
    if (far < rail) {       // ground rail: band [far, rail), closed at far
      blocked = horiz
        ? fix >= far - EPS && fix < rail - EPS && lx >= lo - EPS && lx <= hi + EPS
        : Math.abs(fix - lx) <= EPS && hi >= far - EPS && lo < rail - EPS;
    } else {                // power rail: band (rail, far], closed at far
      blocked = horiz
        ? fix <= far + EPS && fix > rail + EPS && lx >= lo - EPS && lx <= hi + EPS
        : Math.abs(fix - lx) <= EPS && lo <= far + EPS && hi > rail + EPS;
    }
    if (blocked) { if (!relax) return -1; cost += 5000; }
  }
  // a rail tap arrives at its rail perpendicularly, from the circuit side, and never rides on it
  if (isTap) {
    const ry = c.railY;
    let off;
    if (horiz) off = Math.abs(fix - ry) < EPS;
    else off = Math.abs(py - ry) < EPS || (Math.abs(qy - ry) < EPS && !final) || (ry > lo + EPS && ry < hi - EPS);
    if (off) return -1;
  }
  return cost;
}

/** cost of a whole candidate polyline; null if any step breaks a rule */
function pathCost(pts, ctx) {
  let total = 0, prev = -1;
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const P = pts[i], Q = pts[i + 1];
    const dx = Q.x - P.x, dy = Q.y - P.y;
    const k = dx > EPS ? 0 : dy > EPS ? 1 : dx < -EPS ? 2 : dy < -EPS ? 3 : -1;
    if (k < 0) return null;
    const final = i === n - 1;
    if (final && ctx.goalDir >= 0 && k !== ctx.goalDir) return null;
    const step = moveCost(P.x, P.y, Q.x, Q.y, prev, final, ctx);
    if (step < 0) return null;
    total += step;
    prev = k;
  }
  return total;
}

/** the plain shapes a link can take without a search: straight, or a single L */
function directRoute(l, ctx) {
  const a = { x: l.a.x, y: l.a.y }, b = { x: l.b.x, y: l.b.y };
  const shapes = [];
  if (Math.abs(a.x - b.x) < EPS || Math.abs(a.y - b.y) < EPS) shapes.push([a, b]);
  shapes.push([a, { x: b.x, y: a.y }, b]);
  if (!l.rail) shapes.push([a, { x: a.x, y: b.y }, b]);
  let best = null, cost = Infinity;
  for (const shape of shapes) {
    const pts = simplify(shape);
    if (pts.length < 2) continue;
    const c = pathCost(pts, ctx);
    if (c == null || c >= cost) continue;
    best = pts; cost = c;
  }
  return best;
}

/** keep only the entries of a flat obstacle list that lie inside the search window */
function clipFlat(src, stride, bx1, by1, bx2, by2, points) {
  const out = [];
  for (let i = 0; i < src.length; i += stride) {
    const inside = points
      ? src[i] >= bx1 && src[i] <= bx2 && src[i + 1] >= by1 && src[i + 1] <= by2
      : src[i] <= bx2 && src[i + 2] >= bx1 && src[i + 1] <= by2 && src[i + 3] >= by1;
    if (inside) for (let k = 0; k < stride; k++) out.push(src[i + k]);
  }
  return out;
}

/** the cheapest orthogonal route from a to b: leaves a the way its pin points, arrives at b head-on */
function search(l, ctx, opts = {}) {
  const ax = l.a.x, ay = l.a.y, bx = l.b.x, by = l.b.y;
  const { xs, ys } = lattice({ x: ax, y: ay }, { x: bx, y: by }, ctx.terms, opts.pad ?? 10);
  const nx = xs.length, ny = ys.length;
  if (nx * ny > 32000) return null;
  const ix = new Map(), iy = new Map();
  for (let i = 0; i < nx; i++) ix.set(xs[i], i);
  for (let j = 0; j < ny; j++) iy.set(ys[j], j);
  const si = ix.get(f(ax)), sj = iy.get(f(ay)), ti = ix.get(f(bx)), tj = iy.get(f(by));
  if (si == null || sj == null || ti == null || tj == null) return null;

  // only what lies near this link matters
  const wx1 = xs[0] - 1, wx2 = xs[nx - 1] + 1, wy1 = ys[0] - 1, wy2 = ys[ny - 1] + 1;
  const lanes = [];
  for (let i = 0; i < ctx.lanes.length; i += 3) {
    const lx = ctx.lanes[i], far = ctx.lanes[i + 1], rail = ctx.lanes[i + 2];
    if (lx >= wx1 && lx <= wx2 && Math.max(far, rail) >= wy1 && Math.min(far, rail) <= wy2) lanes.push(lx, far, rail);
  }
  const c = {
    startDir: ctx.startDir, aPart: ctx.aPart, bPart: ctx.bPart, railY: ctx.railY,
    firstFree: !!opts.firstFree, relax: !!opts.relax, lanes,
    bars: clipFlat(ctx.bars, 5, wx1, wy1, wx2, wy2),
    pads: clipFlat(ctx.pads, 5, wx1, wy1, wx2, wy2),
    other: clipFlat(ctx.other, 5, wx1, wy1, wx2, wy2),
    mine: clipFlat(ctx.mine, 4, wx1, wy1, wx2, wy2),
    foreign: clipFlat(ctx.foreign, 2, wx1, wy1, wx2, wy2, true),
  };

  const size = nx * ny * 5;
  const cost = new Float64Array(size).fill(Infinity);
  const parent = new Int32Array(size).fill(-1);
  const done = new Uint8Array(size);
  const heapF = [], heapS = [];
  const push = (fv, s) => {
    let i = heapF.length;
    heapF.push(fv); heapS.push(s);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= fv) break;
      heapF[i] = heapF[p]; heapS[i] = heapS[p];
      i = p;
    }
    heapF[i] = fv; heapS[i] = s;
  };
  const pop = () => {
    const top = heapS[0], fv = heapF.pop(), s = heapS.pop(), n = heapF.length;
    if (n) {
      let i = 0;
      for (;;) {
        let ch = i * 2 + 1;
        if (ch >= n) break;
        if (ch + 1 < n && heapF[ch + 1] < heapF[ch]) ch++;
        if (heapF[ch] >= fv) break;
        heapF[i] = heapF[ch]; heapS[i] = heapS[ch];
        i = ch;
      }
      heapF[i] = fv; heapS[i] = s;
    }
    return top;
  };

  const goalDir = ctx.goalDir;
  const guess = (x, y) => (Math.abs(x - bx) + Math.abs(y - by)) * 2.2;
  const start = (si * ny + sj) * 5 + 4;
  cost[start] = 0;
  push(guess(ax, ay), start);
  let visits = 0, goal = -1;
  const limit = opts.visits ?? 20000;
  while (heapF.length && visits++ < limit) {
    const s = pop();
    if (done[s]) continue;
    done[s] = 1;
    const d = s % 5, node = (s - d) / 5, i = Math.floor(node / ny), j = node % ny;
    if (i === ti && j === tj) { goal = s; break; }
    const Px = xs[i], Py = ys[j];
    const prev = d === 4 ? -1 : d;
    for (let k = 0; k < 4; k++) {
      if (d === 4 && c.startDir >= 0 && k !== c.startDir && !c.firstFree && !c.relax) continue;
      if (prev >= 0 && k === (prev + 2) % 4) continue;            // no immediate U-turn
      const ni = i + STEP[k].x, nj = j + STEP[k].y;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const isGoal = ni === ti && nj === tj;
      if (isGoal && goalDir >= 0 && k !== goalDir) continue;      // must arrive head-on
      const Qx = xs[ni], Qy = ys[nj];
      const step = moveCost(Px, Py, Qx, Qy, prev, isGoal, c);
      if (step < 0) continue;
      const next = (ni * ny + nj) * 5 + k;
      const nc = cost[s] + step;
      if (nc < cost[next]) {
        cost[next] = nc; parent[next] = s;
        push(nc + guess(Qx, Qy), next);
      }
    }
  }
  if (goal < 0) return null;
  const pts = [];
  for (let s = goal; s >= 0; s = parent[s]) {
    const d = s % 5, node = (s - d) / 5;
    pts.push({ x: xs[Math.floor(node / ny)], y: ys[node % ny] });
    if (s === start) break;
  }
  pts.reverse();
  return simplify(pts);
}

/** last resort when no route can be found: a plain L so the connection is still drawn */
function fallbackRoute(l) {
  const a = { x: l.a.x, y: l.a.y }, b = { x: l.b.x, y: l.b.y };
  if (Math.abs(a.x - b.x) < EPS || Math.abs(a.y - b.y) < EPS) return simplify([a, b]);
  return simplify([a, { x: b.x, y: a.y }, b]);
}

function routeLinks(links, symbols, grounds = [], rails = []) {
  const bars = symbols.map(s => ({ x1: s.box.x1, y1: s.box.y1, x2: s.box.x2, y2: s.box.y2, own: s.id }));
  for (const g of grounds) {
    const n = { x: -g.dir.y, y: g.dir.x }, end = { x: g.x + g.dir.x * 2, y: g.y + g.dir.y * 2 }, half = 0.85;
    bars.push({
      x1: Math.min(g.x, end.x) - Math.abs(n.x) * half, x2: Math.max(g.x, end.x) + Math.abs(n.x) * half,
      y1: Math.min(g.y, end.y) - Math.abs(n.y) * half, y2: Math.max(g.y, end.y) + Math.abs(n.y) * half, own: -1,
    });
  }
  const barsF = [], padsF = [];
  for (const b of bars) {
    barsF.push(b.x1, b.y1, b.x2, b.y2, b.own);
    padsF.push(b.x1 - CLEAR, b.y1 - CLEAR, b.x2 + CLEAR, b.y2 + CLEAR, b.own);
  }
  const terms = symbols.flatMap(s => s.terms);
  // the rails are already there before any wire is routed, so other nets steer clear of them
  const segs = rails.map(r => ({ x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2, net: r.net, rail: true }));
  // each rail tap reserves a short approach column in front of its rail point; it is shorter
  // than the gap between stacked rails (RAIL_STEP), so it never reaches the neighbouring rail
  const LANE = 1;
  const tapLanes = links.filter(k => k.rail).map(k => ({
    link: k,
    x: k.b.x,
    far: k.b.dir.y < 0 ? k.b.y - LANE : k.b.y + LANE,   // circuit-side end of the lane
    rail: k.b.y,
  }));
  // short links first: they get the direct route and the long ones go around
  const order = [...links].sort((p, q) => (Math.abs(p.a.x - p.b.x) + Math.abs(p.a.y - p.b.y)) - (Math.abs(q.a.x - q.b.x) + Math.abs(q.a.y - q.b.y)));
  const routed = new Set();
  for (const l of order) {
    const other = [], mine = [], foreign = [], lanes = [];
    for (const s of segs) {
      if (s.net !== l.net) other.push(s.x1, s.y1, s.x2, s.y2, s.rail ? 1 : 0);
      else if (!s.rail) mine.push(s.x1, s.y1, s.x2, s.y2);
    }
    for (const t of terms) if (t.net !== l.net) foreign.push(t.x, t.y);
    // only taps that are still waiting need their approach kept clear; routed ones have real ink
    for (const lane of tapLanes) if (lane.link !== l && !routed.has(lane.link)) lanes.push(lane.x, lane.far, lane.rail);
    const rail = l.rail ? rails.find(r => r.net === l.net) : null;
    const ctx = {
      terms, bars: barsF, pads: padsF, other, mine, foreign, lanes,
      aPart: l.a.part ?? -1, bPart: l.b.part ?? -1,
      startDir: dirIndex(l.a.dir),
      goalDir: l.b.dir && (l.b.dir.x || l.b.dir.y) ? dirIndex({ x: -l.b.dir.x, y: -l.b.dir.y }) : -1,
      railY: rail ? rail.y1 : NaN,
      firstFree: false, relax: false,
    };
    let pts = directRoute(l, ctx);
    if (!pts) {
      for (const opts of [{ pad: 10 }, { pad: 10, firstFree: true }, { pad: 18, firstFree: true }, { pad: 30, firstFree: true }, { pad: 30, firstFree: true, relax: true }]) {
        pts = search(l, ctx, opts);
        if (pts) break;
      }
      pts = pts ?? fallbackRoute(l);
    }
    routed.add(l);
    l.points = pts;
    for (let i = 0; i < l.points.length - 1; i++) {
      const p = l.points[i], q = l.points[i + 1];
      if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < EPS) continue;
      segs.push({ x1: Math.min(p.x, q.x), y1: Math.min(p.y, q.y), x2: Math.max(p.x, q.x), y2: Math.max(p.y, q.y), net: l.net });
    }
  }

  // a dot wherever three or more wire arms meet, which is what tells a joint from a crossing
  const points = new Map();
  const note = p => { const k = `${f(p.x)},${f(p.y)}`; if (!points.has(k)) points.set(k, { x: p.x, y: p.y }); };
  for (const l of links) for (const p of l.points) note(p);
  for (const r of rails) { note({ x: r.x1, y: r.y1 }); note({ x: r.x2, y: r.y2 }); }
  const dots = [];
  for (const p of points.values()) {
    let arms = 0;
    for (const s of segs) {
      if (!onSegment(s, p)) continue;
      const atEnd = (Math.abs(p.x - s.x1) < EPS && Math.abs(p.y - s.y1) < EPS)
        || (Math.abs(p.x - s.x2) < EPS && Math.abs(p.y - s.y2) < EPS);
      arms += atEnd ? 1 : 2;      // a line passing through a point contributes both its halves
    }
    if (arms >= 3) dots.push({ x: p.x, y: p.y });
  }
  return dots;
}

// ---------------------------------------------------------------- labels
const segBox = (a, b) => ({ x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) });
const overlaps = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

function groundBox(g) {
  return segBox(g, { x: g.x + g.dir.x * 1.8, y: g.y + g.dir.y * 1.8 });
}

/** put each designator and value where no wire, rail, ground symbol or neighbour runs through it */
function placeLabels(symbols, links, grounds, rails = []) {
  const solid = symbols.map(s => s.box);
  for (const l of links) for (let i = 1; i < l.points.length; i++) solid.push(segBox(l.points[i - 1], l.points[i]));
  for (const g of grounds) solid.push(groundBox(g));
  for (const r of rails) solid.push(segBox({ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }));
  const taken = [];
  const free = c => !solid.some(o => overlaps(c.rect, o)) && !taken.some(o => overlaps(c.rect, o));
  const pick = (s, str, size, prefer) => {
    const w = 0.6 * size * str.length, h = size * 1.2;
    const cx = (s.box.x1 + s.box.x2) / 2, cy = (s.box.y1 + s.box.y2) / 2;
    const at = (x, y, anchor) => {
      const x1 = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w;
      return { x, y, anchor, rect: { x1, y1: y - h / 2, x2: x1 + w, y2: y + h / 2 } };
    };
    const first = prefer === 'above'
      ? [at(cx, s.box.y1 - 0.85, 'middle'), at(s.box.x2 + 0.6, cy, 'start'), at(s.box.x1 - 0.6, cy, 'end'), at(cx, s.box.y2 + 0.9, 'middle')]
      : [at(cx, s.box.y2 + 0.9, 'middle'), at(s.box.x2 + 0.6, cy, 'start'), at(s.box.x1 - 0.6, cy, 'end'), at(cx, s.box.y1 - 0.85, 'middle')];
    let spot = first.find(free);
    // everything nearby is taken: walk away from the symbol until there is room
    for (let k = 1; !spot && k <= 8; k++) {
      spot = [at(cx, s.box.y2 + 0.9 + k * 1.3, 'middle'), at(cx, s.box.y1 - 0.85 - k * 1.3, 'middle'),
        at(s.box.x2 + 0.6 + k * 1.2, cy, 'start'), at(s.box.x1 - 0.6 - k * 1.2, cy, 'end')].find(free);
    }
    spot ??= first[0];
    taken.push(spot.rect);
    return spot;
  };
  for (const s of symbols) {
    s.designatorAt = s.designator ? pick(s, s.designator, 1, 'above') : null;
    s.valueAt = s.value && !s.def.hideValue ? pick(s, s.value, 0.95, 'below') : null;
  }
}

// ---------------------------------------------------------------- layout
export function buildLayout(state, opts = {}) {
  const parts = state.parts ?? [];
  const boards = parts.filter(p => p.type === 'breadboard');
  const symbols = placeSymbols(parts);
  const { links, grounds, rails } = netsOf(state, symbols, boards, opts.mounts);
  const dots = routeLinks(links, symbols, grounds, rails);
  placeLabels(symbols, links, grounds, rails);

  const netOfPin = new Map();
  for (const s of symbols) for (const [pin, p] of Object.entries(s.pins)) {
    const t = s.terms[terminalsOf(s.type)[pin]];
    if (t) netOfPin.set(`${s.id}:${pin}`, t.net);
  }

  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const add = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
  for (const s of symbols) { add(s.box.x1 - 1.5, s.box.y1 - 1.7); add(s.box.x2 + 1.5, s.box.y2 + 1.9); }
  for (const l of links) for (const p of l.points) add(p.x, p.y);
  for (const r of rails) { add(r.x1 - 0.5, r.y1); add(r.x2 + 0.5, r.y2); }
  for (const g of grounds) { add(g.x - 1.2, g.y - 1.2); add(g.x + 1.2, g.y + 1.2); add(g.x + g.dir.x * 2.2, g.y + g.dir.y * 2.2); }
  for (const s of symbols) for (const l of [s.designatorAt, s.valueAt]) if (l) { add(l.rect.x1, l.rect.y1); add(l.rect.x2, l.rect.y2); }
  const bounds = Number.isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;

  return {
    symbols, links, dots, grounds, rails, bounds, netOfPin,
    /** are these two symbol pins already joined by the circuit? */
    joined(a, b) {
      const na = netOfPin.get(`${a.part}:${a.pin}`), nb = netOfPin.get(`${b.part}:${b.pin}`);
      return na != null && na === nb;
    },
  };
}

// ---------------------------------------------------------------- drawing
const LINE = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const pen = (color, width = LINE_PX) => `stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"`;

function groundMarkup(g, th) {
  const d = g.dir, n = { x: -d.y, y: d.x };
  const at = k => ({ x: g.x + d.x * k, y: g.y + d.y * k });
  let out = `<line x1="${f(g.x)}" y1="${f(g.y)}" x2="${f(at(1).x)}" y2="${f(at(1).y)}" ${LINE} ${pen(th.ink)}/>`;
  for (const [k, half] of [[1, 0.8], [1.4, 0.55], [1.8, 0.25]]) {
    const c = at(k), a = { x: c.x + n.x * half, y: c.y + n.y * half }, b = { x: c.x - n.x * half, y: c.y - n.y * half };
    out += `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" ${LINE} ${pen(th.ink)}/>`;
  }
  return out;
}

function symbolMarkup(s, th, selected, live) {
  const c = { th, part: s.part, live: live?.[s.id] };
  let out = `<g data-kind="part" data-id="${s.id}">`
    + `<rect x="${f(s.box.x1)}" y="${f(s.box.y1)}" width="${f(s.box.x2 - s.box.x1)}" height="${f(s.box.y2 - s.box.y1)}" fill="transparent"/>`;   // the gaps between the lines are clickable too
  out += `<g transform="translate(${f(s.x)},${f(s.y)}) rotate(${s.r * 90})">${s.def.body(c)}</g>`;
  for (const l of s.def.labels?.(c) ?? []) {
    const p = rotate({ x: l.x, y: l.y }, s.r);
    out += text(s.x + p.x, s.y + p.y, l.text, l.size, th.ink);
  }
  if (s.designatorAt) out += text(s.designatorAt.x, s.designatorAt.y, s.designator, 1, th.ink, s.designatorAt.anchor);
  if (s.valueAt) out += text(s.valueAt.x, s.valueAt.y, s.value, 0.95, th.dim, s.valueAt.anchor);
  for (const [pin, p] of Object.entries(s.pins)) {
    out += `<circle data-kind="pin" data-part="${s.id}" data-pin="${pin}" cx="${f(p.x)}" cy="${f(p.y)}" r="0.45" fill="transparent"/>`;
  }
  if (selected) {
    out += `<rect x="${f(s.box.x1 - 0.5)}" y="${f(s.box.y1 - 0.5)}" width="${f(s.box.x2 - s.box.x1 + 1)}" height="${f(s.box.y2 - s.box.y1 + 1)}" rx="0.4" fill="none" ${pen(th.accent, 1.4)} stroke-dasharray="0.7 0.5"/>`;
  }
  return out + '</g>';
}

export function layoutMarkup(layout, opts = {}) {
  const th = opts.theme ?? LIGHT;
  const sel = opts.selected;
  let out = '';
  for (const g of layout.grounds) out += groundMarkup(g, th);
  for (const r of layout.rails ?? []) {
    out += `<polyline points="${f(r.x1)},${f(r.y1)} ${f(r.x2)},${f(r.y2)}" ${LINE} ${pen(th.ink)} data-rail="${r.kind}"/>`;
  }
  for (const l of layout.links) {
    const pts = l.points.map(p => `${f(p.x)},${f(p.y)}`).join(' ');
    const selected = sel?.kind === 'wire' && sel.id === l.wireId;
    out += `<g${l.wireId != null ? ` data-kind="wire" data-id="${l.wireId}"` : ''}>`
      + (l.wireId != null ? `<polyline points="${pts}" ${LINE} stroke="transparent" stroke-width="1.1"/>` : '')
      + `<polyline points="${pts}" ${LINE} ${pen(selected ? th.accent : th.ink, selected ? 2.6 : LINE_PX)}/>`
      + (l.wireId == null && !l.rail ? '<title>Joined by the breadboard</title>' : '')
      + '</g>';
  }
  for (const d of layout.dots) {
    // a zero-length line with a round cap draws a dot that keeps its size at any zoom
    out += `<line x1="${f(d.x)}" y1="${f(d.y)}" x2="${f(d.x)}" y2="${f(d.y)}" ${pen(th.ink, 5)} stroke-linecap="round"/>`;
  }
  for (const s of layout.symbols) out += symbolMarkup(s, th, sel?.kind === 'part' && sel.id === s.id, opts.live);
  return out;
}

/** a small standalone picture of a circuit, stored with it in the library and the gallery */
export function thumbSvg(state, { w = 320, h = 200 } = {}) {
  const layout = buildLayout(state);
  const b = layout.bounds;
  if (!b) return '';
  const pad = Math.max(1.5, Math.max(b.w, b.h) * 0.06);
  const vb = `${f(b.x - pad)} ${f(b.y - pad)} ${f(b.w + pad * 2)} ${f(b.h + pad * 2)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" font-family="system-ui, 'Segoe UI', sans-serif">`
    + `<rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${f(b.w + pad * 2)}" height="${f(b.h + pad * 2)}" fill="${LIGHT.paper}"/>`
    + layoutMarkup(layout) + '</svg>';
}
