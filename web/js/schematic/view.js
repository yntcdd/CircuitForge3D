// The 2D schematic editor: a real circuit diagram drawn from the same parts
// and connections as the 3D view. Symbols can be moved around on the sheet,
// and clicking two pins joins them with a wire in the circuit itself.
import { buildLayout, layoutMarkup } from './layout.js';
import { LIGHT, DARK } from './symbols.js';

const NS = 'http://www.w3.org/2000/svg';

export function createSchematicView(app, host) {
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('schematic');
  svg.style.display = 'none';
  host.appendChild(svg);

  let scale = 8, tx = 0, ty = 0;
  let layout = null;
  let wireFrom = null, preview = null, drag = null, pan = null, held = null, others = [];
  let visible = false, userMoved = false, lastCount = null, justFit = false;

  const theme = () => (document.body.classList.contains('dark') ? DARK : LIGHT);
  const toWorld = e => {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left - tx) / scale, y: (e.clientY - r.top - ty) / scale };
  };
  const sameEp = (a, b) => !!a && !!b && a.part === b.part && a.pin === b.pin;
  // routing is the expensive part, so panning, zooming and selecting reuse the last layout
  let cacheKey = '', cacheLayout = null;
  const fresh = () => {
    const state = app.serialize();
    const mounts = app.mounts?.();
    const key = JSON.stringify(state) + '|' + JSON.stringify(mounts ?? null);
    if (key !== cacheKey || !cacheLayout) {
      cacheLayout = buildLayout(state, { mounts });
      cacheKey = key;
    }
    return cacheLayout;
  };
  const pinAt = ep => layout?.symbols.find(s => s.id === ep.part)?.pins[ep.pin] ?? null;
  /** the part of the canvas the top bar, the palette and the hint bar do not cover */
  const sheet = () => {
    const r = svg.getBoundingClientRect();
    const cover = id => {
      const el = document.getElementById(id);
      if (!el || getComputedStyle(el).display === 'none') return null;
      const b = el.getBoundingClientRect();
      return b.width > 0 && b.height > 0 ? b : null;
    };
    const pal = cover('palette'), hints = cover('hints'), bar = cover('topbar');
    const left = pal && !document.body.classList.contains('palette-closed') && window.innerWidth > 760 ? Math.max(0, pal.right - r.left) : 0;
    const top = bar ? Math.max(0, bar.bottom - r.top) : 0;
    const bottom = hints ? Math.max(0, r.bottom - hints.top) : 0;
    return { x: left, y: top, w: Math.max(80, r.width - left), h: Math.max(80, r.height - top - bottom) };
  };
  const onSheet = b => {
    if (!b) return true;
    const s = sheet();
    const x1 = b.x * scale + tx, y1 = b.y * scale + ty;
    return x1 >= s.x && y1 >= s.y && (b.x + b.w) * scale + tx <= s.x + s.w && (b.y + b.h) * scale + ty <= s.y + s.h;
  };

  function render() {
    if (!visible) return;
    layout = fresh();
    // a circuit that was rebuilt or loaded while this view was open should not end up off the sheet
    const count = layout.symbols.length;
    const wasFit = justFit;
    justFit = false;
    const refit = !wasFit && !drag && !pan && !onSheet(layout.bounds) && (!userMoved || count !== lastCount);
    lastCount = count;
    if (refit) { fit(); return; }
    const th = theme();
    let extra = '';
    if (wireFrom && preview) {
      const a = pinAt(wireFrom);
      if (a) {
        const corner = { x: preview.x, y: a.y };
        extra += `<polyline points="${a.x.toFixed(2)},${a.y.toFixed(2)} ${corner.x.toFixed(2)},${corner.y.toFixed(2)} ${preview.x.toFixed(2)},${preview.y.toFixed(2)}" fill="none" stroke="${th.accent}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-dasharray="0.6 0.5"/>`;
      }
    }
    for (const o of others) {
      for (const pick of Array.isArray(o.picked) ? o.picked : [o.selection]) {
        const s = pick?.kind === 'part' && layout.symbols.find(x => x.id === pick.id);
        if (!s) continue;
        extra += `<rect x="${(s.box.x1 - 0.6).toFixed(2)}" y="${(s.box.y1 - 0.6).toFixed(2)}" width="${(s.box.x2 - s.box.x1 + 1.2).toFixed(2)}" height="${(s.box.y2 - s.box.y1 + 1.2).toFixed(2)}" rx="0.4" fill="none" stroke="${o.color}" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-dasharray="0.7 0.5"/>`;
      }
    }
    svg.innerHTML = `<g transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${scale.toFixed(4)})">${layoutMarkup(layout, { selected: app.getSelection(), theme: th, live: app.readings() })}${extra}</g>`;
  }

  function fit() {
    const r = svg.getBoundingClientRect();
    const b = fresh().bounds;
    if (!b || !r.width) return;
    const s = sheet();
    const pad = 40;
    scale = Math.max(1.5, Math.min(20, (s.w - pad * 2) / Math.max(b.w, 4), (s.h - pad * 2) / Math.max(b.h, 4)));
    tx = s.x + (s.w - b.w * scale) / 2 - b.x * scale;
    ty = s.y + (s.h - b.h * scale) / 2 - b.y * scale;
    userMoved = false;
    justFit = true;
    render();
  }

  function useEndpoint(ep) {
    if (app.isReadOnly()) { app.toast('You have view-only access to this circuit.', 'warn'); return; }
    if (!wireFrom) { wireFrom = ep; render(); return; }
    const from = wireFrom;
    wireFrom = null;
    if (sameEp(from, ep)) { render(); return; }
    if (layout?.joined(from, ep)) { app.toast('Those two points are already connected.'); render(); return; }
    app.addWire(app.endpointFor(from), app.endpointFor(ep));
    render();
  }

  svg.addEventListener('pointerdown', e => {
    if (!visible) return;
    try { svg.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    const t = e.target.closest?.('[data-kind]');
    const kind = t?.dataset.kind;
    // while simulating nothing is edited: a click works the switches, and anything else moves the sheet
    if (app.isSimulating() && e.button === 0 && (kind === 'pin' || kind === 'part')) {
      held = { id: +(kind === 'pin' ? t.dataset.part : t.dataset.id), pin: kind === 'pin' ? t.dataset.pin : null };
      app.operate(held.id, held.pin);
      return;
    }
    if (e.button === 0 && !app.isSimulating()) {
      if (kind === 'pin') { useEndpoint({ kind: 'pin', part: +t.dataset.part, pin: t.dataset.pin }); return; }
      if (kind === 'part') {
        const id = +t.dataset.id;
        app.select({ kind: 'part', id });
        const s = layout?.symbols.find(x => x.id === id);
        if (s && !app.isReadOnly()) {
          drag = { id, r: s.r, from: toWorld(e), x0: s.x, y0: s.y, cx: e.clientX, cy: e.clientY, moved: false };
        }
        return;
      }
      if (kind === 'wire') { app.select({ kind: 'wire', id: +t.dataset.id }); return; }
    }
    if (wireFrom) { wireFrom = null; render(); return; }
    pan = { x: e.clientX, y: e.clientY, tx, ty, moved: false };
  });

  svg.addEventListener('pointerleave', () => app.cursorMoved(null));
  svg.addEventListener('pointermove', e => {
    if (!visible) return;
    const w = toWorld(e);
    if (others.length) app.cursorMoved({ v: '2d', x: Math.round(w.x * 100) / 100, y: Math.round(w.y * 100) / 100 });
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
      if (!drag.moved) { drag.moved = true; app.beginSchematicDrag(drag.id); }
      app.setSchematic(drag.id, { x: Math.round(drag.x0 + (w.x - drag.from.x)), y: Math.round(drag.y0 + (w.y - drag.from.y)), r: drag.r });
      render();
      return;
    }
    if (pan) {
      if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 4) { pan.moved = true; userMoved = true; }
      tx = pan.tx + (e.clientX - pan.x);
      ty = pan.ty + (e.clientY - pan.y);
      render();
      return;
    }
    if (wireFrom) { preview = w; render(); }
  });

  const letGo = () => { const h = held; held = null; if (h) app.operate(h.id, h.pin, false); };
  svg.addEventListener('pointercancel', () => { letGo(); drag = null; pan = null; render(); });
  svg.addEventListener('pointerup', e => {
    if (!visible) return;
    if (held) { letGo(); return; }
    if (drag) {
      const d = drag;
      drag = null;
      if (d.moved) { app.commitSchematic(); userMoved = true; }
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
    userMoved = true;
    render();
  }, { passive: false });

  return {
    el: svg,
    render, fit,
    /** slide the sheet by this many pixels */
    slide(dx, dy) { tx += dx; ty += dy; userMoved = true; render(); },
    /** the place on the sheet where a new part is dropped */
    center() {
      const s = sheet();
      return { x: Math.round((s.x + s.w / 2 - tx) / scale), y: Math.round((s.y + s.h / 2 - ty) / scale) };
    },
    setVisible(on) {
      visible = on;
      svg.style.display = on ? 'block' : 'none';
      if (on) { lastCount = null; fit(); } else { letGo(); wireFrom = null; drag = null; pan = null; }
    },
    cancel() { wireFrom = null; drag = null; pan = null; render(); },
    setOthers(list) {
      const picks = l => JSON.stringify(l.map(o => [o.color, o.selection, o.picked]));
      const same = picks(list) === picks(others);
      others = list;
      if (!same) render();                      // a pointer that only moved leaves the drawing as it is
    },
    /** a point of the drawing as pixels inside the view */
    toScreen: p => ({ x: p.x * scale + tx, y: p.y * scale + ty }),
    /** turn the selected symbol a quarter turn */
    rotateSelected() {
      const sel = app.getSelection();
      const s = sel?.kind === 'part' ? layout?.symbols.find(x => x.id === sel.id) : null;
      if (!s || app.isReadOnly()) return;
      app.beginSchematicDrag(s.id);
      app.setSchematic(s.id, { x: s.x, y: s.y, r: (s.r + 1) % 4 });
      app.commitSchematic();
      userMoved = true;
    },
    get busy() { return !!drag || !!pan; },
  };
}
