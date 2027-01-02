// Checks that the first circuit of the home page (hero in web/landing/js/data.js) is the one in the gallery (timer-555-two-leds).
//   node tools/gallery/hero.mjs
import { GALLERY_EXAMPLES } from '../../web/js/gallery_examples.js';
import { fixBoards, holePos, pinPos } from '../../web/js/schematic/geom.js';
await import('../../web/landing/js/circuit.js');
await import('../../web/landing/js/data.js');

const CF = globalThis.CF, LEGGED = new Set(['led', 'resistor', 'capacitor']);
const state = fixBoards(GALLERY_EXAMPLES.find(e => e.id === 'timer-555-two-leds').state, t => LEGGED.has(t));
const board = state.parts.find(p => p.type === 'halfboard'), n = v => +v.toFixed(2) + 0, spot = (x, z) => `${n(x)},${n(z)}`;
/** a hole of the home page under the name it has in the editor */
const hole = h => { const p = CF.parse(h), rail = { '+t': 'Fp', '-t': 'Fn', '+b': 'Np', '-b': 'Nn' }[p.row]; return (rail ?? p.row) + (p.col + 15); };
const at = h => { const p = holePos(board, hole(h)); return spot(p.x, p.y); };
const pin = (p, name) => { const q = pinPos(p, name); return spot(q.x, q.y); };
const colour = c => Object.entries(CF.WIRE).find(([, hex]) => hex === c)?.[0] ?? c;

const gallery = state.parts.filter(p => p !== board && p.type !== 'battery').map(p => {
  const legs = { led: ['anode', 'cathode'], resistor: ['p1', 'p2'], capacitor: ['pos', 'neg'], switch: ['common', 'right', 'left'], pot: ['end2', 'wiper', 'end1'], timer555: ['1', '2', '3', '4', '5', '6', '7', '8'] }[p.type];
  const { ohms, turn, uf, color } = p.props;
  return [p.type, ...legs.map(l => pin(p, l)), ohms ?? uf ?? color ?? '', turn === undefined ? '' : n(1 - turn), ['resistor', 'capacitor'].includes(p.type) ? spot(p.x, p.z) : ''].join(' ');
});
const hero = CF.byId('hero').parts, middle = p => { const [a, b] = [p.a, p.b].map(h => at(h).split(',').map(Number)); return spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); };
const home = hero.filter(p => !['wire', 'battery'].includes(p.type)).map(p => [p.type === 'timer' ? 'timer555' : p.type, ...CF.holes(p).map(at), p.ohms ?? p.uF ?? p.color ?? '', p.pos === undefined ? '' : n(p.pos),
  ['resistor', 'capacitor'].includes(p.type) ? (p.mid ? spot(...p.mid) : middle(p)) : ''].join(' '));

const bat = state.parts.find(p => p.type === 'battery'), mine = hero.find(p => p.type === 'battery');
gallery.push(`battery ${spot(Math.round(bat.x * 2) / 2, Math.round(bat.z * 2) / 2)}`); home.push(`battery ${spot(...mine.mid)}`);
for (const w of state.wires) gallery.push(w.a.kind === 'pin' ? `lead ${w.a.pin} ${w.b.hole}` : ['wire', w.a.hole, w.b.hole, colour(w.color), ...(w.joints ?? []).map(j => spot(j.x, j.z))].join(' '));
home.push(`lead pos ${hole(mine.a)}`, `lead neg ${hole(mine.b)}`, ...hero.filter(p => p.type === 'wire').map(p => ['wire', hole(p.a), hole(p.b), p.color, ...(p.via ?? []).map(v => spot(...v))].join(' ')));

const only = (a, b) => a.filter(x => !b.includes(x));
const extra = [...only(gallery, home).map(x => 'only in the gallery:   ' + x), ...only(home, gallery).map(x => 'only on the home page: ' + x)];
console.log(extra.length ? extra.join('\n') : `The same circuit: ${gallery.length} parts and wires.`);
process.exitCode = extra.length ? 1 : 0;
