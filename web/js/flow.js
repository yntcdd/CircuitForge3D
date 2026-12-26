// The beads that show current (white on the editor's wooden table, yellow on the home page), shared by the editor and the home page.
//
// Every wire holds a whole number of evenly spaced beads and moves them one bead-spacing per
// "beat". Wires carrying the same current share the same beat, so at the moment a bead sinks
// into the end of one wire the next bead rises out of the start of the following one: the
// current reads as one stream round the circuit. Beads grow and shrink at the ends of a wire
// and fade when the current starts or stops, so none of them pops into or out of sight.

export const FLOW_GAP = 4;            // world units between beads; also turns a speed into a beat

export const newFlow = () => ({ phase: 0, rate: 0, level: 0, idle: 0 });
export const beadCount = length => Math.max(1, Math.round(length / FLOW_GAP));

const wrap = x => x - Math.floor(x);

/**
 * Move every wire's beads on by dt seconds.
 * items: [{ flow, amps, speed, hold, gap }], where amps is signed along the wire and speed is 0 when nothing flows.
 * hold: seconds the beads wait where they stopped before they fade, so a blinking circuit does not lose them on every blink.
 * gap: the real distance between this wire's beads. With it the beads cover ground at exactly `speed`, long wire or
 *   short, instead of keeping the shared beat.
 * settle: skip the fades, for still pictures and for people who asked for less motion.
 */
export function stepFlows(items, dt, settle = false) {
  const leaders = [];                 // one wire for each different size of current; the rest keep time with it
  for (const { flow: f, amps, speed, hold = 0, gap = 0 } of items) {
    const live = speed > 0;
    const target = Math.sign(amps) * speed / (gap || FLOW_GAP);
    f.idle = live ? 0 : (f.idle || 0) + dt;
    const waiting = !live && f.idle < hold && !settle;
    if (live) {
      const starting = f.level === 0;
      f.rate = starting || settle ? target : f.rate + (target - f.rate) * Math.min(1, dt * 8);
      const size = Math.abs(amps), dir = Math.sign(amps);
      const lead = leaders.find(l => Math.abs(l.size - size) <= 0.01 * l.size);
      f.phase = wrap(f.phase + f.rate * dt);
      if (gap) { /* keeps its own time */ }
      else if (!lead) leaders.push({ size, dir, flow: f });
      else {
        // a wire drawn the other way round counts its beat backwards
        const want = lead.dir === dir ? lead.flow.phase : 1 - lead.flow.phase;
        const off = wrap(want - f.phase + 0.5) - 0.5;
        const most = Math.abs(f.rate) * 0.4 * dt;      // catch up gently, never fast enough to run backwards
        f.phase = wrap(f.phase + (starting || settle ? off : Math.max(-most, Math.min(most, off))));
      }
    } else {
      if (hold) f.rate -= f.rate * Math.min(1, dt * 8);  // coast to a stop
      f.phase = wrap(f.phase + f.rate * dt);            // otherwise still drifting on while it fades out
    }
    if (waiting) continue;
    f.level = settle ? +live : Math.max(0, Math.min(1, f.level + (live ? dt : -dt) * 6));
  }
}

/** bead size from 0 to 1 at fraction s of a path: full along the way, nothing at the very ends (`ends` units are spent growing) */
export function beadSize(flow, s, length, count, ends = 0.8) {
  const edge = Math.min(ends, length / count * 0.3);
  const t = Math.min(1, Math.min(s, 1 - s) * length / edge);
  return flow.level * t * t * (3 - 2 * t);
}
