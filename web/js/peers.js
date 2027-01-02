// The other people in a shared circuit: a named pointer for each of them, and their selection outlined in their colour.
// What arrives here was written by someone else's browser, so every value is checked before it is used.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const REACH = 400;                      // nothing on the bench is further out than this
const ARROW = '<svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true"><path d="M2 1.5 17.5 11l-7 1.6L7 19.5z" fill="currentColor" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/** a usable cursor or null */
export function readCursor(c) {
  if (!c || typeof c !== 'object') return null;
  const flat = c.v === '2d', at = flat ? [c.x, c.y] : [c.x, c.y, c.z];
  return at.every(n => Number.isFinite(n) && Math.abs(n) <= (flat ? 1e5 : REACH)) ? { flat, at } : null;
}

export function createPeers({ scene, parts, wires, host, sheetPoint }) {
  const peers = new Map();
  let since = 0;

  function pointer(p) {
    const root = document.createElement('div'), tag = document.createElement('span');
    root.className = 'peer';
    root.innerHTML = ARROW;
    root.append(tag);
    root.style.setProperty('--peer', p.color);
    return { root, tag };
  }
  function add(o) {
    const p = { color: o.color, pos: new THREE.Vector3(), to: new THREE.Vector3(), sheet: { x: 0, y: 0 }, marks: new Map(), picked: [], cursor: null };
    const a = pointer(p), b = pointer(p);
    p.tags = [a.tag, b.tag];
    p.obj = new CSS2DObject(a.root);              // follows a point on the bench
    p.obj.center.set(0, 0);
    p.obj.visible = false;
    scene.add(p.obj);
    p.el = b.root;                                // follows a point on the 2D sheet
    p.el.classList.add('on-sheet');
    p.el.hidden = true;
    host.append(p.el);
    return p;
  }
  function unmark(p, key) {
    const m = p.marks.get(key);
    scene.remove(m.mark);
    if (m.own) { m.mark.geometry.dispose(); m.mark.children[0].material.dispose(); }   // a wire's shape is shared with the wire itself
    m.mark.material.dispose();
    p.marks.delete(key);
  }
  function drop(uid) {
    const p = peers.get(uid);
    for (const key of [...p.marks.keys()]) unmark(p, key);
    scene.remove(p.obj);
    p.obj.element.remove();
    p.el.remove();
    peers.delete(uid);
  }

  // the outline is a hairline, so the box is tinted as well
  const cube = new THREE.BoxGeometry(1, 1, 1), room = new THREE.Box3();
  function tint(mark, src) {
    const fill = mark.children[0];
    room.setFromObject(src);
    if (room.isEmpty()) return;
    room.getCenter(fill.position);
    room.getSize(fill.scale);
  }
  // outlines follow the parts as they are moved, rebuilt or taken away
  function remark(p) {
    const want = new Map();
    for (const s of p.picked) {
      const src = s.kind === 'part' ? parts.get(s.id)?.model : s.kind === 'wire' ? wires.get(s.id)?.mesh : null;
      if (src) want.set(`${s.kind}:${s.id}`, { src, shape: src.geometry, part: s.kind === 'part' });
    }
    for (const [key, m] of p.marks) if (want.get(key)?.src !== m.src || want.get(key)?.shape !== m.shape) unmark(p, key);
    for (const [key, w] of want) {
      const have = p.marks.get(key);
      if (have) { if (w.part) { have.mark.update(); tint(have.mark, w.src); } continue; }
      const mark = w.part ? new THREE.BoxHelper(w.src, p.color)
        : new THREE.Mesh(w.src.geometry, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      if (w.part) {
        mark.material.depthTest = false;
        mark.add(new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.2, depthWrite: false })));
        tint(mark, w.src);
      }
      else { w.src.updateWorldMatrix(true, false); mark.matrixAutoUpdate = false; mark.matrix.copy(w.src.matrixWorld); }
      mark.renderOrder = 3;
      scene.add(mark);
      p.marks.set(key, { mark, src: w.src, shape: w.shape, own: w.part });
    }
  }

  return {
    set(list) {
      for (const uid of [...peers.keys()]) if (!list.some(o => o.uid === uid && o.color === peers.get(uid).color)) drop(uid);
      for (const o of list) {
        const fresh = !peers.has(o.uid);
        if (fresh) peers.set(o.uid, add(o));
        const p = peers.get(o.uid), was = p.cursor;
        const text = [String(o.name || 'Someone').slice(0, 24), o.doing ? String(o.doing).slice(0, 32) : ''].filter(Boolean).join(' · ');
        for (const t of p.tags) t.textContent = text;
        p.cursor = readCursor(o.cursor);
        if (p.cursor?.flat) {
          p.goal = { x: p.cursor.at[0], y: p.cursor.at[1] };
          if (!was?.flat) p.sheet = { ...p.goal };
        } else if (p.cursor) {
          p.to.fromArray(p.cursor.at);
          if (!was || was.flat) p.pos.copy(p.to);   // someone who has just appeared does not fly in from elsewhere
        }
        p.picked = (Array.isArray(o.picked) ? o.picked : o.selection ? [o.selection] : []).slice(0, 40).filter(s => s && typeof s === 'object');
        remark(p);
      }
    },
    /** glide between the updates, which arrive a few times a second */
    tick(dt, view, hidden) {
      if (!peers.size) return;
      const k = 1 - Math.exp(-dt * 8);
      since += dt;
      const check = since > 0.2;
      if (check) since = 0;
      for (const p of peers.values()) {
        const sheet = view === '2d' || view === 'split', bench = view !== '2d';
        p.obj.visible = !hidden && bench && !!p.cursor && !p.cursor.flat;
        p.obj.position.copy(p.pos.lerp(p.to, k));
        p.el.hidden = hidden || !sheet || !p.cursor?.flat;
        if (!p.el.hidden) {
          p.sheet.x += (p.goal.x - p.sheet.x) * k;
          p.sheet.y += (p.goal.y - p.sheet.y) * k;
          const s = sheetPoint(p.sheet);
          p.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
        }
        if (check) remark(p);
        for (const m of p.marks.values()) m.mark.visible = !hidden;
      }
    },
  };
}
