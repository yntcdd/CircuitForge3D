/* Circuit model + simulator. No DOM, no 3D: runs in Node too.
   A circuit is a list of parts whose legs sit in breadboard holes:
     a1..j30        terminal strips (a-e joined per column, f-j joined per column)
     +t1 -t1 +b1 -b1  power rails (top/bottom); every 6th rail position has no hole */
(function (root) {
  const LED = {
    red: { vf: 1.8, hex: '#e8341f' }, yellow: { vf: 2.0, hex: '#f2b705' }, green: { vf: 2.1, hex: '#1fa84f' },
    blue: { vf: 3.0, hex: '#2467e8' }, white: { vf: 3.0, hex: '#dfe8f2' }
  };
  const WIRE = { red: '#c9301f', black: '#26282b', blue: '#2358c5', green: '#218650', orange: '#e8701a', white: '#dcdedc' };
  // legs: which fields hold hole ids
  const TYPES = {
    battery: { name: 'Battery', legs: ['a', 'b'], value: 'volts', def: 9, min: 1.5, max: 12 },
    wire: { name: 'Jumper wire', legs: ['a', 'b'], colors: Object.keys(WIRE) },
    resistor: { name: 'Resistor', legs: ['a', 'b'], value: 'ohms', def: 330, min: 1, max: 1e6 },
    led: { name: 'LED', legs: ['a', 'b'], colors: Object.keys(LED) },
    switch: { name: 'Slide switch', legs: ['a', 'b'], toggles: true },
    button: { name: 'Push button', legs: ['a', 'b'], toggles: true },
    capacitor: { name: 'Capacitor', legs: ['a', 'b'], value: 'uF', def: 100, min: .1, max: 4700 },
    buzzer: { name: 'Buzzer', legs: ['a', 'b'] },
    pot: { name: 'Potentiometer', legs: ['at'], value: 'ohms', def: 10000, min: 100, max: 1e6 },
    timer: { name: '555 timer', legs: ['at'] }
  };

  function parse(h) {
    let m = /^([a-j])(\d{1,2})$/.exec(h);
    if (m && +m[2] >= 1 && +m[2] <= 30) return { row: m[1], col: +m[2] };
    m = /^([+-][tb])(\d{1,2})$/.exec(h);
    if (m && +m[2] >= 1 && +m[2] <= 30 && +m[2] % 6) return { row: m[1], col: +m[2], rail: true };
    return null;
  }
  function net(h) {
    const p = parse(h);
    if (!p) throw new Error('No hole called ' + h);
    return p.rail ? p.row : (p.row <= 'e' ? 'T' : 'B') + p.col;
  }
  // every hole a part occupies
  function holes(p) {
    if (p.type === 'timer') {
      const c = parse(p.at).col;
      return ['e' + c, 'e' + (c + 1), 'e' + (c + 2), 'e' + (c + 3), 'f' + (c + 3), 'f' + (c + 2), 'f' + (c + 1), 'f' + c]; // pins 1..8
    }
    if (p.type === 'pot') { const { row, col } = parse(p.at); return [0, 1, 2].map(i => row + (col + i)); }
    if (p.type === 'switch') {                       // its third leg, on the far side of a, stands in a hole as well when the two are side by side
      const a = parse(p.a), b = parse(p.b), c = a.row === b.row && Math.abs(a.col - b.col) === 1 && a.row + (2 * a.col - b.col);
      if (c && parse(c)) return [p.a, p.b, c];
    }
    return [p.a, p.b];
  }
  // returns a clean copy of untrusted parts, or throws with a readable reason
  function clean(parts) {
    if (!Array.isArray(parts) || parts.length > 120) throw new Error('That is not a circuit this editor can read.');
    const used = new Set();
    return parts.map((p, i) => {
      const T = TYPES[p && p.type]; if (!T || !Object.hasOwn(TYPES, p.type)) throw new Error('Unknown part in this circuit.');
      const o = { id: 'p' + i, type: p.type };
      if (typeof p.id === 'string' && /^\w{1,16}$/.test(p.id)) o.id = p.id;
      T.legs.forEach(l => { o[l] = String(p[l]); if (!parse(o[l])) throw new Error('There is no hole called ' + o[l] + '.'); });
      if (o.type === 'timer' && (parse(o.at).col > 27 || parse(o.at).rail)) throw new Error('The 555 needs four free columns.');
      if (o.type === 'pot' && (parse(o.at).col > 28 || parse(o.at).rail)) throw new Error('The potentiometer needs three free columns.');
      if (T.value) { const v = +p[T.value]; o[T.value] = Number.isFinite(v) && p[T.value] != null ? Math.min(T.max, Math.max(T.min, v)) : T.def; }
      if (T.colors) o.color = T.colors.includes(p.color) ? p.color : T.colors[0];
      if (T.toggles) o.on = !!p.on;
      if (o.type === 'pot') o.pos = Math.min(1, Math.max(0, p.pos == null ? .5 : +p.pos || 0));
      // where the body lies when that is not halfway between its legs: x, z and quarter turns, as in the editor; and the way a wire takes over the board
      const nums = (v, n) => Array.isArray(v) && v.length === n && v.every(k => Number.isFinite(k) && Math.abs(k) < 60);
      if (nums(p.mid, 3) || (o.type === 'battery' && nums(p.mid, 2))) o.mid = [...p.mid];
      if (o.type === 'wire' && Array.isArray(p.via) && p.via.length < 20 && p.via.every(v => nums(v, 2))) o.via = p.via.map(v => [...v]);
      holes(o).forEach(h => { if (used.has(h)) throw new Error('Hole ' + h + ' already has a leg in it.'); used.add(h); });
      return o;
    });
  }

  class Sim {
    constructor(parts) { this.state = {}; this.time = 0; this.load(parts); }
    load(parts) {
      this.parts = parts;
      const names = new Map();
      const bat = parts.find(p => p.type === 'battery');
      if (bat) names.set(net(bat.b), -1);              // ground reference
      let n = 0;
      this.links = parts.map(p => holes(p).map(h => { const k = net(h); if (!names.has(k)) names.set(k, n++); return names.get(k); }));
      this.names = names; this.n = n; this.v = this.v && this.v.length === n ? this.v : new Float64Array(n);
      const keep = {};
      parts.forEach(p => keep[p.id] = this.state[p.id] || { on: false, vc: 0, high: true, i: 0 });
      this.state = keep;
    }
    volt(k) { return k < 0 ? 0 : this.v[k] || 0; }
    voltageAt(hole) { const k = this.names.get(net(hole)); return k == null ? null : this.volt(k); }
    solve(dt) {
      const n = this.n, A = [], z = new Float64Array(n);
      for (let r = 0; r < n; r++) { A.push(new Float64Array(n)); A[r][r] = 1e-9; }
      // conductance g between a and b, plus a source pushing j amps from b to a
      const g = (a, b, c, j = 0) => {
        if (a >= 0) { A[a][a] += c; z[a] += j; } if (b >= 0) { A[b][b] += c; z[b] -= j; }
        if (a >= 0 && b >= 0) { A[a][b] -= c; A[b][a] -= c; }
      };
      this.parts.forEach((p, i) => {
        const L = this.links[i], s = this.state[p.id];
        switch (p.type) {
          case 'battery': if (!p.off) g(L[0], L[1], 1, p.volts); break;             // 1 ohm internal
          case 'wire': g(L[0], L[1], 100); break;
          case 'resistor': g(L[0], L[1], 1 / p.ohms); break;
          case 'switch': case 'button': if (p.on) g(L[0], L[1], 20); break;
          case 'buzzer': g(L[0], L[1], 1 / 400); break;
          case 'led': if (s.on) g(L[0], L[1], .1, LED[p.color].vf * .1); break;
          case 'capacitor': { const c = p.uF * 1e-6 / dt; g(L[0], L[1], c, c * s.vc); break; }
          case 'pot': g(L[0], L[1], 1 / Math.max(1, p.ohms * p.pos)); g(L[1], L[2], 1 / Math.max(1, p.ohms * (1 - p.pos))); break;
          case 'timer': {
            const [gnd, , out, rst, ctl, , dis, vcc] = L;
            g(rst, gnd, 1 / 90000);                                                 // a real NE555 takes about 0.1 mA into RESET
            g(vcc, ctl, 1 / 5000); g(ctl, gnd, 1 / 10000);
            if (s.live) { g(out, s.high ? vcc : gnd, .1); if (!s.high) g(dis, gnd, .1); }
          }
        }
      });
      for (let c = 0; c < n; c++) {
        let m = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
        if (m !== c) { [A[c], A[m]] = [A[m], A[c]];[z[c], z[m]] = [z[m], z[c]]; }
        for (let r = c + 1; r < n; r++) {
          const f = A[r][c] / A[c][c]; if (!f) continue;
          for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; z[r] -= f * z[c];
        }
      }
      for (let r = n - 1; r >= 0; r--) { let t = z[r]; for (let k = r + 1; k < n; k++) t -= A[r][k] * this.v[k]; this.v[r] = t / A[r][r]; }
    }
    step(dt = .004) {
      if (!this.parts.some(p => p.type === 'battery')) { this.v.fill(0); this.parts.forEach(p => { const s = this.state[p.id]; s.i = 0; s.on = false; }); return; }
      for (let pass = 0; pass < 24; pass++) {
        this.solve(dt);
        let changed = false;
        this.parts.forEach((p, i) => {
          const L = this.links[i], s = this.state[p.id];
          if (p.type === 'led') {
            const d = this.volt(L[0]) - this.volt(L[1]), on = d > LED[p.color].vf + (s.on ? 0 : 1e-6);
            if (on !== s.on) { s.on = on; changed = true; }
          }
          if (p.type === 'timer') { const live = this.volt(L[7]) - this.volt(L[0]) > 3; if (live !== !!s.live) { s.live = live; changed = true; } }
        });
        if (!changed) break;
      }
      this.parts.forEach((p, i) => {
        const L = this.links[i], s = this.state[p.id], d = this.volt(L[0]) - this.volt(L[1]);
        switch (p.type) {
          case 'battery': s.i = p.off ? 0 : p.volts - d; break;                      // delivered current
          case 'wire': s.i = d * 100; break;
          case 'resistor': s.i = d / p.ohms; break;
          case 'switch': case 'button': s.i = p.on ? d * 20 : 0; break;
          case 'buzzer': s.i = d / 400; break;
          case 'led': s.i = s.on ? (d - LED[p.color].vf) * .1 : 0; break;
          case 'capacitor': s.i = p.uF * 1e-6 / dt * (d - s.vc); s.vc = d; break;
          case 'pot': s.i = d / Math.max(1, p.ohms * p.pos); break;
          case 'timer': {
            const g0 = this.volt(L[0]), vcc = this.volt(L[7]) - g0, top = this.volt(L[4]) - g0;
            if (vcc > 3) {
              if (this.volt(L[3]) - g0 < .7) s.high = false;
              else if (this.volt(L[1]) - g0 < top / 2) s.high = true;
              else if (this.volt(L[5]) - g0 > top) s.high = false;
            }
          }
        }
      });
      this.time += dt;
    }
    run(seconds, dt = .004) { for (let t = 0; t < seconds; t += dt) this.step(dt); return this; }
    supply() { const b = this.parts.find(p => p.type === 'battery'); return b ? this.state[b.id].i : 0; }
    warnings() {
      const out = [];
      if (!this.parts.some(p => p.type === 'battery')) return out;
      if (this.supply() > .5) out.push('Short circuit: current has a path from + to − with almost nothing in the way.');
      this.parts.forEach(p => { if (p.type === 'led' && this.state[p.id].i > .03) out.push(`The ${p.color} LED is carrying ${Math.round(this.state[p.id].i * 1000)} mA. Above about 30 mA a real one burns out. Use a larger resistor.`); });
      return out;
    }
  }

  const fmtOhms = o => o >= 1e6 ? +(o / 1e6).toPrecision(3) + ' MΩ' : o >= 1000 ? +(o / 1000).toPrecision(3) + ' kΩ' : +(+o).toPrecision(3) + ' Ω';
  const fmtAmps = a => { a = Math.abs(a); return a < 1e-6 ? '0 mA' : a < .001 ? (a * 1e6).toFixed(0) + ' µA' : a < 1 ? (a * 1000).toFixed(1) + ' mA' : a.toFixed(2) + ' A'; };
  const BAND = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
  const BANDHEX = ['#1b1b1b', '#6d3b1e', '#c9301f', '#e8701a', '#f0c400', '#218650', '#2358c5', '#7a3fa0', '#8b8f92', '#f6f6f4'];
  function bands(ohms) { // two digits + multiplier (0-9), gold tolerance
    let e = Math.floor(Math.log10(ohms)) - 1, d = Math.round(ohms / 10 ** e);
    if (d >= 100) { d = 10; e++; }
    return [Math.floor(d / 10), d % 10, Math.max(0, e)];
  }
  const encode = c => btoa(unescape(encodeURIComponent(JSON.stringify(c)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

  Object.assign(root.CF = root.CF || {}, { LED, WIRE, TYPES, parse, net, holes, clean, Sim, fmtOhms, fmtAmps, BAND, BANDHEX, bands, encode, decode });
})(typeof window === 'undefined' ? globalThis : window);
