// Arduino sketch editor + live runner panel.
import { ArduinoRuntime, serialLines } from './arduino.js';

const BOARD_NAMES = {
  arduino: 'Arduino Uno', m2560: 'Arduino Mega 2560', nano: 'Arduino Nano', leonardo: 'Arduino Leonardo',
  esp32: 'ESP32 DevKit', esp8266: 'ESP8266 NodeMCU', pico: 'Raspberry Pi Pico',
};
const LOGIC_PINS = [
  ...Array.from({ length: 14 }, (_, i) => `d${i}`),
  ...Array.from({ length: 6 }, (_, i) => `a${i}`),
];

export const SKETCH_EXAMPLES = [
  {
    id: 'blink', name: 'Blink D13',
    code: `// Blink the LED on D13 once a second.
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);   // LED on
  delay(500);
  digitalWrite(LED, LOW);    // LED off
  delay(500);
}
`,
  },
  {
    id: 'button', name: 'Button → LED',
    code: `// Hold a button between D2 and GND to light the LED on D13.
const int BUTTON = 2;
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(BUTTON) == LOW) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
  delay(20);
}
`,
  },
  {
    id: 'fade', name: 'Fade (PWM on D9)',
    code: `// Fade an LED on PWM pin D9 up and down.
const int LED = 9;
int brightness = 0;
int step = 5;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  analogWrite(LED, brightness);
  brightness += step;
  if (brightness <= 0 || brightness >= 255) {
    step = -step;
  }
  delay(25);
}
`,
  },
  {
    id: 'pot', name: 'Potentiometer dimmer',
    code: `// Turn a potentiometer on A0 into a PWM dimmer on D9.
const int POT = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(POT);              // 0..1023
  int duty = map(value, 0, 1023, 0, 255);
  analogWrite(LED, duty);
  Serial.print("A0 = ");
  Serial.print(value);
  Serial.print("   PWM = ");
  Serial.println(duty);
  delay(150);
}
`,
  },
  {
    id: 'traffic', name: 'Traffic light',
    code: `// Red on D12, green on D13: a slow two-light traffic signal.
const int RED = 12;
const int GREEN = 13;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void loop() {
  digitalWrite(RED, HIGH);
  digitalWrite(GREEN, LOW);
  delay(1200);
  digitalWrite(RED, LOW);
  digitalWrite(GREEN, HIGH);
  delay(1200);
}
`,
  },
  {
    id: 'serial', name: 'Serial heartbeat',
    code: `// Print a heartbeat to the Serial monitor twice a second.
unsigned long last = 0;

void setup() {
  Serial.begin(9600);
  Serial.println("CircuitForge serial ready");
}

void loop() {
  if (millis() - last >= 500) {
    last = millis();
    Serial.print("uptime ");
    Serial.print(millis());
    Serial.println(" ms");
  }
  delay(10);
}
`,
  },
];
export const DEFAULT_SKETCH = SKETCH_EXAMPLES[0].code;

export function createCodePanel(app, { isBoard, onToast } = {}) {
  const $ = id => document.getElementById(id);
  const panel = $('code-panel'), editor = $('code-editor'), gutter = $('code-gutter');
  const boardSel = $('code-board'), exampleSel = $('code-examples'), statusEl = $('code-status');
  const pinsEl = $('code-pins'), serialOut = $('serial-out'), runBtn = $('code-run'), stopBtn = $('code-stop');
  const btnCode = $('btn-code');

  let targetId = null, runtime = null, running = false, dirtyPins = false, flushTimer = 0;
  let exampleValue = 'blink';

  if (exampleSel) {
    exampleSel.innerHTML = SKETCH_EXAMPLES.map(e => `<option value="${e.id}">${e.name}</option>`).join('')
      + '<option value="custom">Custom sketch</option>';
  }

  const boards = () => [...app.parts.values()].filter(p => isBoard?.(p.type));
  const targetBoard = () => {
    const b = targetId != null ? app.parts.get(targetId) : null;
    return b && isBoard?.(b.type) ? b : null;
  };
  const boardName = b => BOARD_NAMES[b.type] ?? 'Board';
  const boardPins = b => LOGIC_PINS.filter(pin => Object.prototype.hasOwnProperty.call(b.pins, pin));
  const setStatus = (text, kind = '') => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = `code-status${kind ? ` ${kind}` : ''}`;
  };
  const setRunningUi = on => {
    if (runBtn) {
      runBtn.disabled = on;
      runBtn.classList.toggle('running', on);
      const label = runBtn.querySelector('span');
      if (label) label.textContent = on ? 'Running…' : 'Run sketch';
    }
    if (stopBtn) stopBtn.disabled = !on;
  };

  function updateLineNumbers() {
    if (!gutter || !editor) return;
    const n = editor.value.split('\n').length;
    let s = '';
    for (let i = 1; i <= n; i++) s += i + '\n';
    gutter.textContent = s;
    gutter.scrollTop = editor.scrollTop;
  }

  function updatePins() {
    if (!pinsEl) return;
    const b = targetBoard();
    pinsEl.replaceChildren();
    if (!b) { pinsEl.innerHTML = '<em>none yet</em>'; return; }
    const modes = b.props.modes ?? {}, pwm = b.props.pwm ?? {};
    let count = 0;
    for (const pin of LOGIC_PINS) {
      const m = modes[pin] ?? 'X';
      if (m === 'X') continue;
      const duty = Number.isFinite(pwm[pin]) ? ` ${Math.round(pwm[pin] / 255 * 100)}%` : '';
      const chip = document.createElement('span');
      chip.className = `code-pin ${m === 'H' ? 'hi' : m === 'L' ? 'lo' : 'pull'}${duty ? ' pwm' : ''}`;
      chip.textContent = `${pin.toUpperCase()} ${m === 'P' ? 'PULLUP' : m === 'H' ? 'HIGH' : 'LOW'}${duty}`;
      pinsEl.append(chip);
      count++;
    }
    if (!count) pinsEl.innerHTML = '<em>none yet</em>';
  }

  function refreshBoardSelect() {
    if (!boardSel) return;
    const list = boards();
    boardSel.innerHTML = list.map((b, i) => `<option value="${b.id}">${i + 1} · ${boardName(b)}</option>`).join('');
    if (targetId != null && list.some(b => b.id === targetId)) boardSel.value = String(targetId);
    boardSel.disabled = list.length < 2;
  }

  function setExampleSelect() {
    if (!exampleSel) return;
    exampleSel.value = exampleValue;
  }

  function clearSerial() { if (serialOut) serialOut.textContent = ''; }

  function loadBoard(b, keepExample = false) {
    if (!b) return;
    const saved = typeof b.props.sketch === 'string' && b.props.sketch.trim() ? b.props.sketch : DEFAULT_SKETCH;
    editor.value = saved;
    editor.scrollTop = 0;
    editor.scrollLeft = 0;
    if (!keepExample) {
      const match = SKETCH_EXAMPLES.find(e => e.code === saved);
      exampleValue = match ? match.id : 'custom';
    }
    setExampleSelect();
    updateLineNumbers();
    updatePins();
    const title = $('code-title');
    if (title) title.textContent = `${boardName(b)} sketch`;
  }

  function stopRunning(quiet = false) {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = 0; }
    if (runtime) {
      const old = runtime;
      runtime = null;
      old.stop();
    }
    running = false;
    setRunningUi(false);
    if (!quiet) setStatus('Stopped');
    flushPins();
  }

  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => { flushTimer = 0; flushPins(); }, 0);
  }

  function flushPins() {
    if (!dirtyPins) return;
    dirtyPins = false;
    const b = targetBoard();
    if (!b || !app.parts.has(b.id)) { stopRunning(true); return; }
    app.runSim();
    updatePins();
  }

  function open(boardId) {
    if (app.isReadOnly?.()) { onToast?.('You have view-only access to this circuit.', 'warn'); return; }
    let b = boardId != null ? app.parts.get(boardId) : null;
    if (!b || !isBoard?.(b.type)) {
      const sel = app.getSelection?.();
      b = sel?.kind === 'part' ? app.parts.get(sel.id) : null;
      if (!b || !isBoard(b.type)) b = boards()[0] ?? null;
    }
    if (!b) {
      const id = app.addBoardForCode?.('arduino');
      b = id != null ? app.parts.get(id) : null;
    }
    if (!b) { onToast?.('Add an Arduino board first.', 'warn'); return; }
    if (running || targetId !== b.id) stopRunning(true);
    targetId = b.id;
    panel.classList.remove('hidden');
    btnCode?.classList.add('on');
    document.body.classList.add('code-open');
    refreshBoardSelect();
    loadBoard(b);
    setStatus('Ready');
    clearSerial();
    updatePins();
    setTimeout(() => editor?.focus(), 40);
  }

  function close() {
    stopRunning(true);
    panel.classList.add('hidden');
    btnCode?.classList.remove('on');
    document.body.classList.remove('code-open');
  }

  function toggle() {
    if (panel.classList.contains('hidden')) open(); else close();
  }

  function switchBoard(id) {
    stopRunning(true);
    targetId = id;
    const b = targetBoard();
    if (!b) return;
    refreshBoardSelect();
    loadBoard(b);
    setStatus('Ready');
    clearSerial();
  }

  function editorChanged() {
    updateLineNumbers();
    const b = targetBoard();
    if (!b) return;
    b.props.sketch = editor.value;
    app.saveNow?.();
    const match = SKETCH_EXAMPLES.find(e => e.code === editor.value);
    exampleValue = match ? match.id : 'custom';
    setExampleSelect();
    if (running) setStatus('Edited — press Stop, then Run again to apply', 'warn');
  }

  async function runSketch() {
    const b = targetBoard();
    if (!b) { onToast?.('No Arduino board is selected.', 'warn'); return; }
    if (running) stopRunning(true);
    const code = editor.value;
    b.props.sketch = code;
    app.saveNow?.();
    clearSerial();
    setStatus('Starting…');
    const rt = new ArduinoRuntime({
      boardId: b.id, boardType: b.type, pins: boardPins(b),
      getPinVoltage: (id, pin) => { flushPins(); return app.pinVoltage(id, pin); },
      onModeChange: (id, modes, pwm) => {
        const board = app.parts.get(id);
        if (!board) return;
        board.props.modes = modes;
        if (Object.keys(pwm).length) board.props.pwm = pwm; else delete board.props.pwm;
        dirtyPins = true;
        scheduleFlush();
        if (id === targetId) updatePins();
      },
      onSerial: items => { if (serialOut) { serialOut.textContent = serialLines(items); serialOut.scrollTop = serialOut.scrollHeight; } },
      onStatus: (status, err) => {
        if (runtime !== rt) return;
        if (status === 'running') { running = true; setRunningUi(true); setStatus('Running', 'live'); }
        else if (status === 'error') { running = false; setRunningUi(false); setStatus(err?.message ?? 'Sketch error', 'error'); }
        else if (status === 'done') { running = false; setRunningUi(false); setStatus('Finished'); }
      },
    });
    runtime = rt;
    running = true;
    setRunningUi(true);
    try {
      await rt.run(code);
    } catch (e) {
      if (runtime === rt) {
        runtime = null;
        running = false;
        setRunningUi(false);
        const msg = e?.message ?? String(e);
        setStatus(msg, 'error');
        if (!serialOut?.textContent) clearSerial();
        if (serialOut) serialOut.textContent = `Error: ${msg}`;
        onToast?.(msg, 'warn');
      }
      return;
    }
    if (runtime === rt) {
      running = false;
      setRunningUi(false);
      if (!statusEl?.classList.contains('error')) setStatus('Finished');
    }
  }

  // ---------------------------------------------------------------- events
  editor?.addEventListener('input', editorChanged);
  editor?.addEventListener('scroll', () => { if (gutter) gutter.scrollTop = editor.scrollTop; });
  editor?.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = editor.selectionStart, en = editor.selectionEnd;
      editor.setRangeText('  ', s, en, 'end');
      editorChanged();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runSketch();
    }
  });
  panel?.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  boardSel?.addEventListener('change', () => switchBoard(+boardSel.value));
  exampleSel?.addEventListener('change', () => {
    const ex = SKETCH_EXAMPLES.find(e => e.id === exampleSel.value);
    if (!ex) return;
    exampleValue = ex.id;
    editor.value = ex.code;
    editor.scrollTop = 0;
    editor.scrollLeft = 0;
    stopRunning(true);
    const b = targetBoard();
    if (b) { b.props.sketch = ex.code; app.saveNow?.(); }
    updateLineNumbers();
    clearSerial();
    setStatus('Example loaded — press Run');
    editor.focus();
  });
  runBtn?.addEventListener('click', runSketch);
  stopBtn?.addEventListener('click', () => stopRunning(false));
  $('code-close')?.addEventListener('click', close);
  $('serial-clear')?.addEventListener('click', clearSerial);

  return { open, close, toggle, runSketch, stopRunning, isOpen: () => !panel.classList.contains('hidden'), get targetId() { return targetId; }, get running() { return running; },
    /** the board whose pins a sketch is driving right now, or null */
    get runningId() { return running ? runtime?.boardId ?? null : null; } };
}
