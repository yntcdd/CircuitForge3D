(function (CF) {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
  const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS(s.namespaceURI, 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
  const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
  const copyParts = id => structuredClone(CF.byId(id).parts);
  let toastT; const toast = (m, link) => { const t = $('#toast'); t.replaceChildren(m, ...(link ? [' ', el('a', { href: link.href, textContent: link.text })] : [])); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), link ? 6000 : 2600); };

  /* ---- what this browser remembers ---- */
  const KEY = 'circuitforge3d.landing';
  let me = { saved: [], lessons: [] };
  try { const m = JSON.parse(localStorage.getItem(KEY)); if (m) for (const k in me) if (Array.isArray(m[k])) me[k] = m[k]; } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { } };

  /* ---- header ---- */
  const top = $('#top'), links = $('#links'), menu = $('.menu');
  const setMenu = o => { links.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => setMenu(!links.classList.contains('open'));
  links.addEventListener('click', e => e.target.closest('a') && setMenu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menu.focus(); } });
  const navSections = $$('[data-nav]');
  const onScroll = () => {
    top.classList.toggle('off', scrollY > $('.hero').offsetHeight - 20);
    const now = navSections.filter(s => s.getBoundingClientRect().top < innerHeight * .4).pop() || navSections[0];
    $$('.links a:not(.only)').forEach(a => a.getAttribute('href') === '#' + now.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- 3D views load when they are about to be seen ---- */
  // one switch shows or hides the moving current on every board, and the choice is remembered
  const FLOW_KEY = 'circuitforge3d.landing.current', benches = new Set();
  let showCurrent = true; try { showCurrent = localStorage.getItem(FLOW_KEY) !== '0'; } catch { }
  const setCurrent = on => {
    showCurrent = on; $('#current').setAttribute('aria-checked', on); benches.forEach(b => b.setFlow(on));
    try { localStorage.setItem(FLOW_KEY, on ? '1' : '0'); } catch { }
  };
  // with the first circuit switched off there is no current to show, so the switch is greyed out until it is back on
  $('#current').onclick = () => setCurrent(!showCurrent); $('#current').setAttribute('aria-checked', showCurrent);
  function mount(canvas, opts, ready) {
    const host = canvas.closest('.view3,.stage');
    const go = () => CF.createBench(canvas, opts).then(b => { canvas.classList.add('on'); benches.add(b); b.setFlow(showCurrent); ready?.(b); }).catch(e => { console.warn('3D view unavailable:', e); host.classList.add('failed'); canvas.style.display = 'none'; });
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '500px' }); io.observe(host);
  }

  /* ---- hero ---- */
  {
    const parts = copyParts('wigwag'), rt = parts.find(p => p.id === 'rt'), bat = parts.find(p => p.type === 'battery'), tempo = $('#tempo');
    const narrow = matchMedia('(max-width:760px)');
    const view = () => narrow.matches ? { target: [3, 0, .5], az: -.32, el: .74, w: 49.3, h: 30.9, shift: [0, .02] }
      : innerWidth < 1100 ? { target: [5, 0, 0], az: -.36, el: .72, w: 76.6, h: 50.7, shift: [.13, .11] } : innerWidth < 1360 || innerHeight < 780 ? { target: [5, 0, 0], az: -.42, el: .7, w: 74.1, h: 48.1, shift: [.2, .07] } : { target: [5, 0, 0], az: -.42, el: .7, w: 66.7, h: 40.8, shift: [.17, .04] };
    let bench;
    const show = () => { fill(tempo); $('#tempoOut').textContent = CF.fmtOhms(rt.ohms); $('#rate').textContent = bat.off ? '0' : CF.blinkRate(rt.ohms).toFixed(1); };
    tempo.oninput = () => { rt.ohms = +tempo.value; bench?.refresh(); show(); };
    const power = on => { bat.off = !on; $('#power').setAttribute('aria-checked', on); $('#current').disabled = !on; $('#current').setAttribute('aria-checked', on && showCurrent); bench?.refresh(); show(); };
    $('#power').onclick = () => { const on = $('#power').getAttribute('aria-checked') !== 'true'; bench?.endIntro(); power(on); };
    show();
    const draw = $('#draw'); let avg = 0;
    mount($('#heroCanvas'), { parts, view: view(), interactive: true, onTick: s => { avg = bat.off ? 0 : avg + (s.supply() - avg) * .25; draw.textContent = CF.fmtAmps(avg < 1e-5 ? 0 : avg); } }, b => { bench = b; bat.off = true; b.refresh(); show(); /* the switch says on; the power waits for the parts to land */ b.dropIn(() => power(true), narrow.matches ? .45 : 0); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; b.setView(view()); } }); });
  }

  /* ---- build in 3D ---- */
  {
    const cams = { desk: { target: [3, 0, -1], az: -.3, el: .62, w: 76, h: 39 }, top: { target: [5, 0, -.5], az: 0, el: 1.5, w: 80, h: 42 }, low: { target: [4, 1.5, -2], az: -.25, el: .22, w: 70, h: 33 } };
    // the three views follow one another like slides; it waits while the board is held, off screen or being used from the keyboard
    const order = Object.keys(cams), host = $('#buildCanvas').parentElement, EVERY = 5200;
    let bench, now = order[0], timer = 0, seen = false, held = false;
    const wait = (ms = EVERY) => { clearTimeout(timer); if (bench && seen && !held && !calm.matches) timer = setTimeout(() => show(order[(order.indexOf(now) + 1) % order.length], 2.4), ms); };
    const show = (name, secs = 1.2) => { now = name; $$('[data-cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === name)); bench?.setView(cams[name], true, secs); wait(); };
    const calm = matchMedia('(prefers-reduced-motion:reduce)'); calm.addEventListener('change', () => wait());
    const hold = on => { if (on === held) return; held = on; wait(EVERY * 1.5); };
    $$('[data-cam]').forEach(b => { b.onclick = () => show(b.dataset.cam); b.onfocus = () => hold(b.matches(':focus-visible')); b.onblur = () => hold(false); });
    host.addEventListener('pointerdown', () => { hold(true); const off = () => { hold(false); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); });
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wait(); }, { threshold: .4 }).observe(host);
    mount($('#buildCanvas'), { parts: copyParts('dimmer'), view: cams.desk, interactive: true }, b => { bench = b; wait(); });
  }

  /* ---- gallery: the same published circuits, examples and likes as gallery.html ---- */
  {
    const small = matchMedia('(max-width:760px)'); small.addEventListener('change', () => all.length && draw()); // a phone gets just two circuits
    const LIKE_KEY = 'circuitforge3d.galleryLikes'; // shared with gallery-page.js
    const f = { cat: 'All', q: '', sort: 'feat', saved: false };
    let all = [], still = {}, cloud = null, user = null, likedCloud = new Set(), local = { ids: [], counts: {} };
    const readLocal = () => { try { const v = JSON.parse(localStorage.getItem(LIKE_KEY)) || {}; local = { ids: Array.isArray(v.ids) ? v.ids : [], counts: v.counts && typeof v.counts === 'object' ? v.counts : {} }; } catch { } };
    const isLiked = c => c.builtin ? local.ids.includes(c.id) : likedCloud.has(c.id);
    const likes = c => (c.builtin ? local.counts[c.id] ?? c.likeCount : c.likeCount) || 0;
    const href = c => `app.html?${c.builtin ? 'example' : 'c'}=${encodeURIComponent(c.id)}`;
    const by = c => c.builtin ? 'Built-in example' : c.ownerName || 'Community circuit';
    async function like(c) {
      if (c.builtin) {
        const on = !isLiked(c); local.counts[c.id] = Math.max(0, likes(c) + (on ? 1 : -1)); local.ids = on ? [...local.ids, c.id] : local.ids.filter(x => x !== c.id);
        try { localStorage.setItem(LIKE_KEY, JSON.stringify(local)); } catch { } return draw();
      }
      if (!user) return toast('Sign in to like circuits people have published.', { text: 'Sign in', href: 'app.html?signin=1' });
      const on = !isLiked(c);
      try { await (on ? cloud.likeCircuit : cloud.unlikeCircuit)(c.id, user.uid); on ? likedCloud.add(c.id) : likedCloud.delete(c.id); c.likeCount = Math.max(0, likes(c) + (on ? 1 : -1)); draw(); }
      catch { toast('That like could not be saved. Try again in a moment.'); }
    }
    function card(c, big) {
      const src = still[c.id] || (c.thumb ? (/^\s*</.test(c.thumb) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.thumb) : c.thumb) : '');
      const pic = el('a', { className: 'pic' + (still[c.id] ? '' : ' diagram'), href: href(c), tabIndex: -1 }, src ? el('img', { src, alt: '', loading: 'lazy' }) : null); pic.setAttribute('aria-hidden', 'true');
      const kept = me.saved.includes(c.id);
      const l = el('button', { className: 'act like', onclick: () => like(c) }, icon('heart'), el('span', { className: 'num', textContent: likes(c) })); l.setAttribute('aria-pressed', isLiked(c)); l.setAttribute('aria-label', `Like ${c.title}, ${likes(c)} so far`); l.dataset.k = 'l' + c.id;
      const m = el('button', { className: 'act end', onclick() { me.saved = kept ? me.saved.filter(x => x !== c.id) : [...me.saved, c.id]; save(); toast(kept ? 'Removed from Saved.' : 'Saved in this browser. Find it under Saved.'); draw(); } }, icon('mark')); m.setAttribute('aria-pressed', kept); m.setAttribute('aria-label', (kept ? 'Remove from saved: ' : 'Save ') + c.title); m.dataset.k = 'm' + c.id;
      return el('article', { className: 'card' + (big ? ' big' : '') }, pic,
        el('div', { className: 'txt' }, el('h3', {}, el('a', { textContent: c.title, href: href(c) })), el('p', { className: 'by', textContent: [by(c), c.category].filter(Boolean).join(' · ') }), big && c.description ? el('p', { className: 'say', textContent: c.description }) : null),
        el('footer', {}, l, m));
    }
    function draw() {
      const key = document.activeElement?.dataset?.k, words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = all.filter(c => (f.cat === 'All' || c.category === f.cat) && (!f.saved || me.saved.includes(c.id)) && words.every(w => `${c.title} ${c.description || ''} ${by(c)} ${c.category || ''}`.toLowerCase().includes(w)));
      hit.sort((a, b) => f.sort === 'likes' ? likes(b) - likes(a) || b.publishedAt - a.publishedAt : f.sort === 'name' ? a.title.localeCompare(b.title) : (f.sort === 'feat' && !!still[b.id] - !!still[a.id]) || b.publishedAt - a.publishedAt); // featured: 3D renders first
      const plain = f.cat === 'All' && !f.saved && !words.length;
      const big = plain && hit.length >= 9 && !small.matches, show = hit.slice(0, small.matches ? 2 : big ? 9 : 12);
      [...$('#cats').children].forEach(b => b.setAttribute('aria-pressed', b.textContent === f.cat));
      $('#onlySaved').setAttribute('aria-pressed', f.saved); $('#savedN').textContent = all.filter(c => me.saved.includes(c.id)).length;
      $('#count').textContent = show.length < hit.length ? `Showing ${show.length} of ${hit.length} circuits` : hit.length === 1 ? '1 circuit' : hit.length + ' circuits';
      $('#grid').replaceChildren(...show.map((c, i) => card(c, big && !i)));
      if (!hit.length) { const none = f.saved && !me.saved.length; $('#grid').append(el('div', { className: 'none' }, el('h3', { textContent: none ? 'Nothing saved yet' : 'No circuits match' }), el('p', { textContent: none ? 'Use the bookmark on any circuit to keep it here.' : 'Try a shorter search, or clear the filters.' }),
        el('button', { className: 'btn line small', textContent: 'Show all circuits', onclick() { Object.assign(f, { cat: 'All', q: '', saved: false }); $('#q').value = ''; draw(); $('#q').focus(); } }))); }
      if (key) document.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus();
    }
    async function start() {
      try {
        const [ex, map, cfg] = await Promise.all([import('../../js/gallery_examples.js'), import('../../js/gallery-3d-map.js'), import('../../js/platform/config.js')]);
        still = map.PREBUILT_3D;
        ['All', ...cfg.GALLERY_CATEGORIES].forEach(c => $('#cats').append(el('button', { textContent: c, onclick() { f.cat = c; draw(); } })));
        const { thumbSvg } = await import('../../js/schematic/layout.js');
        const own = ex.GALLERY_EXAMPLES.map(e => ({ ...e, builtin: true, thumb: thumbSvg(e.state) })); readLocal();
        let published = [], offline = false;
        try { cloud = await import('../../js/platform/gallery.js'); published = await cloud.listPublished(); } catch (e) { offline = true; console.warn('[landing] gallery offline:', e); }
        all = [...published, ...own]; draw();
        if (offline) { $('#galNote').textContent = 'The public gallery could not be reached, so these are the built-in examples.'; return; }
        const { watchAuth } = await import('../../js/platform/account.js');
        await watchAuth(async u => { user = u; for (const a of $$('header a[href$="signin=1"], header a[href="profile.html"]')) { a.href = u ? 'profile.html' : 'app.html?signin=1'; a.textContent = u ? 'My profile' : 'Sign in'; } likedCloud = u ? await cloud.myLikes(u.uid).catch(() => new Set()) : new Set(); draw(); });
      } catch (e) { console.warn('[landing] gallery:', e); if (!all.length) { $('#count').textContent = ''; $('#grid').replaceChildren(el('div', { className: 'none' }, el('h3', { textContent: 'The gallery could not load' }), el('p', { textContent: 'Reload the page, or open the gallery on its own page.' }), el('a', { className: 'btn line small', href: 'gallery.html', textContent: 'Open the gallery' }))); } }
    }
    $('#q').oninput = e => { f.q = e.target.value; draw(); }; $('#sort').onchange = e => { f.sort = e.target.value; draw(); }; $('#onlySaved').onclick = () => { f.saved = !f.saved; draw(); };
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '900px' }); io.observe($('#explore'));
  }

  /* ---- lessons ---- */
  // space around the lesson circuits: a bigger ROOM makes them smaller, up to the point where board and battery both fit
  const ROOM = 1.9, lessonView = l => { const k = Math.min(ROOM, 48 / l.view.w); return { ...l.view, w: l.view.w * k, h: l.view.h * k }; };
  let les = CF.lessons[0], step = 0, parts = [], pulled = new Set(), lb = null, lastTick = null;
  const label = (c, v) => c.unit === 'Ω' ? CF.fmtOhms(v) : c.unit === '%' ? Math.round(v * 100) + '%' : v + ' ' + c.unit;
  function apply() { if (!lb) return; lb.setParts(parts.filter(p => !pulled.has(p.id))); }
  function loadLesson(l, s = 0, focus) {
    les = l; step = s; pulled.clear(); parts = l.circuit ? copyParts(l.circuit) : []; apply(); lb?.setView({ shift: null, ...lessonView(l) }, true); drawStep(focus);
  }
  function drawStep(focus) {
    const st = les.steps[step], last = step === les.steps.length - 1;
    $('#lWhere').textContent = `${les.title} · ${les.level}`; $('#lTitle').textContent = st.t; $('#lText').textContent = st.p; $('#lProg').textContent = `Step ${step + 1} of ${les.steps.length}`;
    $('#lBack').disabled = !step; const nxt = CF.lessons[CF.lessons.indexOf(les) + 1]; $('#lNext').textContent = !last ? 'Next' : nxt ? 'Next lesson' : 'Finish';
    $('#lCtl').replaceChildren(...(st.ctl || []).map((c, i) => {
      const p = parts.find(x => x.id === c.part);
      if (c.kind === 'range') {
        const out = el('span', { className: 'num', textContent: label(c, p[c.key]) }), r = el('input', { type: 'range', id: 'lr' + i, min: c.min, max: c.max, step: c.step, value: p[c.key] });
        r.oninput = () => { p[c.key] = +r.value; out.textContent = label(c, p[c.key]); fill(r); lb?.refresh(); }; fill(r);
        return el('div', {}, el('label', { className: 'lab', htmlFor: 'lr' + i }, el('span', { textContent: c.label }), out), r);
      }
      if (c.kind === 'pick') {
        const row = el('div', { className: 'row' }), paint = () => [...row.children].forEach(b => b.setAttribute('aria-pressed', +b.value === p.ohms));
        if (!c.opts.includes(p.ohms)) { p.ohms = c.opts[0]; lb?.refresh(); }
        c.opts.forEach(o => row.append(el('button', { className: 'pick', value: o, textContent: CF.fmtOhms(o), onclick() { p.ohms = o; paint(); lb?.refresh(); showReads(); } }))); paint(); return row;
      }
      const isFlip = c.kind === 'flip', b = el('button', { className: 'tog' }, el('i', {}), c.label); b.setAttribute('role', 'switch');
      const flipped = () => isFlip ? p.a !== CF.byId(les.circuit).parts.find(x => x.id === p.id).a : !pulled.has(p.id);
      b.setAttribute('aria-checked', flipped());
      b.onclick = () => { if (isFlip) [p.a, p.b] = [p.b, p.a]; else pulled.has(p.id) ? pulled.delete(p.id) : pulled.add(p.id); apply(); b.setAttribute('aria-checked', flipped()); };
      return b;
    }));
    lb?.mark(st.hi || []); showReads();
    $$('.les').forEach(b => { b.dataset.id === les.id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
    if (focus) $('#lTitle').focus({ preventScroll: true });
  }
  const NAMES = { supply: 'from the battery', r1: 'through the resistor', led1: 'first LED', led2: 'second LED', led3: 'back LED', led4: 'front LED' };
  function showReads(sim = lb?.sim) {
    const st = les.steps[step], box = $('#lReads'), out = [];
    (st.read || []).forEach(k => {
      let v, n = NAMES[k];
      if (k === 'bands') {
        const o = parts.find(p => p.id === 'r1').ohms, b = CF.bands(o);
        out.push(el('div', { className: 'bandsrow' }, ...[...b, 'gold'].map((d, i) => { const s = el('i'); s.style.background = d === 'gold' ? '#c9a13b' : CF.BANDHEX[d]; return el('span', {}, s, d === 'gold' ? 'gold, ±5%' : CF.BAND[d] + (i < 2 ? `, ${d}` : `, ×${(10 ** d).toLocaleString('en')}`)); }))); return;
      }
      if (!sim) return;
      if (k === 'warn') { const w = sim.warnings()[0]; if (w) out.push(el('p', { className: 'warn', textContent: w })); return; }
      if (k === 'supply') v = CF.fmtAmps(sim.supply());
      else if (k === 'rate') { v = CF.blinkRate(parts.find(p => p.id === 'rt').ohms).toFixed(2); n = 'cycles a second'; }
      else if (k.startsWith('v:')) { v = (sim.voltageAt(k.slice(2)) ?? 0).toFixed(1) + ' V'; n = les.id === 'timer' ? 'on the capacitor' : 'at the tap'; }
      else { if (les.id === 'divider') n = 'through the LED'; v = pulled.has(k) ? 'Removed' : CF.fmtAmps(sim.state[k]?.i || 0); }
      out.push(el('div', { className: 'read' }, el('b', { className: 'num', textContent: v }), el('span', { textContent: n })));
    });
    box.replaceChildren(...out);
  }
  function drawLessons() {
    $('#lessons').replaceChildren(...CF.lessons.map(l => {
      const done = me.lessons.includes(l.id), tick = done ? el('span', { className: 'done' }, icon('tick'), el('span', { className: 'vh', textContent: 'Finished' })) : el('span');
      const b = el('button', { className: 'les', onclick() { loadLesson(l, 0, true); $('#lesson').scrollIntoView({ block: 'start' }); } }, el('div', { className: 'th' }, el('img', { src: `landing/images/lesson-${l.id}.webp`, alt: '', loading: 'lazy' })), el('div', {}, el('h3', { textContent: l.title }), el('p', { textContent: l.about }), el('p', { className: 'lv', textContent: `${l.level} · ${l.mins} min` })), tick);
      b.dataset.id = l.id; if (l === les) b.setAttribute('aria-current', 'true'); return b;
    }));
  }
  $('#lBack').onclick = () => { if (step) { step--; drawStep(true); } };
  $('#lNext').onclick = () => {
    if (step < les.steps.length - 1) { step++; drawStep(true); return; }
    if (!me.lessons.includes(les.id)) { me.lessons.push(les.id); save(); }
    const n = CF.lessons[CF.lessons.indexOf(les) + 1];
    if (n) loadLesson(n, 0, true); else toast('That was the last one. The full course picks up from here.', { text: 'Open the course', href: 'course.html' });
    drawLessons();
  };
  drawLessons(); loadLesson(CF.lessons.find(l => !me.lessons.includes(l.id)) || CF.lessons[0]);
  let hov = null;
  mount($('#lessonCanvas'), { parts, view: lessonView(les), interactive: true, onTick: s => showReads(s),
    onHover: h => { const st = les.steps[step]; if (!st.probe || h === hov) return; hov = h; lb?.mark(h ? [CF.net(h)] : st.hi, h ? [h] : []); } },
    b => { lb = b; apply(); b.setView(lessonView(les)); b.mark(les.steps[step].hi || []); });

})(window.CF);
