// The 2D schematic editor. It draws the same parts and wires as the 3D view
// and edits them through the same functions, so a change in either view shows
// up in the other straight away.
import { sceneMarkup, bounds, holeNear, endpointPos, route, partBox } from './render.js';

const NS = 'http://www.w3.org/2000/svg';
const DARK = { ink: '#e6ecf5', dim: '#8fa1b6', fill: '#1b2330', board: '#18212e', strip: '#263850', accent: '#4c9bf0', paper: '#0c1018' };

export function createSchematicView(app, host) {
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('schematic');
  svg.style.display = 'none';
  host.appendChild(svg);

  let scale = 6, tx = 0, ty = 0;
  let byId = new Map();
  let wireFrom = null, preview = null, drag = null, pan = null, others = [];
  let visible = false;

  const theme = () => (document.body.classList.contains('dark') ? DARK : undefined);
  const toWorld = e => {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left - tx) / scale, y: (e.clientY - r.top - ty) / scale };
  };
  const sameEp = (a, b) => a && b && a.kind === b.kind && (a.kind === 'hole' ? a.board === b.board && a.hole === b.hole : a.part === b.part && a.pin === b.pin);
  const wireColor = c => {
    if (!document.body.classList.contains('dark')) return c;
    const n = parseInt(String(c).slice(1, 3), 16) + parseInt(String(c).slice(3, 5), 16) + parseInt(String(c).slice(5, 7), 16);
    return n < 200 ? '#9fb0c4' : c;                       // black wires would vanish on a dark page
  };

  function render() {
    if (!visible) return;
    const state = app.serialize();
    byId = new Map(state.parts.map(p => [p.id, p]));
    const th = theme();
    let extra = '';
    if (wireFrom && preview) {
      const a = endpointPos(byId, wireFrom);
      if (a) extra += `<polyline points="${route(a, preview).map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}" fill="none" stroke="${th?.accent ?? '#1e78d6'}" stroke-width="0.3" stroke-dasharray="0.6 0.5"/>`;
    }
    for (const o of others) {
      if (o.selection?.kind === 'part') {
        const p = byId.get(o.selection.id);
        const b = p && partBox(p.type, p);
        if (b) extra += `<rect x="${(b.x - 0.6).toFixed(2)}" y="${(b.y - 0.6).toFixed(2)}" width="${(b.w + 1.2).toFixed(2)}" height="${(b.h + 1.2).toFixed(2)}" rx="0.4" fill="none" stroke="${o.color}" stroke-width="0.25" stroke-dasharray="0.7 0.5"/>`;
      }
      if (o.cursor) {
        extra += `<circle cx="${o.cursor.x.toFixed(2)}" cy="${o.cursor.z.toFixed(2)}" r="0.45" fill="${o.color}"/>`
          + `<text x="${(o.cursor.x + 0.7).toFixed(2)}" y="${(o.cursor.z - 0.7).toFixed(2)}" font-size="1.1" fill="${o.color}">${String(o.name ?? '').replace(/[&<>]/g, '')}</text>`;
      }
    }
    svg.innerHTML = `<g transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${scale.toFixed(4)})">${sceneMarkup(state, { selected: app.getSelection(), theme: th, live: app.readings(), wireColor })}${extra}</g>`;
  }

  function fit() {
    const b = bounds(app.serialize());
    const r = svg.getBoundingClientRect();
    if (!b || !r.width) return;
    const pad = 40;
    scale = Math.max(1.5, Math.min((r.width - pad * 2) / Math.max(b.w, 4), (r.height - pad * 2) / Math.max(b.h, 4)));
    tx = (r.width - b.w * scale) / 2 - b.x * scale;
    ty = (r.height - b.h * scale) / 2 - b.y * scale;
    render();
  }

  function endpointAt(e) {
    const t = e.target.closest?.('[data-kind]');
    const kind = t?.dataset.kind;
    if (kind === 'pin') return { kind: 'pin', part: +t.dataset.part, pin: t.dataset.pin };
    if (kind === 'hole') return { kind: 'hole', board: +t.dataset.board, hole: t.dataset.hole };
    if (kind === 'part') {
      const p = byId.get(+t.dataset.id);
      if (p?.type === 'breadboard') {                   // clicking a hole of the board starts a wire
        const key = holeNear(p, toWorld(e));
        if (key) return { kind: 'hole', board: p.id, hole: key };
      }
    }
    return null;
  }

  function useEndpoint(ep) {
    if (app.isReadOnly()) { app.toast('You have view-only access to this circuit.', 'warn'); return; }
    const real = app.endpointFor(ep);
    if (!wireFrom) { wireFrom = real; render(); return; }
    const from = wireFrom;
    wireFrom = null;
    if (!sameEp(from, real)) app.addWire(from, real);
    render();
  }

  svg.addEventListener('pointerdown', e => {
    if (!visible) return;
    try { svg.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const t = e.target.closest?.('[data-kind]');
    const kind = t?.dataset.kind;
    if (e.button === 0) {
      const ep = endpointAt(e);
      if (ep) { useEndpoint(ep); return; }
      if (kind === 'part') {
        const id = +t.dataset.id;
        app.select({ kind: 'part', id });
        if (!app.isReadOnly()) {
          const p = byId.get(id);
          drag = { id, from: toWorld(e), x0: p.x, z0: p.z, cx: e.clientX, cy: e.clientY, moved: false };
        }
        return;
      }
      if (kind === 'wire') { app.select({ kind: 'wire', id: +t.dataset.id }); return; }
    }
    if (wireFrom) { wireFrom = null; render(); return; }
    pan = { x: e.clientX, y: e.clientY, tx, ty, moved: false };
  });

  svg.addEventListener('pointermove', e => {
    if (!visible) return;
    const w = toWorld(e);
    app.cursorMoved?.({ x: w.x, z: w.y });
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
      drag.moved = true;
      app.movePart(drag.id, drag.x0 + (w.x - drag.from.x), drag.z0 + (w.y - drag.from.y), false);
      render();
      return;
    }
    if (pan) {
      if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 4) pan.moved = true;
      tx = pan.tx + (e.clientX - pan.x);
      ty = pan.ty + (e.clientY - pan.y);
      render();
      return;
    }
    if (wireFrom) { preview = w; render(); }
  });

  svg.addEventListener('pointerup', e => {
    if (!visible) return;
    if (drag) {
      const d = drag;
      drag = null;
      if (d.moved) app.commitPart(d.id);
      render();
      return;
    }
    if (pan) {
      if (!pan.moved && !e.target.closest?.('[data-kind]')) app.select(null);
      pan = null;
    }
  });

  svg.addEventListener('wheel', e => {
    if (!visible) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const wx = (px - tx) / scale, wy = (py - ty) / scale;
    scale = Math.min(60, Math.max(1, scale * Math.exp(-e.deltaY * 0.0015)));
    tx = px - wx * scale;
    ty = py - wy * scale;
    render();
  }, { passive: false });

  return {
    el: svg,
    render, fit,
    /** the world position in the middle of the view, where a new part is dropped */
    center() {
      const r = svg.getBoundingClientRect();
      return { x: (r.width / 2 - tx) / scale, z: (r.height / 2 - ty) / scale };
    },
    setVisible(on) {
      visible = on;
      svg.style.display = on ? 'block' : 'none';
      if (on) fit(); else { wireFrom = null; drag = null; pan = null; }
    },
    cancel() { wireFrom = null; drag = null; pan = null; render(); },
    setOthers(list) { others = list; render(); },
    get busy() { return !!drag || !!pan; },
  };
}
