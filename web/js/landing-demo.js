// Homepage interactions: the switch demo runs the same nodal solver as the editor,
// and the guided-build browser swaps between three real editor captures.
import { solveNetwork, SPECS, LED_COLORS } from './sim.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* ---------------------------------------------------------------- header */
const header = $('#site-head');
if (header) {
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 6);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------- the first LED loop */
// One loop: 9 V battery (1.5 Ω internal) → switch → 330 Ω resistor → red LED → ground.
// Nodes 0..3 are ground, battery +, switch output, and the LED anode. The same
// solver call powers both the hero demo and the worked example below it.
function solveLoop(isClosed) {
  const elements = [
    { id: 'bt1', a: 1, b: 0, G: 1 / SPECS.battery.rInternal, E: SPECS.battery.voltage },
    { id: 'r1', a: 2, b: 3, G: 1 / 330, E: 0 },
    { id: 'd1', a: 3, b: 0, G: 1 / SPECS.led.rs, E: LED_COLORS.red.vf, diode: true },
  ];
  if (isClosed) elements.push({ id: 's1', a: 1, b: 2, G: 1 / SPECS.switch.rOn, E: 0 });
  const result = solveNetwork(4, elements);
  const current = Math.abs(result.current.get('d1') ?? 0);
  const lit = result.on.get('d1') === true && current > 0.00001;
  const ground = result.V[0];
  return {
    closed: isClosed,
    current,
    batteryVoltage: result.V[1] - ground,
    switchVoltage: isClosed ? result.V[1] - result.V[2] : null,
    resistorVoltage: isClosed ? result.V[2] - result.V[3] : 0,
    resistorPower: current * current * 330,
    ledVoltage: lit ? Math.max(0, result.V[3] - ground) : 0,
    ledThreshold: LED_COLORS.red.vf,
    ledSeries: SPECS.led.rs,
    lit,
  };
}

/* ---------------------------------------------------------------- live circuit demo */
const bench = $('#bench-demo');
if (bench) {
  const currentOut = $('#demo-current');
  const voltageOut = $('#demo-voltage');
  const powerOut = $('#demo-power');
  const pctOut = $('#demo-pct');
  const bar = $('#demo-bar');
  const stateOut = $('#demo-state');
  const solverOut = $('#demo-solver');
  const stage = $('#demo-stage');
  const frame = $('#hero-frame');
  const subtitle = $('#demo-subtitle');
  const hint = $('#demo-hint');
  const modeButtons = $$('.bench-mode-btn', bench);
  const toggleButtons = [$('#demo-toggle')].filter(Boolean);
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  let closed = true;
  let frameLoading = false;
  let frameReady = false;
  let pendingClosed = null;
  let cf = null;

  function updateMode(mode) {
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    if (!frameReady) return;
    if (mode === 'sim') hint.textContent = coarsePointer
      ? 'Drag to orbit · Pinch to zoom · Tap S1'
      : 'Drag to orbit · Scroll to zoom · Click S1';
    else hint.textContent = coarsePointer
      ? 'Drag a part to move it · drag empty space to orbit'
      : 'Drag parts to move · R rotate · F flip · Del delete';
  }

  function render() {
    let reading;
    if (frameReady) {
      const live = cf.hero.summary();
      closed = live.closed;
      reading = {
        closed,
        current: live.current,
        resistorPower: live.resistorPower,
        ledVoltage: live.ledVoltage,
        lit: live.ledOn,
        mode: live.mode,
      };
    } else {
      reading = solveLoop(closed);
    }
    const milliamps = reading.current * 1000;
    const brightness = Math.min(100, Math.round((reading.current / SPECS.led.iMax) * 100));
    bench.classList.toggle('is-on', closed);
    bench.classList.toggle('is-off', !closed);

    currentOut.textContent = milliamps.toFixed(2);
    voltageOut.textContent = reading.ledVoltage.toFixed(2);
    powerOut.textContent = (reading.resistorPower * 1000).toFixed(1);
    pctOut.textContent = brightness + '%';
    bar.style.width = brightness + '%';
    stateOut.textContent = closed ? 'ON' : 'OFF';
    solverOut.textContent = reading.lit
      ? `Switch closed · ${milliamps.toFixed(2)} mA · LED on`
      : closed
        ? 'Switch closed · 0.00 mA · LED off'
        : 'Switch open · 0.00 mA · LED off';
    if (frameReady) {
      stage.setAttribute('aria-label', `Interactive 3D first LED circuit. ${closed ? 'Switch closed.' : 'Switch open.'} LED current ${milliamps.toFixed(2)} milliamps. Drag to orbit, scroll to zoom, and click the switch to toggle.`);
      updateMode(reading.mode);
    }

    for (const button of toggleButtons) {
      button.setAttribute('aria-pressed', String(closed));
      button.setAttribute('aria-label', `Slide switch S1. Currently ${closed ? 'closed' : 'open'}, LED ${reading.lit ? 'on' : 'off'}. Click to turn it ${closed ? 'off' : 'on'}.`);
    }
  }

  function loadFrame() {
    if (frameLoading) return;
    frameLoading = true;
    bench.classList.add('is-loading');
    frame.src = 'app.html?embed=hero';
  }

  function connectFrame() {
    if (frameReady) return;
    const win = frame.contentWindow;
    if (!win) return;
    const api = win.circuitdynamix;
    if (!api || !api.hero || !win.document.documentElement.dataset.heroReady) return;
    cf = api;
    frameReady = true;
    bench.classList.add('is-live');
    bench.classList.remove('is-loading');
    stage.setAttribute('aria-busy', 'false');
    frame.removeAttribute('aria-hidden');
    frame.setAttribute('tabindex', '0');
    for (const img of $$('.bench-img', stage)) img.setAttribute('aria-hidden', 'true');
    subtitle.textContent = 'Live 3D · drag to orbit';
    cf.app.onChange(render);
    if (pendingClosed !== null && pendingClosed !== cf.hero.summary().closed) cf.hero.toggle();
    pendingClosed = null;
    render();
  }

  for (const button of toggleButtons) {
    button.addEventListener('click', () => {
      if (frameReady) {
        cf.hero.toggle();
        render();
      } else {
        closed = !closed;
        pendingClosed = closed;
        loadFrame();
        render();
      }
    });
  }

  frame.addEventListener('load', () => {
    if (connectFrame()) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (connectFrame() || tries >= 100) clearInterval(timer);
    }, 150);
  });
  stage.addEventListener('pointerdown', loadFrame, { once: true, passive: true });
  stage.addEventListener('focusin', loadFrame, { once: true });

  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      if (!frameReady) return;
      cf.hero.setSim(button.dataset.mode === 'sim');
      render();
    });
  }
  $('#demo-view-reset').addEventListener('click', () => { if (frameReady) cf.hero.resetView(); });
  $('#demo-reset').addEventListener('click', () => {
    if (frameReady) {
      cf.hero.reset();
      render();
    } else {
      closed = true;
      pendingClosed = null;
      render();
    }
  });
  if ('requestIdleCallback' in window) window.requestIdleCallback(loadFrame, { timeout: 300 });
  else setTimeout(loadFrame, 250);
  render();
}

/* ---------------------------------------------------------------- diagram-reader sequence */
const sequence = $('#diagram-sequence');
if (sequence) {
  const stepNodes = $$('[data-seq-step]', sequence);
  const tracePaths = $$('.trace-overlay path', sequence);
  const status = $('#diagram-status');
  const replay = $('#diagram-replay');
  const labels = {
    1: 'Reading the schematic.',
    2: 'Identified: switches, driver, resistors and display.',
    3: 'Tracing connections from input to display.',
    4: 'Placed on the breadboard.',
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new Set();
  let run = 0;

  // Give every trace its real length so the wire pass can draw it on screen.
  for (const path of tracePaths) {
    const length = path.getTotalLength();
    path.style.strokeDasharray = String(length);
    path.style.strokeDashoffset = String(length);
    path.style.setProperty('--len', String(length));
  }

  function setStep(step) {
    sequence.dataset.step = String(step);
    for (const node of stepNodes) {
      const index = Number(node.dataset.seqStep);
      node.classList.toggle('is-active', index === step);
      node.classList.toggle('is-done', index < step);
      if (index === step) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    }
    status.textContent = labels[step];
  }

  function playSequence() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    const currentRun = ++run;
    sequence.classList.remove('is-done');
    sequence.classList.add('is-playing');
    sequence.removeAttribute('data-step');
    void sequence.offsetWidth; // restart the CSS animations on Replay
    setStep(1);
    const schedule = (fn, ms) => {
      let id;
      id = setTimeout(() => { timers.delete(id); if (run === currentRun) fn(); }, ms);
      timers.add(id);
    };
    schedule(() => setStep(2), 1100);
    schedule(() => setStep(3), 2700);
    schedule(() => setStep(4), 4550);
    schedule(() => {
      sequence.classList.remove('is-playing');
      sequence.classList.add('is-done');
      status.textContent = 'Placed on the breadboard.';
    }, 6000);
  }

  replay?.addEventListener('click', playSequence);

  if (!reduce.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        playSequence();
      }
    }, { threshold: 0.35 });
    observer.observe(sequence);
  } else {
    setStep(4);
    for (const node of stepNodes) node.classList.add('is-done');
    status.textContent = 'Placed on the breadboard.';
  }
}

/* ---------------------------------------------------------------- guided build browser */
const BUILDS = {
  first: {
    title: 'Your first breadboard circuit',
    level: 'Start here',
    minutes: '8 min',
    parts: '5 parts',
    image: 'assets/landing/build-first.webp',
    alt: 'The Circuit Dynamix editor showing a 9 V battery, switch, 330 ohm resistor and red LED on a breadboard.',
    description: 'A 9 V battery, a switch, a 330 Ω resistor and an LED: the whole loop on one breadboard. Follow the guide, then take it apart and rebuild it.',
    learn: 'How breadboard rows and rails connect.',
    tryText: 'Set R1 to 1 kΩ and watch the LED dim.',
    href: 'app.html?tutorial=breadboard-basics',
  },
  and: {
    title: 'An AND gate on the breadboard',
    level: 'Intermediate',
    minutes: '12 min',
    parts: '8 parts',
    image: 'assets/landing/build-and.webp',
    alt: 'The Circuit Dynamix editor showing a 7408 logic chip, a switch box, resistors and an LED on a breadboard.',
    description: 'A 7408 chip, two switches and an LED. Flip through all four input combinations and check the truth table against the light.',
    learn: 'How a 7408 gate decides with two inputs.',
    tryText: 'Leave one input low — the LED should go off.',
    href: 'app.html?tutorial=breadboard-and',
  },
  display: {
    title: 'Wire a 7-segment decoder',
    level: 'Advanced',
    minutes: '18 min',
    parts: '17 parts',
    image: 'assets/landing/build-display.webp',
    alt: 'The Circuit Dynamix editor showing a 74LS47 decoder driving a seven-segment display on a breadboard.',
    description: 'A 74LS47 turns four lever inputs into a digit from 0 to 9. Follow the seven segment lines one at a time, then count in binary.',
    learn: 'How four binary inputs become seven segment signals.',
    tryText: 'Make the display show 5, then 9.',
    href: 'app.html?tutorial=breadboard-display',
  },
};

const tabs = $$('[data-build]');
const panel = $('#build-panel');
if (tabs.length && panel) {
  const title = $('#build-title');
  const meta = $('#build-meta');
  const image = $('#build-image');
  const description = $('#build-desc');
  const openLink = $('#build-link');

  function selectBuild(key, focusTab = false) {
    const build = BUILDS[key];
    if (!build) return;
    for (const tab of tabs) {
      const selected = tab.dataset.build === key;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    }
    panel.setAttribute('aria-labelledby', 'build-tab-' + key);
    title.textContent = build.title;
    meta.textContent = build.level + ' · ' + build.minutes + ' · ' + build.parts;
    image.src = build.image;
    image.alt = build.alt;
    description.textContent = build.description;
    openLink.href = build.href;
    openLink.setAttribute('aria-label', `Open ${build.title} in the editor`);
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectBuild(tab.dataset.build));
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      let next = null;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      selectBuild(tabs[next].dataset.build, true);
    });
  }

  const initial = tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0];
  selectBuild(initial.dataset.build);

  // Warm the other two editor captures once the initial screen is quiet.
  const warm = () => {
    for (const build of Object.values(BUILDS)) {
      const image = new Image();
      image.src = build.image;
    }
  };
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2500 });
  else setTimeout(warm, 1200);
}
