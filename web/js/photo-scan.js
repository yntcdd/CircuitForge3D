// Turns a phone photo of a circuit diagram into the clean, straight-on picture the diagram reader needs:
// find the page, square it up, and take out shadows and paper tint. Runs entirely in the browser.

const MAX_SIDE = 1568;

/** draw an image onto a canvas no longer than `side`, on white (transparent PNGs would turn black as JPEG) */
export function toCanvas(img, side = MAX_SIDE) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const k = Math.min(1, side / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function grayOf(canvas) {
  const { data } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
  const out = new Uint8ClampedArray(canvas.width * canvas.height);
  for (let i = 0; i < out.length; i++) out[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  return out;
}

/** a screenshot or export has one exact background shade; paper under a camera never does */
export function looksLikePhoto(canvas) {
  const gray = grayOf(canvas), hist = new Uint32Array(256);
  for (const v of gray) hist[v]++;
  let best = 0;
  for (let v = 1; v < 255; v++) best = Math.max(best, hist[v - 1] + hist[v] + hist[v + 1]);
  return best < gray.length * 0.6;
}

/** the four corners of the sheet as fractions of the picture (top left, top right, bottom right, bottom left) */
export function findPage(source) {
  const c = toCanvas(source, 240), w = c.width, h = c.height, gray = grayOf(c);
  // light and shadow make one fixed brightness useless, so try many and keep the sheet whose sides really are paper edges
  const found = [];
  for (const g of [gray, level(gray, w, h)]) {
    for (let cut = 236; cut > 30; cut -= 6) { const s = sheetAt(g, w, h, cut); if (s) found.push({ ...s, edge: edgeScore(g, w, h, s.q) }); }
  }
  const good = found.filter(s => s.edge > .85);
  const best = good.length ? good.reduce((a, b) => (b.area > a.area ? b : a)) : found.reduce((a, b) => (b.edge > (a?.edge ?? .55) ? b : a), null);
  if (!best) return [[0, 0], [1, 0], [1, 1], [0, 1]];                 // the page runs past the edges: use the whole photo
  const cx = best.q.reduce((a, p) => a + p[0], 0) / 4, cy = best.q.reduce((a, p) => a + p[1], 0) / 4;
  const place = (v, c, n) => (v <= 1 ? 0 : v >= n - 2 ? 1 : (v + (c - v) * .025) / (n - 1));      // just inside the paper's edge
  return best.q.map(([x, y]) => [place(x, cx, w), place(y, cy, h)]);
}

/** the picture with light that fades steadily from one side to the other evened out */
function level(gray, w, h) {
  let sum = 0, sx = 0, sy = 0, xx = 0, yy = 0;
  for (let i = 0; i < gray.length; i++) {
    const x = i % w - (w - 1) / 2, y = (i / w | 0) - (h - 1) / 2;
    sum += gray[i]; sx += x * gray[i]; sy += y * gray[i]; xx += x * x; yy += y * y;
  }
  const mean = sum / gray.length, out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = gray[i] * mean / Math.max(mean * .3, mean + (i % w - (w - 1) / 2) * sx / xx + ((i / w | 0) - (h - 1) / 2) * sy / yy);
  return out;
}

/** how much of a sheet's outline is brighter just inside than just outside, 0 to 1 (sides on the photo's own edge don't count) */
function edgeScore(gray, w, h, q) {
  const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
  let hits = 0, all = 0, sides = 0;
  q.forEach(([x, y], i) => {
    const [u, v] = q[(i + 1) % 4], len = Math.hypot(u - x, v - y) || 1;
    let nx = (v - y) / len, ny = (x - u) / len;                         // points out of the sheet
    if (nx * ((x + u) / 2 - cx) + ny * ((y + v) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    let seen = 0, hit = 0;
    for (let k = 1; k < 30; k++) {
      const px = x + (u - x) * k / 30, py = y + (v - y) * k / 30;
      const ox = Math.round(px + nx * 3), oy = Math.round(py + ny * 3), ix = Math.round(px - nx * 3), iy = Math.round(py - ny * 3);
      if (ox < 0 || oy < 0 || ox >= w || oy >= h || ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      seen++;
      if (gray[iy * w + ix] > gray[oy * w + ox] * 1.08 + 2) hit++;
    }
    if (seen > 12) { sides++; hits += hit; all += seen; }
  });
  return sides >= 2 ? hits / all : 0;
}

/** the biggest patch brighter than `cut`, if it is shaped like a sheet of paper lying in the picture */
function sheetAt(gray, w, h, cut) {
  const seen = new Uint8Array(gray.length), stack = [];
  const flood = (start, inside) => {
    const patch = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      patch.push(i);
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < gray.length && !seen[j] && inside(j)) { seen[j] = 1; stack.push(j); }
      }
    }
    return patch;
  };
  let page = [];
  for (let s = 0; s < gray.length; s++) {
    if (seen[s] || gray[s] <= cut) continue;
    const patch = flood(s, j => gray[j] > cut);
    if (patch.length > page.length) page = patch;
  }
  if (page.length < gray.length * .1) return null;
  const ends = [[1e9], [1e9], [1e9], [1e9]];
  for (const i of page) {
    const x = i % w, y = (i - x) / w;
    [x + y, y - x, -x - y, x - y].forEach((k, n) => { if (k < ends[n][0]) ends[n] = [k, x, y]; });
  }
  const q = ends.map(([, x, y]) => [x, y]);
  let area = 0;
  q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % 4]; area += x * v - u * y; });
  area = Math.abs(area) / 2;
  if (area < gray.length * .15 || area > gray.length * .97) return null;
  // the sheet with its drawing filled in: everything the outside cannot reach
  seen.fill(0);
  for (const i of page) seen[i] = 1;
  let outside = 0;
  for (let i = 0; i < gray.length; i++) {
    const x = i % w, y = (i - x) / w;
    if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !seen[i]) outside += flood(i, () => true).length;
  }
  const solid = (gray.length - outside) / area;
  return solid > .93 && solid < 1.07 ? { q, area } : null;
}

/** the 8 numbers that map the unit square onto four points */
function squareTo([p0, p1, p2, p3]) {
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  return [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0], p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1], g, h];
}

/** separable sliding filters over a small grey picture */
function edgeFilter(src, w, h, r, pick) {
  const pass = (from, n, m, step, jump) => {
    const to = new Float32Array(from.length);
    for (let a = 0; a < m; a++) for (let b = 0; b < n; b++) {
      let v = from[a * jump + b * step];
      for (let k = Math.max(0, b - r); k <= Math.min(n - 1, b + r); k++) v = pick(v, from[a * jump + k * step]);
      to[a * jump + b * step] = v;
    }
    return to;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}
function blur(src, w, h, r) {
  const pass = (from, n, m, step, jump) => {
    const to = new Float32Array(from.length);
    for (let a = 0; a < m; a++) for (let b = 0; b < n; b++) {
      let v = 0, c = 0;
      for (let k = Math.max(0, b - r); k <= Math.min(n - 1, b + r); k++) { v += from[a * jump + k * step]; c++; }
      to[a * jump + b * step] = v / c;
    }
    return to;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}

/** cut the framed part out of the photo, square it up and leave dark lines on plain white */
export function scan(source, corners) {
  const sw = source.width, sh = source.height, gray = grayOf(source);
  const q = corners.map(([x, y]) => [x * (sw - 1), y * (sh - 1)]);
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(len(q[0], q[1]), len(q[3], q[2])), h = Math.max(len(q[0], q[3]), len(q[1], q[2]));
  const k = Math.min(MAX_SIDE / Math.max(w, h), Math.max(1, 1200 / Math.max(w, h)));
  w = Math.max(40, Math.round(w * k));
  h = Math.max(40, Math.round(h * k));
  const [a, b, c, d, e, f, g, i] = squareTo(q);
  const flat = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / (w - 1), v = y / (h - 1), z = g * u + i * v + 1;
    const px = Math.min(sw - 1.001, Math.max(0, (a * u + b * v + c) / z)), py = Math.min(sh - 1.001, Math.max(0, (d * u + e * v + f) / z));
    const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, o = y0 * sw + x0;
    flat[y * w + x] = (gray[o] * (1 - fx) + gray[o + 1] * fx) * (1 - fy) + (gray[o + sw] * (1 - fx) + gray[o + sw + 1] * fx) * fy;
  }
  // how bright the bare paper is around every spot, measured on a small copy
  const S = 8, mw = Math.ceil(w / S), mh = Math.ceil(h / S), small = new Float32Array(mw * mh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y / S | 0) * mw + (x / S | 0); if (flat[y * w + x] > small[o]) small[o] = flat[y * w + x]; }
  // widen the bright parts over the ink, then shrink them back: strokes vanish while the edge of a shadow stays where it is
  const paper = blur(edgeFilter(edgeFilter(small, mw, mh, 3, Math.max), mw, mh, 3, Math.min), mw, mh, 1);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d'), img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = Math.min(mw - 1.001, Math.max(0, (x + .5) / S - .5)), gy = Math.min(mh - 1.001, Math.max(0, (y + .5) / S - .5));
    const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, o = y0 * mw + x0, r = mw > 1 ? 1 : 0, dn = mh > 1 ? mw : 0;
    const p = (paper[o] * (1 - fx) + paper[o + r] * fx) * (1 - fy) + (paper[o + dn] * (1 - fx) + paper[o + dn + r] * fx) * fy;
    const t = (flat[y * w + x] / Math.max(1, p) - .5) / .28;             // half as bright as the paper is ink, over three quarters is paper
    const n = (y * w + x) * 4;
    img.data[n] = img.data[n + 1] = img.data[n + 2] = 255 * Math.min(1, Math.max(0, t));
    img.data[n + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // a white margin: the reader judges symbols by their size on the page, and a tight frame makes them look too big
  const m = Math.round(Math.max(w, h) * .12), sheet = document.createElement('canvas');
  sheet.width = w + 2 * m;
  sheet.height = h + 2 * m;
  const s = sheet.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sheet.width, sheet.height);
  s.drawImage(out, m, m);
  return sheet;
}

/** show a photo with four draggable corners; returns { corners() } */
export function cornerPicker(host, url, start) {
  const corners = start.map(p => [...p]);
  const names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
  host.innerHTML = `<div class="scan-pic"><img alt="Your photo of the diagram" draggable="false"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="shade" fill-rule="evenodd"/><path class="edge"/></svg>${names.map(n => `<button type="button" class="scan-dot" aria-label="${n} corner. Use the arrow keys to move it."></button>`).join('')}</div>`;
  const pic = host.firstChild, dots = [...pic.querySelectorAll('.scan-dot')];
  pic.querySelector('img').src = url;
  const draw = () => {
    const d = `M${corners.map(([x, y]) => `${x * 100} ${y * 100}`).join('L')}Z`;
    pic.querySelector('.edge').setAttribute('d', d);
    pic.querySelector('.shade').setAttribute('d', `M0 0H100V100H0Z${d}`);
    dots.forEach((b, i) => { b.style.left = `${corners[i][0] * 100}%`; b.style.top = `${corners[i][1] * 100}%`; });
  };
  // a corner may not cross the middle, so the frame can never turn inside out
  const put = (i, x, y) => {
    const right = i === 1 || i === 2, low = i > 1;
    corners[i] = [right ? Math.min(1, Math.max(.55, x)) : Math.max(0, Math.min(.45, x)), low ? Math.min(1, Math.max(.55, y)) : Math.max(0, Math.min(.45, y))];
    draw();
  };
  dots.forEach((b, i) => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.focus(); b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', e => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      const r = pic.getBoundingClientRect();
      put(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    b.addEventListener('keydown', e => {
      const step = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] }[e.key];
      if (step) { e.preventDefault(); e.stopPropagation(); put(i, corners[i][0] + step[0], corners[i][1] + step[1]); }
    });
  });
  corners.forEach(([x, y], i) => put(i, x, y));
  return { corners: () => corners.map(p => [...p]) };
}
