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
  Serial.println("Circuit Dynamix serial ready");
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
  {
    id: 'car-square', name: 'Car: drive a square',
    code: `// The car drives a square by itself. Wired as in the project "Radio-controlled car".
const int LEFT_SPEED = 5, LEFT_A = 7, LEFT_B = 8;
const int RIGHT_SPEED = 6, RIGHT_A = 9, RIGHT_B = 10;

void setup() {
  pinMode(LEFT_SPEED, OUTPUT);
  pinMode(LEFT_A, OUTPUT);
  pinMode(LEFT_B, OUTPUT);
  pinMode(RIGHT_SPEED, OUTPUT);
  pinMode(RIGHT_A, OUTPUT);
  pinMode(RIGHT_B, OUTPUT);
}

// -255 is full speed back, 0 stands still, 255 is full speed ahead
void drive(int left, int right) {
  digitalWrite(LEFT_A, left > 0);
  digitalWrite(LEFT_B, left < 0);
  analogWrite(LEFT_SPEED, abs(left));
  digitalWrite(RIGHT_A, right > 0);
  digitalWrite(RIGHT_B, right < 0);
  analogWrite(RIGHT_SPEED, abs(right));
}

void loop() {
  drive(200, 200);      // ahead
  delay(2000);
  drive(150, -150);     // turn right on the spot
  delay(760);
}
`,
  },
  {
    id: 'drone-hop', name: 'Drone: take off, circle, land',
    code: `// The drone flies by itself. Wired as in the project "Quadcopter drone".
const int REAR_LEFT = 3, REAR_RIGHT = 5, FRONT_RIGHT = 6, FRONT_LEFT = 9;
const int HOVER = 180;                    // this speed just carries the drone

void setup() {
  pinMode(REAR_LEFT, OUTPUT);
  pinMode(REAR_RIGHT, OUTPUT);
  pinMode(FRONT_RIGHT, OUTPUT);
  pinMode(FRONT_LEFT, OUTPUT);

  fly(30, 0, 0, 0);     // take off
  delay(2000);
  fly(0, 20, 0, 12);    // ahead while turning: a circle
  delay(8000);
  fly(-25, 0, 0, 0);    // land
  delay(4000);
  analogWrite(REAR_LEFT, 0);
  analogWrite(REAR_RIGHT, 0);
  analogWrite(FRONT_RIGHT, 0);
  analogWrite(FRONT_LEFT, 0);
}

void fly(int climb, int forward, int right, int turn) {
  int power = HOVER + climb;
  analogWrite(REAR_LEFT, constrain(power + forward + right - turn, 0, 255));
  analogWrite(REAR_RIGHT, constrain(power + forward - right + turn, 0, 255));
  analogWrite(FRONT_RIGHT, constrain(power - forward - right - turn, 0, 255));
  analogWrite(FRONT_LEFT, constrain(power - forward + right + turn, 0, 255));
}

void loop() {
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

  let targetId = null, dirtyPins = false, flushTimer = 0, pinsDrawn = 0;
  // every board can run its own sketch at the same time: board id → { rt, part, items, status, live, auto }
  const runs = new Map();
  const runOf = id => runs.get(id) ?? null, isLive = id => !!runs.get(id)?.live;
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
    showRun(b.id);
  }

  /** the status line, the buttons and the serial monitor of the board whose code is on screen */
  function showRun(id) {
    btnCode?.classList.toggle('live', [...runs.values()].some(r => r.live));
    if (id !== targetId) return;
    const run = runOf(id);
    setRunningUi(!!run?.live);
    setStatus(...(run?.status ?? ['Ready']));
    if (serialOut) { serialOut.textContent = serialLines(run?.items); serialOut.scrollTop = serialOut.scrollHeight; }
  }

  function stopBoard(id) {
    const run = runOf(id);
    if (!run) return;
    run.rt.stop(); app.setTone?.(id, null, null);
    if (run.live) { run.live = false; run.status = ['Stopped']; }
    showRun(id);
  }
  /** stop the sketch on the board that is on screen */
  function stopRunning() { if (targetId != null) stopBoard(targetId); flushPins(); }
  function stopAll(only = () => true) { for (const [id, run] of runs) if (run.live && only(run)) stopBoard(id); flushPins(); }

  /** the board a sketch drives. Undo and redo rebuild the parts, so a board with the same id and sketch goes on running; any other is let go */
  function boardOf(run, id) {
    const now = app.parts.get(id);
    if (now === run.part) return now;
    if (now && now.type === run.part.type && now.props.sketch === run.part.props.sketch) { run.part = now; now.props.modes = { ...run.rt.modes }; dirtyPins = true; return now; }
    run.rt.stop(); run.live = false; runs.delete(id); showRun(id);
    return null;
  }

  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => { flushTimer = 0; flushPins(); }, 0);
  }

  /** solve the circuit with the pins the sketches have changed */
  function flushPins() {
    if (!dirtyPins) return;
    dirtyPins = false;
    app.runSim();
    if (!pinsDrawn && !panel.classList.contains('hidden')) pinsDrawn = setTimeout(() => { pinsDrawn = 0; updatePins(); }, 60);
  }

  /** someone who may only look can read the sketch and run it */
  function lock(on) { if (editor) editor.readOnly = on; if (exampleSel) exampleSel.disabled = on; }

  function open(boardId) {
    if (app.isReadOnly?.() && !boards().length) { onToast?.('There is no Arduino board in this circuit.', 'warn'); return; }
    lock(!!app.isReadOnly?.());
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
    targetId = b.id;
    panel.classList.remove('hidden');
    btnCode?.classList.add('on');
    document.body.classList.add('code-open');
    refreshBoardSelect();
    loadBoard(b);
    setTimeout(() => editor?.focus(), 40);
  }

  // closing the editor leaves the sketch running, the way a real board goes on without the computer
  function close() {
    panel.classList.add('hidden');
    btnCode?.classList.remove('on');
    document.body.classList.remove('code-open');
  }

  function toggle() {
    if (panel.classList.contains('hidden')) open(); else close();
  }

  function switchBoard(id) {
    targetId = id;
    const b = targetBoard();
    if (!b) return;
    refreshBoardSelect();
    loadBoard(b);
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
    if (isLive(b.id)) setStatus('Edited — press Stop, then Run again to apply', 'warn');
  }

  async function runSketch() {
    const b = targetBoard();
    if (!b) { onToast?.('No Arduino board is selected.', 'warn'); return; }
    b.props.sketch = editor.value;
    app.saveNow?.();
    app.simulate?.();                                  // a board without power runs nothing
    await runBoard(b);
  }

  /** run the sketches of all boards that have one and are not running yet (Simulate) */
  function runAll() {
    for (const b of boards()) if (typeof b.props.sketch === 'string' && b.props.sketch.trim() && !isLive(b.id)) runBoard(b, true);
  }

  async function runBoard(b, auto = false) {
    const id = b.id;
    stopBoard(id);
    const run = { part: b, code: b.props.sketch, items: [], live: true, auto, status: ['Starting…'] };
    const mine = () => runs.get(id) === run;
    const rt = run.rt = new ArduinoRuntime({
      boardId: id, boardType: b.type, pins: boardPins(b),
      onScreen: (_, lines, shapes, wired) => { if (mine()) app.showOnScreens?.(id, lines, shapes, wired); },
      getPinVoltage: (_, pin) => { flushPins(); return app.pinVoltage(id, pin); },
      onSync: flushPins,
      attached: (pin, types) => app.attachedTo?.(id, pin, types) ?? [],
      onPixels: (part, colors) => { app.showPixels?.(part, colors); dirtyPins = true; scheduleFlush(); },
      onModeChange: (_, modes, pwm) => {
        const board = mine() && boardOf(run, id);
        if (!board) { rt.stop(); return; }
        board.props.modes = modes;
        if (Object.keys(pwm).length) board.props.pwm = pwm; else delete board.props.pwm;
        dirtyPins = true;
        if (app.everyEdge?.()) app.edgeSim();
        scheduleFlush();
      },
      onTone: (pin, hz) => { if (mine()) app.setTone?.(id, pin, hz); },
      onSerial: items => { run.items = items; if (mine() && id === targetId && serialOut && !panel.classList.contains('hidden')) { serialOut.textContent = serialLines(items); serialOut.scrollTop = serialOut.scrollHeight; } },
      onStatus: (status, err) => {
        if (!mine()) return;
        run.live = status === 'running';
        run.status = status === 'running' ? ['Running', 'live'] : status === 'error' ? [err?.message ?? 'Sketch error', 'error'] : ['Finished'];
        showRun(id);
      },
    });
    runs.set(id, run);
    showRun(id);
    try { await rt.run(run.code); } catch (e) {
      if (!mine()) return;
      const msg = e?.message ?? String(e);
      run.live = false;
      run.status = [msg, 'error'];
      run.items = [{ text: `Error: ${msg}` }];
      showRun(id);
      onToast?.(auto ? `${boardName(b)}: ${msg}` : msg, 'warn');
    }
  }
  // a board that was deleted, or whose circuit was closed, stops
  setInterval(() => { for (const [id, run] of runs) if (run.live) boardOf(run, id); }, 500);

  // ---------------------------------------------------------------- events
  editor?.addEventListener('input', editorChanged);
  editor?.addEventListener('scroll', () => { if (gutter) gutter.scrollTop = editor.scrollTop; });
  editor?.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !editor.readOnly) {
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
    stopRunning();
    const b = targetBoard();
    if (b) { b.props.sketch = ex.code; app.saveNow?.(); }
    updateLineNumbers();
    clearSerial();
    setStatus('Example loaded — press Run');
    editor.focus();
  });
  runBtn?.addEventListener('click', runSketch);
  stopBtn?.addEventListener('click', () => stopRunning());
  $('code-close')?.addEventListener('click', close);
  $('serial-clear')?.addEventListener('click', () => { const run = runOf(targetId); if (run) { run.items = []; run.rt.serial = []; run.rt.text = ''; } clearSerial(); });
  // what is typed here reaches Serial.read() in the sketch, with the line ending the Arduino monitor adds
  $('serial-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const box = $('serial-in');
    if (!isLive(targetId)) { onToast?.('Run the sketch first, then send it a message.', 'warn'); return; }
    runOf(targetId).rt.receive(box.value + '\n');
    box.value = '';
  });

  return { open, close, toggle, lock, runSketch, stopRunning, runAll,
    /** stop the sketches that Simulate started */
    stopAuto: () => stopAll(r => r.auto), stopAll, isOpen: () => !panel.classList.contains('hidden'), get targetId() { return targetId; }, get running() { return isLive(targetId); },
    /** the boards whose pins a sketch is driving right now */
    get runningIds() { return [...runs].filter(([, r]) => r.live).map(([id]) => id); } };
}
