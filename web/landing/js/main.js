(function (CF) {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
  const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS(s.namespaceURI, 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
  const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
  const copyParts = id => structuredClone(CF.byId(id).parts);
  let toastT; const toast = (m, link) => { const t = $('#toast'); t.replaceChildren(m, ...(link ? [' ', el('a', { href: link.href, textContent: link.text })] : [])); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), link ? 6000 : 2600); };

  /* ---- things rise into place the first time they are scrolled to ---- */
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const riseIO = new IntersectionObserver(es => {
    es.filter(e => e.isIntersecting).forEach((e, i) => {          // those that arrive together follow one another
      riseIO.unobserve(e.target); e.target.style.opacity = '';
      if (!still.matches) e.target.animate([{ opacity: 0, transform: `translateY(${e.target.dataset.rise}px)` }, { opacity: 1, transform: 'none' }], { duration: 750, delay: i * 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -7% 0px' });
  const rise = (nodes, by = 44) => { if (!still.matches) nodes.forEach(n => { n.dataset.rise = by; n.style.opacity = 0; riseIO.observe(n); }); };
  rise($$('.band .head'));
  rise($$('.sync figure, .can li')); rise($$('.lesson'), 60);

  /* ---- what this browser remembers ---- */
  const KEY = 'circuitdynamix.landing';
  let me = { saved: [], lessons: [] };
  try { const m = JSON.parse(localStorage.getItem(KEY)); if (m) for (const k in me) if (Array.isArray(m[k])) me[k] = m[k]; } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { } };

  /* ---- header ---- */
  const top = $('#top'), links = $('#links'), menu = $('.menu');
  const setMenu = o => { links.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => setMenu(!links.classList.contains('open'));
  links.addEventListener('click', e => e.target.closest('a') && setMenu(false));
  addEventListener('click', e => { if (!e.target.closest('#top')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menu.focus(); } });
  const navSections = $$('[data-nav]');
  const onScroll = () => {
    top.classList.toggle('off', scrollY > $('.hero').offsetHeight - 20);
    const now = navSections.filter(s => s.getBoundingClientRect().top < innerHeight * .4).pop() || navSections[0];
    $$('.links a:not(.only)').forEach(a => a.getAttribute('href') === '#' + now.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- 3D views load when they are about to be seen ---- */
  function mount(canvas, opts, ready) {
    const host = canvas.closest('.view3,.stage');
    const go = () => CF.createBench(canvas, opts).then(b => { canvas.classList.add('on'); ready?.(b); }).catch(e => { console.warn('3D view unavailable:', e); host.classList.add('failed'); opts.onFail?.(); canvas.style.display = 'none'; });
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '500px' }); io.observe(host);
  }

  /* the robot that walks down the page (see "the robot" below); null where nothing moves by itself */
  let robotIsHere; const walking = new Promise(ok => { robotIsHere = ok; }), turner = { grip: () => null, turn() { }, whirl() { } }, controls = {};      // controls: the switch and the knob on the first circuit, for the robot

  /* ---- hero ---- */
  {
    const parts = copyParts('hero'), pot = parts.find(p => p.id === 'pot'), sw = parts.find(p => p.id === 'sw'), bat = parts.find(p => p.type === 'battery'), LOWEST = .13;      // the slowest flash is at one end of the knob, and before the other end it would be too quick to see
    const narrow = matchMedia('(max-width:760px) and (orientation:portrait)');
    const view = () => narrow.matches ? { target: [11, 0, -.5], az: -.32, el: .74, w: 63, h: 34, shift: [0, innerHeight > 700 ? -.07 : .02] }
      : innerHeight > innerWidth && innerWidth < 1400 ? { target: [10.5, 0, -.5], az: -.34, el: .74, w: 70, h: 46, shift: [.02, .06] }      // a tablet held upright
      : innerWidth < 1100 ? { target: [10.5, 0, 0], az: -.36, el: .72, w: 86, h: 57, shift: [.1, .11] } : innerWidth < 1360 || innerHeight < 780 ? { target: [8, 0, 0], az: -.42, el: .7, w: 84, h: 54, shift: [.12, .08] } : { target: [8, 0, 0], az: -.42, el: .7, w: 78 * Math.max(1, innerHeight / 1300), h: 47.5 * Math.max(1, innerHeight / 1300), shift: [.075 * Math.min(1, 1920 / innerWidth), .04] };
    let bench;
    // everything is worked on the board itself: the switch turns the circuit on and off, and the knob sets how quickly it flashes
    let begun = false;                                  // it starts switched off, and the robot switches it on
    const power = on => { begun ||= on; bat.off = !on; sw.on = on; bench?.refresh(); };
    // the 3 and the D of the title are as bright as the red and the blue LED (see .leds in style.css); where nothing should move they just stay on while the power is on
    const letters = {}, shine = (color, k) => { k = Math.round((still.matches ? !bat.off : k) * 50) / 50; if (letters[color] !== k) $('#title').style.setProperty('--' + color, letters[color] = k); };
    mount($('#heroCanvas'), { parts, view: view(), interactive: true, traces: true, lowest: LOWEST, onToggle: p => power(p.on), onGlow: (p, k) => shine(p.color, Math.min(1, k / .82)), onFail: () => { bat.off = false; sw.on = true; shine('red', 1); shine('blue', 1); }, bleed: { top: narrow.matches ? .45 : 0, bottom: .3, under: true } }, b => { bench = b; bat.off = true; sw.on = false; b.refresh(); b.setView(view()); /* the window may have changed size while this was loading */ b.dropIn(() => { turner.start = { get waiting() { return !begun; }, lever: () => controls.board.lever(), on: () => power(true), around: () => b.around('sw').map(p => ({ ...onPage(p), near: p.near })) }; walking.then(w => w || power(true)); /* without the robot nobody else would do it */ }); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; b.setView(view()); } });
      // a turned phone or a window of another width gets the view that suits it; the height alone also changes when a phone hides its address bar
      let wide = innerWidth, wait; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(wait); wait = setTimeout(() => b.setView(view()), 150); });
      const canvas = $('#heroCanvas'), main = $('#main');
      turner.grip = atRest => { const p = b.corner(atRest), c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: p.x + c.left - m.left, y: p.y + c.top - m.top, az: p.az }; };
      turner.table = x => { const c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return b.tableAt(x - c.left + m.left) + c.top - m.top; };
      turner.turn = angle => { b.endIntro(); b.spin(angle); }; turner.whirl = () => b.whirl(); turner.settle = () => b.endIntro();
      const onPage = p => { const c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: p.x + c.left - m.left, y: p.y + c.top - m.top }; };
      controls.board = {
        LOWEST, get on() { return sw.on; }, get turn() { return pot.pos; }, power, setTurn(k) { pot.pos = k; b.refresh(); },
        lever: () => onPage(b.handle('sw')), rim: front => onPage(b.handle('pot', front)), touched: e => e.target === canvas && b.partAt(e) === sw,
      };
    });
  }

  /* ---- when nobody does anything for a while, the robot plays with the switch and the knob on the first circuit ---- */
  walking.then(w => {
    if (!w) return;
    const WAIT = 15000, main = $('#main'), nap = ms => new Promise(ok => setTimeout(ok, ms));
    let since = performance.now(), pause = 0, turn = 0, playing = false, last = '';
    const seen = p => { const y = p.y + main.getBoundingClientRect().top; return y > 130 && y < innerHeight - 8; };
    let owed = false;                                 // it has turned the circuit off, and must turn it on again
    // whatever the reader does stops it, and what it had switched off comes back on
    const stop = e => {
      since = performance.now(); pause = 0; if (!playing) return;
      playing = false; turn++; w.free(); if (owed && !(e.type === 'pointerdown' && controls.board.touched(e))) controls.board.power(true); owed = false;
    };
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) addEventListener(type, stop, { passive: true, capture: true });
    async function flick(on, mine) {
      if (!await w.visit(controls.board.lever, { push: () => on ? 1.2 : -1.2 }) || mine !== turn) return false;      // it pushes the lever the way it has to go
      controls.board.power(on); owed = !on; await nap(350); return mine === turn;
    }
    async function twist(mine) {
      const lo = controls.board.LOWEST, from = controls.board.turn; let to; do to = lo + Math.random() * (1 - lo); while (Math.abs(to - from) < .2);
      const front = (from + to) / 2;                  // it holds the knob where its hands stay in front of it all the way
      if (!await w.visit(() => controls.board.rim(front), { push: () => to > from ? 1.2 : -1.2 }) || mine !== turn) return;
      const t0 = performance.now(), secs = 900 + 2400 * Math.abs(to - from);
      await new Promise(ok => requestAnimationFrame(function step() {
        if (mine !== turn) return ok();
        const k = Math.min(1, (performance.now() - t0) / secs); controls.board.setTurn(from + (to - from) * k * k * (3 - 2 * k)); k < 1 ? requestAnimationFrame(step) : ok();
      }));
      await nap(250);
    }
    async function play() {
      const can = [controls.board.on && seen(controls.board.rim(controls.board.turn)) && 'twist', seen(controls.board.lever()) && 'flick'].filter(Boolean), some = can.length > 1 ? can.filter(c => c !== last) : can;
      if (!some.length) return;
      const mine = ++turn, what = last = some[Math.floor(Math.random() * some.length)]; playing = true;
      if (what === 'twist') await twist(mine);
      else if (!controls.board.on) await flick(true, mine);
      else if (await flick(false, mine)) { await nap(1800); if (mine === turn) { await flick(true, mine); if (mine === turn && !controls.board.on) controls.board.power(true); owed = false; } }
      if (mine === turn) { w.free(); playing = false; since = performance.now(); pause = 4000 + Math.random() * 6000; }
    }
    setInterval(() => {
      if (playing || document.hidden || performance.now() - since < (pause || WAIT) || !controls.board) return;
      if (w.ready()) play();
    }, 500);
  });

  /* ---- schematic to 3D: the robot presses Convert, the drawing is read part by part, and the board is built from it.
     From then on the two go together: what is pointed at in one lights up in the other ---- */
  {
    // resolves once the element is in view, or has been scrolled past
    const reached = (n, threshold, foot = 0) => new Promise(ok => { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); ok(); } }, { threshold, rootMargin: `99999px 0px -${foot}% 0px` }); io.observe(n); });
    const sync = $('#sync'), board = $('#diagramCanvas'), button = $('#convert'), name = $('.chip.name'), drawn = $$('.draw .pt'), main = $('#main');
    const nap = ms => new Promise(ok => setTimeout(ok, ms)), page = n => { const r = n.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: r.left + r.width / 2 - m.left, y: r.top + r.height / 2 - m.top, right: r.right - m.left, bottom: r.bottom - m.top }; };
    const robot = () => Promise.race([walking, nap(1500)]);
    const parts = copyParts('parallel'), bat = parts.find(p => p.type === 'battery'); bat.id ??= 'bat'; parts.forEach(p => { if (p.type === 'led') p.color = 'red'; });
    const idOf = g => g.dataset.p === 'bat' ? bat.id : g.dataset.p;
    let bench = null, busy = false, built = false, hot = null;

    /** lights up one part in the drawing, with its name over it, and on the board when that is finished */
    function light(g) {
      if (g === hot) return; hot?.classList.remove('hot'); hot = g; name.hidden = !g; if (built) bench.select(g ? idOf(g) : null); if (!g) return;
      g.classList.add('hot'); name.textContent = g.dataset.name;
      const r = g.firstElementChild.getBoundingClientRect(), p = name.parentElement.getBoundingClientRect(), half = name.offsetWidth / 2 + 6;
      name.style.left = Math.min(p.width - half, Math.max(half, r.left + r.width / 2 - p.left)) + 'px'; name.style.top = Math.max(name.offsetHeight + 4, r.top - p.top - 5) + 'px';
    }
    const lit = on => { sync.classList.toggle('live', on); };
    async function convert(first) {
      if (busy || !bench) return; busy = true; built = false; light(null); bench.select(null); lit(false); sync.classList.add('busy', 'wait'); if (!first) { bat.off = true; bench.stand(parts); }
      if (!still.matches) { for (const g of drawn) { light(g); await nap(210); } light(null); }
      $('.chip.done').style.opacity = 0;
      bat.off = true; bench.setParts(parts); bench.setView({});
      const landed = new Promise(ok => bench.dropIn(ok, false)); sync.classList.remove('wait'); await landed;
      bat.off = false; bench.refresh(); $('.chip.done').style.opacity = ''; lit(true); sync.classList.remove('busy'); busy = false; built = true;
    }
    button.onclick = () => convert();
    drawn.forEach(g => { g.addEventListener('pointerenter', () => busy || light(g)); g.addEventListener('pointerleave', e => busy || e.pointerType === 'touch' || light(null)); });
    board.addEventListener('pointermove', e => { if (!built || e.buttons) return; const p = bench.partAt(e); light(p && drawn.find(g => idOf(g) === p.id) || null); });
    board.addEventListener('pointerleave', () => busy || light(null));

    // until then the empty board waits there, faintly, exactly as it is when the parts start to fall
    sync.classList.add('wait'); button.disabled = true;
    mount(board, { parts: [], view: { target: [9, 0, -1], w: 62, h: 38, az: -.62, el: .98, fit: .07 }, interactive: true, bleed: {}, onFail: () => { sync.classList.remove('wait'); $('.chip.done').hidden = true; } }, async b => {
      bench = b; bat.off = true; bench.stand(parts);
      await reached($('.joint'), .9, 8); const w = still.matches ? null : await robot();
      if (w) await w.visit(h => { const p = page(button); return { x: p.x - h * .28, y: p.y + h * .55 }; }, { tap: true });
      if (w) button.animate([{ scale: 1 }, { scale: .9, offset: .35 }, { scale: 1 }], { duration: 340, easing: 'ease-out' });
      button.disabled = false; const going = convert(true);
      if (w) { await nap(900); w.visit(h => { const p = page(sync.querySelector('.made')); return { x: p.right - h * .42, y: p.bottom - h * .08 }; }, { cheer: true }); await going; await nap(2600); w.free(); }
    });
  }

  /* ---- the robot walks down the page with the reader, and builds a circuit at the end of its way ---- */
  {
    const canvas = $('#robotCanvas'), again = $('#robotAgain'), main = $('#main'), view = canvas.parentElement;
    let stage = null, tall = 0, walker = null, here = still.matches;          // here: it has arrived
    const spot = () => { if (!stage) return null; const p = stage.spot(tall), c = canvas.getBoundingClientRect(), m = main.getBoundingClientRect(); return { x: p.x + c.left - m.left, y: p.y + c.top - m.top, h: p.h }; };
    // what it has built stays, also when the reader scrolls away; and halfway it goes on where it stopped
    const begin = (afresh, az) => { if (!stage || !here) return; stage.visible(true); if (still.matches) stage.finish(); else if (stage.begun && !afresh) { again.disabled = !stage.done; stage.resume(az); } else { again.disabled = true; stage.start(az); } };
    again.onclick = () => begin(true);
    mount(canvas, { parts: copyParts('switched'), view: { target: [9, 0, -1], w: 70, h: 40, az: -.34, el: .56 }, interactive: false, bleed: { top: .06, bottom: .1 } }, async b => {
      try {
        const [{ createRobot }, { TALL }, { INFO }, { t }, { savedKind }] = await Promise.all([import('../../js/robot.js'), import('../../js/robot-figure.js'), import('../../js/parts-catalog.js'), import('../../js/i18n.js'), import('./walker.js')]);
        tall = TALL; stage = b.robotShow(createRobot, { kind: savedKind(), nameOf: type => t(INFO[type]?.name ?? type), pace: 1.7, longest: 21, onBuilt: () => { again.disabled = !here; } });
        stage.visible(here); walker?.plan(); begin();
      } catch (e) { console.warn('[landing] robot:', e); again.hidden = true; }
    });
    if (still.matches) robotIsHere(null); else import('./walker.js').then(({ createWalker }) => {
      walker = createWalker({ main, turner, title: $('#title'), sections: ['#home', '#diagram', '#together', '#robot'].map(s => $(s)), stage: view, spot, busy: () => !!stage?.busy, onKind: k => stage?.become?.(k),
        onArrive(az) { here = true; begin(false, az); }, onLeave() { here = false; again.disabled = true; const was = { ...spot(), az: stage?.facing ?? 0 }; stage?.pause(); stage?.visible(false); return was; } });
      robotIsHere(walker);
    }).catch(e => { robotIsHere(null); console.warn('[landing] walking robot:', e); here = true; begin(); });
  }

  /* ---- gallery: three circuits to look at; searching, sorting and likes are on gallery.html ---- */
  {
    const small = matchMedia('(max-width:760px)');                // a phone gets just two
    let all = [], still = {};
    const href = c => `app.html?${c.builtin ? 'example' : 'c'}=${encodeURIComponent(c.id)}`;
    // what a circuit is built around, for the small line above its name
    const BOARDS = { arduino: 'Arduino Uno', m2560: 'Arduino Mega', nano: 'Arduino Nano', leonardo: 'Arduino Leonardo', esp32: 'ESP32', esp8266: 'ESP8266', pico: 'Raspberry Pi Pico' };
    const kind = c => BOARDS[c.state?.parts?.find(p => BOARDS[p.type])?.type] ?? c.category ?? '';
    const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
    function card(c) {
      const src = still[c.id] || (c.thumb ? (/^\s*</.test(c.thumb) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c.thumb) : c.thumb) : '');
      const go = el('span', { className: 'go' }, el('span', { textContent: 'Build this' })); go.insertAdjacentHTML('beforeend', ARROW);
      return el('article', { className: 'card' }, el('div', { className: 'pic' }, src ? el('img', { src, alt: '', loading: 'lazy' }) : null),
        el('p', { className: 'kind', textContent: kind(c) }), el('h3', {}, el('a', { textContent: c.title, href: href(c) })), el('p', { className: 'about', textContent: c.brief ?? c.description ?? '' }), go);
    }
    const draw = () => ($('#grid').removeAttribute('aria-busy'), $('#grid').replaceChildren(...[...all].sort((a, b) => !!still[b.id] - !!still[a.id] || b.publishedAt - a.publishedAt).slice(0, small.matches ? 2 : 3).map(card)), rise($$('#grid .card')));      // 3D pictures first
    small.addEventListener('change', () => all.length && draw());
    async function start() {
      try {
        const [ex, map, { thumbSvg }] = await Promise.all([import('../../js/gallery_examples.js'), import('../../js/gallery-3d-map.js'), import('../../js/schematic/layout.js')]);
        still = map.PREBUILT_3D;
        const own = ex.GALLERY_EXAMPLES.map(e => ({ ...e, builtin: true, thumb: thumbSvg(e.state) }));
        let published = [];
        try { published = await (await import('../../js/platform/gallery.js')).listPublished(); } catch (e) { console.warn('[landing] gallery offline:', e); }      // the built-in examples still show
        all = [...published, ...own]; draw();
      } catch (e) { console.warn('[landing] gallery:', e); $('#explore').hidden = true; }
    }
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '900px' }); io.observe($('#explore'));
  }

  /* ---- a picture of a diagram: chosen here, read in the editor ---- */
  {
    const send = async file => {
      if (!file) return;
      try {
        await new Promise((ok, no) => {
          const q = indexedDB.open('circuitdynamix-handoff', 1);
          q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onerror = () => no(q.error);
          q.onsuccess = () => { const t = q.result.transaction('files', 'readwrite'); t.objectStore('files').put(file, 'diagram'); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = () => no(t.error); };
        });
        location.href = 'app.html?diagram=file';
      } catch (e) { console.warn('[landing] could not hand the picture over:', e); location.href = 'app.html?diagram=open'; }      // the editor asks for it again
    };
    for (const id of ['#takeFileIn', '#takePhotoIn']) $(id).onchange = e => { send(e.target.files[0]); e.target.value = ''; };
    $('#takeFile').onclick = () => $('#takeFileIn').click();
    // a phone hands over to its own camera; a computer's camera is shown in the editor
    $('#takePhoto').onclick = () => { if (matchMedia('(pointer:coarse)').matches) $('#takePhotoIn').click(); else location.href = 'app.html?diagram=camera'; };
  }

  /* ---- lessons ---- */
  // the whole circuit in the middle, with the same space on every side
  const lessonView = l => ({ ...l.view, fit: .09 });
  let les = CF.lessons[0], step = 0, parts = [], pulled = new Set(), lb = null, lastTick = null;
  const label = (c, v) => c.unit === 'Ω' ? CF.fmtOhms(v) : c.unit === '%' ? Math.round(v * 100) + '%' : v + ' ' + c.unit;
  function apply() { if (!lb) return; lb.setParts(parts.filter(p => !pulled.has(p.id))); }
  function loadLesson(l, s = 0, focus) {
    les = l; step = s; pulled.clear(); parts = l.circuit ? copyParts(l.circuit) : []; apply(); lb?.setView(lessonView(l), true); drawStep(focus);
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
  $('#lBack').onclick = () => { if (step) { step--; drawStep(true); } };
  $('#lNext').onclick = () => {
    if (step < les.steps.length - 1) { step++; drawStep(true); return; }
    if (!me.lessons.includes(les.id)) { me.lessons.push(les.id); save(); }
    const n = CF.lessons[CF.lessons.indexOf(les) + 1];
    if (n) loadLesson(n, 0, true); else toast('That was the last one. The full course picks up from here.', { text: 'Open the course', href: 'course.html' });
  };
  loadLesson(CF.lessons.find(l => !me.lessons.includes(l.id)) || CF.lessons[0]);
  let hov = null;
  mount($('#lessonCanvas'), { parts, view: lessonView(les), interactive: true, bleed: { top: .2, bottom: .2 }, onTick: s => showReads(s), onTurn: () => { lb.refresh(); drawStep(); },
    onHover: h => { const st = les.steps[step]; if (!st.probe || h === hov) return; hov = h; lb?.mark(h ? [CF.net(h)] : st.hi, h ? [h] : []); } },
    b => { lb = b; apply(); b.setView(lessonView(les)); b.mark(les.steps[step].hi || []); });

})(window.CF);
