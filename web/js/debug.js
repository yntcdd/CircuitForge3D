// Debug: looks at how everything is joined and lists loose wires and parts that cannot work, each with the reason and what to do.
// A part is judged by its connections, not by its current, so an open switch never makes a good circuit look broken.

import { MORE } from './more-parts.js';

// legs a part cannot do without; every inner list needs at least one of its legs joined
const NEEDS = {
  pot: [['wiper'], ['end1', 'end2']], switch: [['common'], ['left', 'right']], toggle: [['common'], ['left', 'right']], rotary: [['common'], ['1', '2', '3', '4']],
  pushbutton: [['1a', '1b'], ['2a', '2b']], npn: [['e'], ['b'], ['c']], pnp: [['e'], ['b'], ['c']], mosfet: [['g'], ['d'], ['s']],
  servo: [['vcc'], ['gnd'], ['sig']], relay: [['vcc'], ['gnd'], ['in']], regulator: [['in'], ['gnd'], ['out']], lm317: [['in'], ['adj'], ['out']],
  timer555: [['8'], ['1']], lm358: [['8'], ['4']], dff7474: [['14'], ['7']], adder7483: [['16'], ['8']], l293d: [['16'], ['8'], ['4', '5', '12', '13']],
  l298n: [['vcc'], ['gnd']], atmega328p: [['7'], ['8', '22']], neopixel: [['vcc'], ['gnd'], ['din']],
  sevenseg: [['com', 'com2'], ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp']], rgbled: [['k'], ['r', 'g', 'b']], stepper: [['common'], ['a', 'b', 'c', 'd']],
  keypad44: [['r1', 'r2', 'r3', 'r4'], ['c1', 'c2', 'c3', 'c4']], bbps: [['gnd'], ['5v', '3v3']],
};
// legs that take the supply, for parts that say whether they have power
const POWER = { servo: ['vcc', 'gnd'], timer555: ['8', '1'], lm358: ['8', '4'], dff7474: ['14', '7'], adder7483: ['16', '8'], l293d: ['16', '4'], l298n: ['vcc', 'gnd'], atmega328p: ['7', '8'], neopixel: ['vcc', 'gnd'] };
const SHOWS = new Set(['led', 'irled', 'rgbled', 'sevenseg', 'motor', 'vibmotor', 'buzzer', 'abuzzer', 'solenoid', 'stepper', 'bldc']);      // parts you can see or hear working
for (const [type, m] of Object.entries(MORE)) { if (m.needs) NEEDS[type] = m.needs; if (m.power) POWER[type] = m.power; if (m.shows) SHOWS.add(type); }

export function findProblems(d) {
  const live = d.live(), real = live.filter(p => !d.isBreadboard(p) && p.type !== 'jumpers'), wires = [...d.wires.values()];
  const strips = d.connectivity(live), pinKey = (p, pin) => strips.find(`P${p.id}:${pin}`);
  for (const p of live) {                       // legs joined inside the part itself
    if (p.type === 'sevenseg') strips.union(`P${p.id}:com`, `P${p.id}:com2`);
    if (p.type === 'jumpers') for (let k = 1; k <= 4; k++) strips.union(`P${p.id}:l${k}`, `P${p.id}:r${k}`);
  }
  const ends = wires.map(w => [strips.find(strips.epKey(w.a)), strips.find(strips.epKey(w.b))]);
  /** what is joined to what, given pairs of points that touch */
  const join = pairs => {
    const up = new Map(), find = k => { let r = k; while (up.has(r)) r = up.get(r); if (r !== k) up.set(k, r); return r; };
    for (const [a, b] of pairs) { const x = find(a), y = find(b); if (x !== y) up.set(x, y); }
    return find;
  };
  const used = new Set(real.flatMap(p => Object.keys(p.pins).map(pin => pinKey(p, pin))));
  const out = [], add = (level, item, text, tip = '', pins = [], loose = false) => out.push({ level, ...item, text, tip, pins, loose });      // loose: the Fix button removes it

  // ---- wires
  const rail = ep => ep.kind === 'hole' && /^[NF][pn]\d/.test(ep.hole);
  const kept = [];
  wires.forEach((w, i) => {
    const [a, b] = ends[i], item = { kind: 'wire', id: w.id };
    if (a === b) { add('extra', item, 'Both ends are already joined by the breadboard, so this wire does nothing.', 'Remove it, or move one end to another strip.'); return; }
    const find = join(ends.filter((_, k) => k !== i)), reach = new Set([...used].map(find));
    const la = reach.has(find(a)), lb = reach.has(find(b));
    if (!la && !lb) add('bad', item, 'Loose wire: neither end reaches a part.', 'Move its ends to the parts it should join, or remove it.', [], true);
    else if ((!la || !lb) && rail(w.a) && rail(w.b)) add('extra', item, 'It links two power rails, but nothing uses the second one yet.');
    else if (!la || !lb) add('bad', item, 'Loose wire: one end leads nowhere.', 'Move that end to the strip of the part it should join.', [], true);
    else if (join(kept)(a) === join(kept)(b)) add('extra', item, 'Other wires already make this connection, so this one is not needed.');
    kept.push([a, b]);
  });

  // ---- parts
  const net = join(ends), at = (p, pin) => net(pinKey(p, pin)), members = new Map();
  for (const p of real) for (const pin of Object.keys(p.pins)) { const n = at(p, pin); if (!members.has(n)) members.set(n, new Set()); members.get(n).add(p.id); }
  const sources = real.filter(d.isSource), coded = real.some(p => d.isBoard(p) && p.props.sketch);
  for (const p of real) {
    const item = { kind: 'part', id: p.id }, r = p.reading ?? {}, pins = Object.keys(p.pins), source = d.isSource(p);
    const joined = pin => members.get(at(p, pin)).size > 1;
    if (!pins.some(joined)) { add('bad', item, 'Not connected to any other part.', 'Wire its legs into the circuit, or remove it.', [], true); continue; }
    if (p.burnt) { add('bad', item, ...(p.why === 'back' ? ['Burned out: + and − were the wrong way round.', 'Swap them, then replace it.'] : p.why === 'volts' ? ['Burned out by too much voltage.', 'Lower the voltage, then replace it.'] : ['Burned out by too much current.', 'Replace it, and put a resistor in its path.'])); continue; }
    if (p.blown) { add('bad', item, 'The fuse has blown.', 'Find what drew too much current, then replace the fuse.'); continue; }
    if (r.shorted || (source && pins.length === 2 && at(p, pins[0]) === at(p, pins[1]))) { add('bad', item, 'Short circuit: + and − are joined with nothing in between.', 'Remove the wire that joins them directly.'); continue; }

    if (p.props.off && source) { add('off', item, 'Switched off.', 'Press its green button to turn it on.'); continue; }

    const power = d.chipPower(p) ?? POWER[p.type] ?? (d.powered(p.type) || d.display(p.type) ? ['vcc', 'gnd'] : null);
    const levers = d.dipLevers[p.type];
    let need = NEEDS[p.type] ?? (d.isBoard(p) ? (pins.filter(joined).length < 2 ? [['gnd']] : []) : pins.length === 2 ? pins.map(x => [x]) : power ? power.map(x => [x]) : []);
    if (d.display(p.type) && p.pins.sda) need = [['vcc'], ['gnd'], ['sda'], ['scl']];
    const open = need.map(g => g.filter(x => p.pins[x])).filter(g => g.length && !g.some(joined));
    if (open.length) { add('bad', item, open.length > 1 ? 'These legs are not connected:' : 'This leg is not connected:', 'Join it to the rest of the circuit.', open.map(g => d.pinName(p, g[0])), pins.length === 2 && !source); continue; }
    if (levers && !Array.from({ length: levers }, (_, k) => joined(String(k + 1)) && joined(String(2 * levers - k))).some(Boolean)) { add('bad', item, 'No switch in this box is connected on both sides.', 'Wire the two legs of the same lever.'); continue; }

    const groups = need.length > 1 && !power ? need : null;
    if (groups && new Set(groups.flat().filter(x => p.pins[x] && joined(x)).map(x => at(p, x))).size === 1) { add('bad', item, 'All its legs are joined together, so the current goes around it.', 'Put its legs in different strips, or remove the wire across it.'); continue; }
    if (r.reversed) { add('bad', item, 'In backwards.', p.type === 'fan' || p.type === 'pump' ? 'Swap its wires: red goes to + and black to −.' : 'Turn it around: the longer leg goes towards +.'); continue; }

    // does anything lead from one of its legs, through the rest of the circuit, back to another?
    const rest = join([...ends, ...real.filter(q => q !== p).flatMap(q => { const [first, ...more] = Object.keys(q.pins).map(x => pinKey(q, x)); return more.map(x => [first, x]); })]);
    const reach = new Map(); for (const x of pins) if (joined(x)) { const k = rest(pinKey(p, x)); if (!reach.has(k)) reach.set(k, new Set()); reach.get(k).add(at(p, x)); }
    const fed = new Set(sources.filter(s => s !== p).flatMap(s => Object.keys(s.pins).map(x => rest(pinKey(s, x)))));
    const loop = [...reach].some(([k, nets]) => nets.size > 1 && (source || fed.has(k)));
    if (!loop) {
      if (!sources.length) add('bad', item, 'No power: there is no battery or supply in the circuit.', 'Add a battery or a power supply.');
      else add('bad', item, source ? 'Nothing leads from its + back to its −.' : 'Not part of a complete loop from + back to −.', 'Follow the wires from + to − and close the gap.');
      continue;
    }
    if (d.power() && power && r.powered === false) { add('bad', item, 'No power, or too little of it.', 'Check these legs. One goes to + and the other to −:', power.map(x => d.pinName(p, x))); continue; }
    if (r.hot === true) { add('bad', item, 'Overheating: too much power for this resistor.', 'Use a bigger resistance.'); continue; }
    const quiet = r.on === false || (r.on === undefined && Math.abs(r.current ?? 0) < 1e-5);
    if (d.power() && SHOWS.has(p.type) && quiet && !coded && !d.blinking()) add('off', item, 'Connected, but off right now.', 'Check for an open switch, too low a voltage, or a transistor or chip that is off.');
  }
  return out;
}

export function createDebug(d) {
  const $ = id => document.getElementById(id), panel = $('debug-panel'), btn = $('btn-debug'), list = $('debug-list'), sum = $('debug-sum'), fix = $('debug-fix');
  if (!panel || !btn) return { refresh() {}, close() {}, open() {}, problems: () => [] };
  const TITLES = { bad: 'Needs fixing', off: 'Off right now', extra: 'Not needed' };
  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  let drawn = null;

  function refresh() {
    if (panel.hidden) return;
    const found = findProblems(d), mark = JSON.stringify([found, found.map(f => f.kind === 'part' ? d.holeOf(d.parts.get(f.id)) + d.partName(d.parts.get(f.id)) + d.partNote(d.parts.get(f.id)) : d.wires.get(f.id).color), d.live().length > 0, d.power()]);
    if (mark === drawn) return;
    drawn = mark;
    const bad = found.filter(f => f.level === 'bad'), any = d.live().some(p => !d.isBreadboard(p)) || d.wires.size > 0;
    sum.textContent = !any ? 'There is nothing to check yet. Add some parts first.' : bad.length ? 'Click a line to see it on the table. The list updates as you fix things.' : d.power() ? 'No loose wires, and every part is connected.' : 'No loose wires, and every part is connected. Press Simulate to check it with the power on.';
    sum.className = any && !bad.length ? 'good' : '';
    const loose = found.filter(f => f.loose).length;
    fix.hidden = !loose; fix.querySelector('.n').textContent = loose;
    const held = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    list.replaceChildren();
    for (const level of ['bad', 'off', 'extra']) {
      const some = found.filter(f => f.level === level);
      if (!some.length) continue;
      const h = node('h3'); h.append(node('span', '', TITLES[level]), node('b', 'n', String(some.length)));
      const ul = node('ul');
      for (const f of some) {
        const go = node('button', level); go.type = 'button'; go.dataset.key = f.kind + f.id;
        const top = node('div', 'who'), part = f.kind === 'part' ? d.parts.get(f.id) : null, wire = part ? null : d.wires.get(f.id);
        if (wire) { const dot = node('i'); dot.style.background = wire.color; top.append(dot, node('div', '', d.wireName(wire) ? `${d.wireName(wire)} wire` : 'Wire')); }
        else { top.append(node('div', '', d.partName(part))); const extra = d.partNote(part); if (extra) top.append(node('div', 'extra', extra)); const hole = d.holeOf(part); if (hole) top.append(node('div', 'extra', hole)); }
        go.append(top, node('div', 'why', f.text));
        const legs = () => { const l = node('div', 'legs'); f.pins.forEach(x => l.append(node('div', '', x))); return l; };
        if (f.pins.length && !f.tip.endsWith(':')) go.append(legs());
        if (f.tip) go.append(node('div', 'fix', f.tip));
        if (f.pins.length && f.tip.endsWith(':')) go.append(legs());
        go.onclick = () => { if (!(f.kind === 'part' ? d.parts : d.wires).has(f.id)) return; d.select({ kind: f.kind, id: f.id }); d.look(f); list.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current')); go.setAttribute('aria-current', 'true'); };
        const li = node('li'); li.append(go); ul.append(li);
      }
      list.append(h, ul);
    }
    if (held) list.querySelector(`[data-key="${held}"]`)?.focus();
  }
  const set = on => { if (panel.hidden === !on) return; if (on) d.onOpen?.(); panel.hidden = !on; drawn = null; document.body.classList.toggle('debug-open', on); btn.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); };
  const open = () => { set(true); refresh(); $('debug-title').focus({ preventScroll: true }); }, close = () => set(false);
  fix.onclick = () => {
    const loose = findProblems(d).filter(f => f.loose);
    if (!loose.length || !d.remove(loose)) return;
    // a wire that went to one of those parts now leads nowhere
    for (let more; (more = findProblems(d).filter(f => f.loose && f.kind === 'wire')).length;) d.remove(more, true);
    d.removed();
    $('debug-title').focus({ preventScroll: true });
  };
  btn.onclick = () => (panel.hidden ? open() : close());
  $('debug-close').onclick = () => { close(); btn.focus(); };
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } });
  for (const id of ['btn-code', 'btn-group']) $(id)?.addEventListener('click', e => { if (e.isTrusted) close(); }, true);
  return { refresh, open, close, problems: () => findProblems(d) };
}
