import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { newFlow, beadCount, stepFlows, beadSize } from './flow.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SPECS, LED_COLORS, solveNetwork, resistorBands, BAND_HEX, GOLD_HEX, fmtOhms, CHIPS, CHIP_TITLES } from './sim.js';
import { autobuild, SAMPLE_7SEG } from './autobuild.js';
import { tidyWires } from './rewire.js';
import { createSession } from './platform/session.js';
import { createShell } from './platform/shell.js';
import { readCircuitFile } from './platform/circuit.js';
import { cornerPicker, findPage, looksLikePhoto, scan, toCanvas } from './photo-scan.js';
import { createSchematicView } from './schematic/view.js';
import { initGeom } from './schematic/geom.js';
import { startI18n } from './i18n.js';
import { TUTORIALS } from './tutorials.js';
import { TUTORIAL_TEXT } from './tutorial-text.js';
import { createCodePanel } from './code-panel.js';
import { createAnimate } from './animate.js';
import { createPeers } from './peers.js';
import { createComments } from './comments.js';

startI18n();

// =================================================================== constants
const TYPES = ['breadboard', 'arduino', 'battery', 'supply', 'isource', 'led', 'resistor', 'switch', 'dipswitch', 'dipswitch8', 'pushbutton', 'pot', 'capacitor', 'ceramic', 'inductor', 'diode', 'zener', 'schottky', 'fuse', 'ldr', 'thermistor', 'buzzer', 'npn', 'pnp', 'mosfet', 'motor', 'servo', 'ic14', 'ic16', 'crystal', 'regulator', 'lm317', 'lm358', 'rgbled', 'pir', 'ir', 'sound', 'soil', 'toggle', 'relay', 'hall', 'captouch', 'mq2', 'irled', 'photodiode', 'abuzzer', 'vibmotor', 'solenoid', 'keypad44', 'rotary', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico', 'atmega328p', 'miniboard', 'halfboard', 'solderboard', 'perfboard', 'protoboard', 'bbps', 'jumpers', 'transformer', 'timer555', 'dff7474', 'adder7483', 'l293d', 'l298n', 'hcsr04', 'dht11', 'bmp280', 'ds18b20', 'rotaryencoder', 'joystick', 'rfid', 'hcsr501', 'hc05', 'nrf24', 'ds3231', 'microsd', 'lcd1602', 'lcd2004', 'oled096', 'oled130', 'tft24', 'tft35', 'nokia5110', 'epaper', 'seg4', 'matrix8x8', 'stepper', 'bldc', 'neopixel', 'aabattery', 'usbpower', 'barreljack', 'sevenseg'];
const ARDUINO_LOGIC_PINS = [...Array.from({ length: 14 }, (_, i) => `d${i}`), ...Array.from({ length: 6 }, (_, i) => `a${i}`)];
const INFO = {
  breadboard: { name: 'Breadboard', spec: 'Full size · 60 columns · power rails' },
  arduino: { name: 'Arduino Uno', spec: '5 V logic · click pins to set HIGH/LOW' },
  battery: { name: '9V Battery', spec: '9 volts' },
  led: { name: 'LED', spec: '5 mm · pick a color' },
  resistor: { name: 'Resistor', spec: 'Limits current · 330 Ω' },
  switch: { name: 'Slide Switch', spec: 'Click it to slide the knob' },
  dipswitch: { name: 'Switch Box', spec: '4 on/off switches (DIP) · click a lever' },
  dipswitch8: { name: 'Long Switch Box', spec: '8 on/off switches (DIP) · click a lever' },
  supply: { name: 'Power Supply', spec: 'Adjustable · 5 V for logic chips' },
  ic14: { name: 'Logic Chip', spec: '7400 series gates · 14 pins' },
  ic16: { name: '74LS47 Decoder', spec: 'Drives a 7-segment display' },
  sevenseg: { name: '7-Segment Display', spec: 'Shows a digit · 10 pins' },
  isource: { name: 'Current Source', spec: 'Pushes a set current · out of +' },
  pushbutton: { name: 'Pushbutton', spec: 'Hold it down to connect' },
  pot: { name: 'Potentiometer', spec: '10 kΩ · turn it with the slider' },
  capacitor: { name: 'Capacitor', spec: 'Stores charge · 100 µF' },
  diode: { name: 'Diode', spec: 'One-way valve · 1N4001' },
  buzzer: { name: 'Piezo Buzzer', spec: 'Beeps when powered' },
  npn: { name: 'NPN Transistor', spec: '2N2222 · a small base current switches a big one' },
  pnp: { name: 'PNP Transistor', spec: '2N3906 · switches the + side' },
  motor: { name: 'DC Motor', spec: 'Spins when current flows · swap the leads to reverse it' },
  servo: { name: 'Micro Servo', spec: 'Horn turns to follow the signal pin' },
  ceramic: { name: 'Ceramic Capacitor', spec: 'Small non-polarised cap · 100 nF' },
  inductor: { name: 'Inductor', spec: 'Coil of wire · 10 mH' },
  zener: { name: 'Zener Diode', spec: 'Clamps in reverse · 5.1 V' },
  schottky: { name: 'Schottky Diode', spec: 'Low 0.3 V forward drop' },
  fuse: { name: 'Fuse', spec: 'Melts open above its rating · 0.5 A' },
  ldr: { name: 'Photoresistor (LDR)', spec: 'Resistance falls in light' },
  thermistor: { name: 'Thermistor', spec: 'NTC · resistance falls when hot' },
  mosfet: { name: 'N-Channel MOSFET', spec: 'Gate above 2 V switches drain to source' },
  crystal: { name: 'Crystal Oscillator', spec: 'Quartz resonator · 16 MHz' },
  regulator: { name: '7805 Regulator', spec: 'Holds the output at 5 V' },
  lm317: { name: 'LM317 Regulator', spec: 'Adjustable voltage · pick the output' },
  lm358: { name: 'LM358 Op-Amp', spec: 'Dual operational amplifier · 8 pins' },
  rgbled: { name: 'RGB LED', spec: 'Red, green and blue in one lens · 4 legs' },
  pir: { name: 'PIR Motion Sensor', spec: 'Output goes HIGH when it sees motion' },
  ir: { name: 'IR Obstacle Sensor', spec: 'Output goes LOW when something is close' },
  sound: { name: 'Sound Sensor', spec: 'Analog output follows loudness' },
  soil: { name: 'Soil Moisture Sensor', spec: 'Analog output follows moisture' },
  toggle: { name: 'Toggle Switch', spec: 'SPDT lever · click it to flip' },
  relay: { name: 'Relay Module', spec: 'Coil switches a separate contact · 6 pins' },
  hall: { name: 'Hall Effect Sensor', spec: 'Output goes LOW near a magnet' },
  captouch: { name: 'Capacitive Touch Sensor', spec: 'Output goes HIGH when touched' },
  mq2: { name: 'MQ-2 Gas Sensor', spec: 'Analog + digital outputs follow gas' },
  irled: { name: 'Infrared LED', spec: 'Emits invisible IR light · 1.2 V drop' },
  photodiode: { name: 'Photodiode', spec: 'Makes current when light falls on it' },
  abuzzer: { name: 'Active Buzzer', spec: 'Built-in oscillator · steady beep from DC' },
  vibmotor: { name: 'Vibration Motor', spec: 'Coin motor with an off-centre weight' },
  solenoid: { name: 'Solenoid', spec: 'Electromagnet coil pulls its plunger in' },
  keypad44: { name: '4×4 Keypad', spec: 'Membrane keypad · 4 rows and 4 columns' },
  rotary: { name: 'Rotary Switch', spec: '4-position selector · 5 pins' },
  m2560: { name: 'Arduino Mega 2560', spec: 'Big board · many pins · 5 V logic' },
  nano: { name: 'Arduino Nano', spec: 'Tiny breadboard board · 5 V logic' },
  leonardo: { name: 'Arduino Leonardo', spec: 'ATmega32U4 board · 5 V logic' },
  esp32: { name: 'ESP32 DevKit', spec: 'Wi-Fi + Bluetooth board · 3.3 V logic' },
  esp8266: { name: 'ESP8266 NodeMCU', spec: 'Wi-Fi board · 3.3 V logic' },
  pico: { name: 'Raspberry Pi Pico', spec: 'RP2040 board · 3.3 V logic' },
  atmega328p: { name: 'ATmega328P', spec: 'The chip inside an Uno · 28-pin DIP' },
  miniboard: { name: 'Mini Breadboard', spec: '170 points · 17 columns' },
  halfboard: { name: 'Half-Size Breadboard', spec: '400 points · 30 columns + rails' },
  solderboard: { name: 'Solderable Breadboard', spec: 'Solder-pad prototyping board' },
  perfboard: { name: 'Perfboard', spec: 'Isolated pad prototyping board' },
  protoboard: { name: 'PCB Prototype Board', spec: 'Blue prototype PCB · blank pads' },
  bbps: { name: 'Breadboard Power Supply', spec: 'Plugs into rails · 5 V and 3.3 V outputs' },
  wire: { name: 'Jumper Wire', spec: 'One flexible wire · pick a color, bend with joints' },
  jumpers: { name: 'Jumper Wire Set', spec: 'Legacy 4-wire pack · still opens in old saves' },
  transformer: { name: 'Transformer', spec: 'Two isolated windings · AC only' },
  timer555: { name: '555 Timer IC', spec: '8-pin timer · threshold and trigger' },
  dff7474: { name: '7474 D Flip-Flop', spec: 'Dual D-type flip-flop · 14 pins' },
  adder7483: { name: '7483 4-Bit Adder', spec: 'Adds two 4-bit numbers · 16 pins' },
  l293d: { name: 'L293D Motor Driver', spec: 'Dual H-bridge · 16 pins' },
  l298n: { name: 'L298N Motor Driver', spec: 'Dual H-bridge module · 12 pins' },
  hcsr04: { name: 'HC-SR04 Ultrasonic', spec: 'Distance sensor · TRIG in, ECHO out' },
  dht11: { name: 'DHT11 Temp & Humidity', spec: 'Temperature and humidity sensor' },
  bmp280: { name: 'BMP280 Pressure', spec: 'Barometric pressure sensor' },
  ds18b20: { name: 'DS18B20 Temperature', spec: 'Digital thermometer · 3 legs' },
  rotaryencoder: { name: 'Rotary Encoder', spec: 'Quadrature knob with push switch' },
  joystick: { name: 'Joystick Module', spec: 'Two analog axes + push switch' },
  rfid: { name: 'RFID RC522 Module', spec: '13.56 MHz card reader · SPI' },
  hcsr501: { name: 'HC-SR501 Motion Sensor', spec: 'PIR motion module · output HIGH on motion' },
  hc05: { name: 'HC-05 Bluetooth', spec: 'Serial Bluetooth module' },
  nrf24: { name: 'NRF24L01 Radio', spec: '2.4 GHz SPI radio module' },
  ds3231: { name: 'DS3231 RTC', spec: 'Real-time clock with backup cell' },
  microsd: { name: 'MicroSD Card Module', spec: 'SPI card reader/writer' },
  lcd1602: { name: '16×2 LCD Display', spec: 'Two lines of 16 characters' },
  lcd2004: { name: '20×4 LCD Display', spec: 'Four lines of 20 characters' },
  oled096: { name: '0.96" OLED Display', spec: '128×64 monochrome OLED' },
  oled130: { name: '1.3" OLED Display', spec: '128×64 larger OLED' },
  tft24: { name: '2.4" TFT LCD', spec: 'Colour screen module' },
  tft35: { name: '3.5" TFT Touchscreen', spec: 'Large colour touch screen' },
  seg4: { name: '4-Digit 7-Segment', spec: 'Four digits · 12 pins' },
  matrix8x8: { name: '8×8 LED Matrix', spec: '64 LEDs · 8 row + 8 column pins' },
  nokia5110: { name: 'Nokia 5110 LCD', spec: '84×48 monochrome LCD' },
  epaper: { name: 'E-Paper Display', spec: 'Low-power electronic paper' },
  stepper: { name: 'Stepper Motor', spec: 'Unipolar 5-wire · 4 phase coils' },
  bldc: { name: 'Brushless Motor', spec: '3-phase outrunner · needs an ESC' },
  neopixel: { name: 'NeoPixel Strip', spec: '8 addressable RGB LEDs · 3 pins' },
  aabattery: { name: 'AA Battery Holder', spec: '2 × AA cells · 3 V' },
  usbpower: { name: 'USB Power Supply', spec: '5 V USB wall adapter' },
  barreljack: { name: 'DC Barrel Jack', spec: '2-terminal DC power input' },
};
const LEGGED = new Set(['atmega328p', 'nano', 'esp32', 'esp8266', 'pico', 'led', 'resistor', 'switch', 'dipswitch', 'dipswitch8', 'ic14', 'ic16', 'sevenseg', 'pushbutton', 'pot', 'capacitor', 'ceramic', 'inductor', 'diode', 'zener', 'schottky', 'fuse', 'ldr', 'thermistor', 'buzzer', 'npn', 'pnp', 'mosfet', 'motor', 'servo', 'crystal', 'regulator', 'lm317', 'lm358', 'rgbled', 'pir', 'ir', 'sound', 'soil', 'toggle', 'relay', 'hall', 'captouch', 'mq2', 'irled', 'photodiode', 'abuzzer', 'vibmotor', 'solenoid', 'keypad44', 'rotary', 'jumpers', 'bbps', 'transformer', 'timer555', 'dff7474', 'adder7483', 'l293d', 'l298n', 'hcsr04', 'dht11', 'bmp280', 'ds18b20', 'rotaryencoder', 'joystick', 'rfid', 'hcsr501', 'hc05', 'nrf24', 'ds3231', 'microsd', 'lcd1602', 'lcd2004', 'oled096', 'oled130', 'tft24', 'tft35', 'nokia5110', 'epaper', 'seg4', 'matrix8x8', 'stepper', 'bldc', 'neopixel', 'aabattery', 'usbpower', 'barreljack']);
// chips and small boards that straddle the middle of a breadboard
const PLUGS = new Set(['timer555', 'ic14', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'atmega328p', 'nano', 'esp32', 'esp8266', 'pico']);
// drawn with legs a little off the holes: [stretch along the legs, stretch across them] puts every leg one hole apart and on a row
const HOLE_FIT = {
  nano: [11 / 10, 1.5 / 1.7], pico: [11 / 16, 2.5 / 2.8], esp32: [11 / 18.5, 2.5 / 4.1], esp8266: [11 / 18, 2.5 / 3.8],
  timer555: [1, 1.5 / 1.35], atmega328p: [1, 1.5 / 1.65],
};
const LEG_LENGTH = 0.42;                                       // how far these legs reach below the part
// the Components panel, grouped and ordered like a real parts catalogue
const PART_GROUPS = [
  ['Development boards', ['arduino', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico', 'atmega328p']],
  ['Breadboards', ['breadboard', 'halfboard', 'miniboard', 'solderboard', 'perfboard', 'protoboard', 'bbps', 'wire']],
  ['Passives', ['resistor', 'pot', 'capacitor', 'ceramic', 'inductor', 'transformer', 'crystal']],
  ['Diodes, LEDs & fuses', ['led', 'rgbled', 'irled', 'photodiode', 'diode', 'zener', 'schottky', 'fuse']],
  ['Sensors', ['ldr', 'thermistor', 'pir', 'hcsr501', 'ir', 'sound', 'soil', 'hall', 'mq2', 'hcsr04', 'dht11', 'ds18b20', 'bmp280', 'rotaryencoder', 'joystick', 'rfid']],
  ['Transistors', ['npn', 'pnp', 'mosfet']],
  ['Logic & analog ICs', ['timer555', 'ic14', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358']],
  ['Displays', ['sevenseg', 'seg4', 'matrix8x8', 'lcd1602', 'lcd2004', 'oled096', 'oled130', 'tft24', 'tft35', 'nokia5110', 'epaper']],
  ['Switches & inputs', ['switch', 'toggle', 'rotary', 'dipswitch', 'dipswitch8', 'pushbutton', 'captouch', 'keypad44']],
  ['Motors & outputs', ['motor', 'servo', 'stepper', 'bldc', 'vibmotor', 'solenoid', 'buzzer', 'abuzzer', 'relay', 'neopixel', 'l298n']],
  ['Power', ['battery', 'aabattery', 'usbpower', 'supply', 'isource', 'bbps', 'barreljack', 'regulator', 'lm317']],
  ['Communication & storage', ['hc05', 'nrf24', 'ds3231', 'microsd']],
];
const DIP_LEVERS = { dipswitch: 4, dipswitch8: 8 };          // switches per box, and half of its pins
const isDip = t => t in DIP_LEVERS;
const isTransistor = t => t === 'npn' || t === 'pnp';
const SOURCES = new Set(['battery', 'aabattery', 'usbpower', 'supply', 'isource']);
const SEGS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
const GATE_CHIPS = ['7400', '7402', '7404', '7408', '7432', '7486'];
const SUPPLY_VOLTS = [3.3, 5, 6, 9, 12, 20, 24];
const ISOURCE_AMPS = [0.001, 0.01, 0.02, 0.1, 0.5, 1, 2, 4];
const CAP_VALUES = [1, 10, 100, 470, 1000];
const POT_VALUES = [1000, 10000, 100000];
// lit segments -> the character a 7-segment display shows
const SEG_CHARS = { abcdef: '0', bc: '1', abdeg: '2', abcdg: '3', bcfg: '4', acdfg: '5', acdefg: '6', cdefg: '6', abc: '7',
  abcdefg: '8', abcfg: '9', abcdfg: '9', abcefg: 'A', cdefg_: 'b', adef: 'C', bcdeg: 'd', adefg: 'E', aefg: 'F', deg: 'c', cdg: 'u' };
const RES_VALUES = [10, 100, 220, 330, 470, 1000, 2200, 4700, 10000];
const OHM_UNITS = [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6], ['GΩ', 1e9]];
const OHMS_MIN = 0.1, OHMS_MAX = 1e10;
const WIRE_COLORS = ['#2e9e44', '#e53935', '#222222', '#1e6fd9', '#f0b400', '#ff7f00', '#8e44ad', '#f5f5f5', '#8d6e63', '#00acc1', '#e91e63', '#7cb342'];
const WIRE_COLOR_NAMES = {
  '#2e9e44': 'Green', '#e53935': 'Red', '#222222': 'Black', '#1e6fd9': 'Blue', '#f0b400': 'Yellow',
  '#ff7f00': 'Orange', '#8e44ad': 'Purple', '#f5f5f5': 'White', '#8d6e63': 'Brown', '#00acc1': 'Teal',
  '#e91e63': 'Pink', '#7cb342': 'Lime',
};
const PIN_LABEL = {
  anode: 'Anode (+) · the bent, longer leg', cathode: 'Cathode (−) · flat side of the rim',
  g: 'Gate', d: 'Drain', s: 'Source', in: 'Input', out: 'Output', adj: 'Adjust (reference)',
  r: 'Resistor lead', k: 'Cathode (−) · flat side of the rim',
  p1: 'Resistor lead', p2: 'Resistor lead',
  left: 'Left pin', common: 'Common (middle) pin', right: 'Right pin',
  pos: '+ terminal', neg: '− terminal',
  com: 'Common pin', com2: 'Common pin (2nd)', dp: 'Decimal point',
  '1a': 'Side 1 (joined to the leg across from it)', '1b': 'Side 1 (joined to the leg across from it)',
  '2a': 'Side 2 (joined to the leg across from it)', '2b': 'Side 2 (joined to the leg across from it)',
  end1: 'End 1', wiper: 'Wiper (middle)', end2: 'End 2',
  e: 'Emitter', b: 'Base', c: 'Collector',
  gnd: 'Ground (brown lead)', vcc: 'Power +5 V (red lead)', sig: 'Signal (orange lead)',
};
const TIMER555_PINS = { 1: 'GND', 2: 'TRIG (trigger, active low)', 3: 'OUT (output)', 4: 'RESET (active low)', 5: 'CTRL (control voltage)', 6: 'THRESH (threshold)', 7: 'DISCH (discharge, open collector)', 8: 'VCC (+5 V)' };
const DFF7474_PINS = { 1: '1CLR (clear, active low)', 2: '1D (data)', 3: '1CLK (clock)', 4: '1PRE (preset, active low)', 5: '1Q (output)', 6: '1Q̄ (inverted output)', 7: 'GND', 8: '2Q̄ (inverted output)', 9: '2Q (output)', 10: '2PRE (preset, active low)', 11: '2CLK (clock)', 12: '2D (data)', 13: '2CLR (clear, active low)', 14: 'VCC (+5 V)' };
const ADDER7483_PINS = { 1: 'S2 (sum, 2s)', 2: 'B2 (input, 2s)', 3: 'A2 (input, 2s)', 4: 'S1 (sum, 1s)', 5: 'A1 (input, 1s)', 6: 'B1 (input, 1s)', 7: 'C0 (carry in)', 8: 'GND', 9: 'C4 (carry out)', 10: 'S4 (sum, 8s)', 11: 'B4 (input, 8s)', 12: 'A4 (input, 8s)', 13: 'S3 (sum, 4s)', 14: 'A3 (input, 4s)', 15: 'B3 (input, 4s)', 16: 'VCC (+5 V)' };
const L293D_PINS = { 1: '1,2EN (enable channel 1)', 2: '1A (input channel 1)', 3: '1Y (output channel 1)', 4: 'GND', 5: 'GND', 6: '2Y (output channel 2)', 7: '2A (input channel 2)', 8: 'VCC2 (motor supply)', 9: '3,4EN (enable channel 2)', 10: '3A (input channel 3)', 11: '3Y (output channel 3)', 12: 'GND', 13: 'GND', 14: '4Y (output channel 4)', 15: '4A (input channel 4)', 16: 'VCC1 (logic supply, +5 V)' };
const L298N_PINS = { vcc: 'Motor supply (+12 V)', gnd: 'Ground', ena: 'ENA (enable A)', in1: 'IN1 (motor A input 1)', in2: 'IN2 (motor A input 2)', enb: 'ENB (enable B)', in3: 'IN3 (motor B input 1)', in4: 'IN4 (motor B input 2)', out1: 'OUT1 (motor A terminal 1)', out2: 'OUT2 (motor A terminal 2)', out3: 'OUT3 (motor B terminal 1)', out4: 'OUT4 (motor B terminal 2)' };
const BOARD_TYPES = new Set(['arduino', 'm2560', 'nano', 'leonardo', 'esp32', 'esp8266', 'pico']);
const isBoard = t => BOARD_TYPES.has(t);
const isBreadboardType = t => t === 'breadboard' || t === 'miniboard' || t === 'halfboard';
const LM358_PINS = { 1: 'OUT1', 2: 'IN1−', 3: 'IN1+', 4: 'V− (ground)', 5: 'IN2+', 6: 'IN2−', 7: 'OUT2', 8: 'V+ (supply)' };
function pinLabel(part, pin) {
  if (part.type === 'lm358') return `Pin ${pin} · ${LM358_PINS[pin] ?? ''}`;
  if (isBoard(part.type)) {
    if (/^[da]\d+$/.test(pin)) return `${pin.toUpperCase()} · digital/analog pin`;
    return { '5v': '5 V output', '3v3': '3.3 V output', gnd: 'Ground', vin: 'VIN · power in' }[pin] ?? pin;
  }
  if (part.type === 'ic14' || part.type === 'ic16') return `Pin ${pin} · ${CHIPS[part.props.chip]?.pinNames[pin] ?? ''}`;
  if (part.type === 'jumpers') return `Jumper ${pin.slice(1)} · ${pin[0] === 'l' ? 'left' : 'right'} end (joined to the other end)`;
  if (part.type === 'motor') return pin === 'pos' ? 'Terminal A (current in here spins it anticlockwise, seen from above)' : 'Terminal B';
  if (part.type === 'rgbled') return { r: 'Red anode (+)', g: 'Green anode (+)', b: 'Blue anode (+)', k: 'Common cathode (−) · longest leg' }[pin] ?? pin;
  if (part.type === 'keypad44') return /^r[1-4]$/.test(pin) ? `Row ${pin[1]}` : `Column ${pin[1]}`;
  if (part.type === 'rotary') return pin === 'common' ? 'Common pin' : `Position ${pin}`;
  if (part.type === 'timer555') return TIMER555_PINS[pin] ?? pin;
  if (part.type === 'dff7474') return DFF7474_PINS[pin] ?? pin;
  if (part.type === 'adder7483') return ADDER7483_PINS[pin] ?? pin;
  if (part.type === 'l293d') return L293D_PINS[pin] ?? pin;
  if (part.type === 'l298n') return L298N_PINS[pin] ?? pin;
  if (part.type === 'seg4') return /^d[1-4]$/.test(pin) ? `Digit ${pin[1]} common` : pin === 'dp' ? 'Decimal point' : `Segment ${pin}`;
  if (part.type === 'matrix8x8') return pin[0] === 'r' ? `Row ${pin[1]}` : `Column ${pin[1]}`;
  if (part.type === 'atmega328p') return pin === '7' ? 'VCC (+5 V)' : pin === '8' || pin === '22' ? 'GND' : `Port pin ${pin}`;
  if (part.type === 'miniboard' || part.type === 'halfboard') return pin;
  if (part.type === 'stepper') return pin === 'common' ? 'Common (red wire, +)' : `Phase ${pin.toUpperCase()} coil`;
  if (isTransistor(part.type)) return `${PIN_LABEL[pin]} · ${part.type === 'npn' ? 'NPN' : 'PNP'} (flat face towards you, left to right: E, B, C)`;
  if (isDip(part.type)) { const n = DIP_LEVERS[part.type]; const k = +pin <= n ? +pin : 2 * n + 1 - +pin; return `Pin ${pin} · switch ${k}${dipName(part, k - 1)}`; }
  if (part.type === 'sevenseg') {
    if (pin.startsWith('com')) return `Common ${part.props.common} (${pin === 'com' ? 'pin 3' : 'pin 8'})`;
    if (pin === 'dp') return 'Decimal point';
    return `Segment ${pin}`;
  }
  if (part.type === 'capacitor' || part.type === 'buzzer') return pin === 'pos' ? '+ leg (longer)' : '− leg' + (part.type === 'capacitor' ? ' (stripe side)' : '');
  if (part.type === 'diode') return pin === 'anode' ? 'Anode (+)' : 'Cathode (−) · silver band';
  return PIN_LABEL[pin] ?? pin;
}
const partTitle = p => `${INFO[p.type].name}${p.props.label ? ` ${p.props.label.split(' ')[0]}` : ''}`;
const STORAGE_KEY = 'circuitforge3d.v2';
const EMBED_KIND = new URLSearchParams(location.search).get('embed') || '';
const EMBED_MODE = EMBED_KIND === 'hero';
const SNAPSHOT_MODE = EMBED_KIND === 'snapshot';
const EMBED_ANY = EMBED_MODE || SNAPSHOT_MODE;
if (EMBED_KIND) document.documentElement.classList.add(`embed-${EMBED_KIND}`);
const UP = new THREE.Vector3(0, 1, 0);

// =================================================================== renderer / scene
const host = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: SNAPSHOT_MODE });
renderer.setPixelRatio(SNAPSHOT_MODE ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'labels';
host.appendChild(labelRenderer.domElement);

const BG_DAY = new THREE.Color(EMBED_ANY ? 0x9eafb7 : 0xcfb893);
const BG_NIGHT = new THREE.Color(0x0c1018);
// the flat view is a shade deeper so the pale part drawings read clearly
const FLAT_BG_DAY = new THREE.Color(EMBED_ANY ? 0x5d6a76 : 0xa58a63);
const FLAT_BG_NIGHT = new THREE.Color(0x20262e);
const scene = new THREE.Scene();
scene.background = BG_DAY.clone();

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 1000);
const HOME = { pos: new THREE.Vector3(-14, 72, 88), target: new THREE.Vector3(-18, 3, 0) };   // the whole full-size board
camera.position.copy(HOME.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.maxPolarAngle = 1.45;
controls.minDistance = 8;
controls.maxDistance = 440;
// left picks things and slides the view (pointerdown decides which), right turns it and so does holding the wheel; rolling the wheel zooms
const MOUSE_3D = { LEFT: null, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
const MOUSE_FLAT = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };   // seen from above there is nothing to turn
controls.mouseButtons = { ...MOUSE_3D };
controls.rotateSpeed = -1;   // orbit follows the mouse: drag right -> camera right, drag up -> camera up
// turning sideways goes with the hand, like spinning a turntable: grab the lower half of the screen and the near
// side of the bench follows the mouse, grab the upper half and the far side does, which is the opposite turn.
// Which half counts is settled when the button goes down, so crossing the middle mid-drag does not jerk the view.
let turnFromTop = false;
const baseRotateLeft = controls._rotateLeft.bind(controls);
controls._rotateLeft = angle => baseRotateLeft(turnFromTop ? angle : -angle);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const hemi = new THREE.HemisphereLight(0xe7f1f5, 0x667a82, 0.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3df, 2.0);
sun.position.set(30, 60, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 5, far: 200 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.03;
scene.add(sun);

const LIGHT_DAY = { hemi: 0.65, sun: 2.0, env: 0.38, bg: 0, lamp: 0, rim: 0 };
const LIGHT_NIGHT = { hemi: 0.25, sun: 0.32, env: 0.15, bg: 1, lamp: 0, rim: 0 };
const lightNow = { ...LIGHT_DAY };
let night = false;

// a warm work lamp overhead and a cool rim fill, so the dark room is lit from
// above instead of being one flat dim square
const workLamp = new THREE.PointLight(0xffe9c4, 0, 0, 2.3);
workLamp.position.set(-8, 44, -2);
scene.add(workLamp);
const rimLamp = new THREE.PointLight(0xbcd4ff, 0, 0, 1.8);
rimLamp.position.set(30, 36, 26);
scene.add(rimLamp);

// The table: light oak boards, with a grid for those who switch it on. Pages that embed the bench keep the blue-grey one.
/** two boards of soft wood grain, side by side; every streak ends where it began, so the tiles join up */
function woodGrain(g) {
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, wave = Math.PI * 2 / 1024;
  g.save();
  g.fillStyle = 'rgba(255,238,205,.10)'; g.fillRect(0, 0, 1024, 512);
  for (let board = 0; board < 2; board++) {
    g.save();
    g.beginPath(); g.rect(0, board * 512, 1024, 512); g.clip();
    const p1 = rnd() * 6, p2 = rnd() * 6;
    for (let i = 0; i < 150; i++) {
      const y = board * 512 + rnd() * 512, sway = 5 + 9 * Math.sin((y - board * 512) / 512 * Math.PI);
      g.strokeStyle = rnd() < 0.7 ? `rgba(98,66,28,${0.05 + rnd() * 0.12})` : `rgba(255,240,212,${0.05 + rnd() * 0.12})`;
      g.lineWidth = 0.8 + rnd() * 2.6;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + sway * Math.sin(x * wave + p1) + sway * 0.4 * Math.sin(2 * x * wave + p2));
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}
const GRID_KEY = 'circuitforge3d.grid';
let showGrid = localStorage.getItem(GRID_KEY) === '1';
function workplaneTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = EMBED_ANY ? '#8a9ca4' : '#bfa27a';
  g.fillRect(0, 0, 1024, 1024);
  if (!EMBED_ANY) woodGrain(g);
  const cells = 10, step = 1024 / cells;
  for (let i = 0; (EMBED_ANY || showGrid) && i <= cells; i++) {
    const major = i % 5 === 0;
    g.strokeStyle = EMBED_ANY ? (major ? '#63777f' : '#7c9098') : (major ? '#84683f' : '#a18660');
    g.lineWidth = major ? 3 : 2;
    g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, 1024); g.stroke();
    g.beginPath(); g.moveTo(0, i * step); g.lineTo(1024, i * step); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(12, 12);                         // 480 units / 12 = 40 units per tile, 4 per cell
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(480, 480),
  new THREE.MeshStandardMaterial({ map: workplaneTexture(), roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// the Animate screen swaps the grid for one plain colour, floor and background alike, with only the shadows on it
const STAGE_COLOR = new THREE.Color(0xffc928).multiplyScalar(1.1);     // the tone mapping takes it back down to the site's yellow
const SNAPSHOT_COLOR = new THREE.Color(0xe3e6e5);                      // gallery pictures get the same plain floor, in pale grey
const stageFloor = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), new THREE.ShadowMaterial({ opacity: 0.5 }));
stageFloor.rotation.x = -Math.PI / 2;
stageFloor.receiveShadow = true;
stageFloor.visible = false;
scene.add(stageFloor);

// post-processing: gentle bloom so lit LEDs glow
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(
  window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio(),
  { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.0, 0.35, 1.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  fitView(true);
});

// the parts list and the code editor are docked over the sides, so slide the picture into the space between them
let viewShift = 0;
let stage = null;                 // the Animate screen, made once everything it needs exists
const codeInset = () => (!stage?.on && document.body.classList.contains('code-open') && window.innerWidth > 760
  ? document.getElementById('code-panel').offsetWidth
  : !stage?.on && document.body.classList.contains('group-open') && window.innerWidth > 760 ? document.getElementById('group-panel').offsetWidth : 0);
const partsInset = () => (EMBED_ANY || stage?.on || document.body.classList.contains('palette-closed') || window.innerWidth <= 760
  ? 0 : document.getElementById('palette').offsetWidth);
function fitView(force = false, dt = 1) {
  const want = (codeInset() - partsInset()) / 2;
  if (!force && viewShift === want) return;
  viewShift = Math.abs(want - viewShift) < 0.5 ? want : viewShift + (want - viewShift) * Math.min(1, dt * 10);
  if (viewShift) camera.setViewOffset(window.innerWidth, window.innerHeight, viewShift, 0, window.innerWidth, window.innerHeight);
  else if (camera.view) camera.clearViewOffset();
}

// the top bar wraps onto a second row on a narrow window; the panels below it follow its height
const topbar = document.getElementById('topbar');
const fitTopbar = () => document.documentElement.style.setProperty('--topbar-h', `${topbar.offsetHeight}px`);
new ResizeObserver(fitTopbar).observe(topbar);

// the settings menu holds the buttons used less often, so the toolbar stays short
const settingsBtn = document.getElementById('btn-settings');
const settingsMenu = document.getElementById('settings-menu');
const closeSettings = () => settingsMenu.classList.remove('open');
settingsBtn.addEventListener('click', e => {
  e.stopPropagation();
  if (settingsMenu.classList.contains('open')) { closeSettings(); return; }
  const r = settingsBtn.getBoundingClientRect();
  settingsMenu.style.top = `${r.bottom + 6}px`;
  settingsMenu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  settingsMenu.classList.add('open');
});
settingsMenu.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !b.classList.contains('toggle')) closeSettings();
  if (b?.dataset.press) document.getElementById(b.dataset.press).click();          // small screens: a button the top bar has no room for
});
window.addEventListener('pointerdown', e => {
  if (!settingsMenu.classList.contains('open')) return;
  if (!settingsMenu.contains(e.target) && !settingsBtn.contains(e.target)) closeSettings();
});
window.addEventListener('keydown', e => { if (e.key === 'Escape') closeSettings(); });
fitTopbar();

// =================================================================== small helpers
const snap = v => Math.round(v * 2) / 2;
const sameEp = (a, b) => a && b && a.kind === b.kind &&
  (a.kind === 'hole' ? a.board === b.board && a.hole === b.hole : a.part === b.part && a.pin === b.pin);
const fmtI = i => {
  const a = Math.abs(i);
  if (a < 0.00005) return '0 mA';
  return a >= 1 ? `${a.toFixed(2)} A` : `${(a * 1000).toFixed(1)} mA`;
};
const fmtV = v => `${v.toFixed(2)} V`;
const fmtUF = uf => (uf >= 1000 ? `${uf / 1000} mF` : `${uf} µF`);
/** continuous buzzer tone while any buzzer has current */
let buzzOsc = null;
function buzz(on) {
  try {
    if (on && !buzzOsc) {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = 2300; g.gain.value = 0.025;
      o.connect(g).connect(audio.destination); o.start();
      buzzOsc = o;
    } else if (!on && buzzOsc) { buzzOsc.stop(); buzzOsc = null; }
  } catch { /* optional */ }
}
const fmtW = w => (w >= 1 ? `${w.toFixed(2)} W` : `${(w * 1000).toFixed(0)} mW`);

const puffTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

// sound
let audio = null;
function blip(freq = 660, dur = 0.07, type = 'sine', vol = 0.06) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* optional */ }
}
function pop() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const len = audio.sampleRate * 0.3, buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = audio.createBufferSource(), g = audio.createGain();
    src.buffer = buf; g.gain.value = 0.3;
    src.connect(g).connect(audio.destination);
    src.start();
  } catch { /* optional */ }
}

// UI refs
const toastsEl = document.getElementById('toasts');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function makeSwipable(el) {
  let startX = 0, dx = 0, dragging = false;
  el.addEventListener('pointerdown', e => {
    dragging = true; startX = e.clientX; dx = 0;
    el.classList.add('swiping');
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!dragging) return;
    dx = e.clientX - startX;
    el.style.transform = `translateX(${dx}px)`;
    el.style.opacity = String(Math.max(0.15, 1 - Math.abs(dx) / 180));
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove('swiping');
    if (Math.abs(dx) > 70) {
      el.style.transition = 'transform .18s ease, opacity .18s ease';
      el.style.transform = `translateX(${dx > 0 ? 320 : -320}px)`;
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 190);
    } else {
      el.style.transition = 'transform .15s ease, opacity .15s ease';
      el.style.transform = ''; el.style.opacity = '';
      setTimeout(() => { el.style.transition = ''; }, 160);
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
function toast(msg, kind = '', ms = 4500) {
  if ([...toastsEl.children].some(t => t.dataset.msg === msg)) return;        // already on screen
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.dataset.msg = msg;
  el.innerHTML = msg;
  makeSwipable(el);
  toastsEl.appendChild(el);
  setTimeout(() => el.classList.add('fade'), ms);
  setTimeout(() => el.remove(), ms + 600);
}
const statusEl = document.getElementById('status');
const inspectorEl = document.getElementById('inspector');
const tipEl = document.getElementById('tip');
function foldParts(closed) {
  document.body.classList.toggle('palette-closed', closed);
  document.getElementById('palette-tab')?.setAttribute('aria-expanded', String(!closed));
}
document.getElementById('palette-tab')?.addEventListener('click', () => foldParts(!document.body.classList.contains('palette-closed')));
const infoBtnEl = document.getElementById('btn-info');
infoBtnEl?.addEventListener('click', () => {
  const open = document.body.classList.toggle('info-open');
  infoBtnEl.classList.toggle('on', open);
  infoBtnEl.setAttribute('aria-pressed', open ? 'true' : 'false');   // the label stays "Show or hide the hints"
});

// a thin scroll hint pinned to the left screen edge for the parts list; the
// native scrollbar is hidden, so this stays out of the way until the pointer
// is over the list
const palEl = document.getElementById('palette');
const palListEl = document.getElementById('part-list');
const palBar = document.createElement('div');
palBar.id = 'pal-scroll';
document.body.append(palBar);
function syncPalBar() {
  if (document.body.classList.contains('palette-closed')) { palBar.classList.remove('on'); return; }
  const max = palListEl.scrollHeight - palListEl.clientHeight;
  if (max < 4) { palBar.classList.remove('on'); return; }
  const h = Math.max(26, (palListEl.clientHeight / palListEl.scrollHeight) * palListEl.clientHeight);
  const r = palListEl.getBoundingClientRect();
  const top = r.top + (palListEl.scrollTop / max) * (palListEl.clientHeight - h);
  palBar.style.height = `${h}px`;
  palBar.style.top = `${top}px`;
  palBar.classList.add('on');
}
palEl.addEventListener('pointerenter', syncPalBar);
palEl.addEventListener('pointerleave', syncPalBar);
palListEl.addEventListener('scroll', syncPalBar, { passive: true });
window.addEventListener('resize', syncPalBar);
const palObserver = new ResizeObserver(syncPalBar);
palObserver.observe(palEl);
palObserver.observe(palListEl);

// =================================================================== state
const templates = {};
let layout = null;          // breadboard hole layout from parts.json
let legBelow = {};
const holeByKey = new Map();
const holeByCoord = new Map();
const holesByGroup = new Map();
const coordKey = (x, z) => `${Math.round(x * 2)}|${Math.round(z * 2)}`;

const parts = new Map();
const wires = new Map();
let nextId = 1;
let selected = null;        // {kind:'part'|'wire', id}
// readings float above a part only while it is selected, so the scene stays clean
const metersVisible = p => selected?.kind === 'part' && selected.id === p.id;
let selHelper = null;
let peers = null;           // the other people in a shared circuit
let comments = null;        // what people wrote about single parts
let group = [];             // two or more things selected together; `selected` is null while this is in use
let groupHelpers = [];
const inGroup = (kind, id) => group.some(g => g.kind === kind && g.id === id);
let placing = null;
let wiringFrom = null;      // endpoint
let wiringJoints = [];      // route joints placed while drawing with the Jumper Wire tool
let wireTool = false;       // Jumper Wire tool armed from the palette
let wireToolColor = '#2e9e44';
let jointDrag = null;       // dragging a route joint on the selected wire
let press = null;
let drag = null;
let showFlow = true;
let simMode = false;              // simulation mode: no readings, no editing, only switches respond
let undoStack = [];
let redoStack = [];
let netResult = null;
let simNodes = null;        // { find, epKey, index } from the last solve: lets the hover tip show voltages
/** voltage at an endpoint, measured from the − terminal of the main power source (like a multimeter's black probe) */
function probeVolts(ep) {
  if (!netResult || !simNodes) return null;
  const at = simNodes.index.get(simNodes.find(simNodes.epKey(ep)));
  const src = [...parts.values()].find(p => p.type === 'supply' || p.type === 'battery' || p.type === 'aabattery' || p.type === 'usbpower') ?? [...parts.values()].find(p => p.type === 'isource');
  if (at == null || !src) return null;
  const ref = simNodes.index.get(simNodes.find(`P${src.id}:neg`));
  if (ref == null) return null;
  return netResult.V[at] - netResult.V[ref];
}

const holesForBoardCache = new Map();
function holesForBoard(board) {
  const t = board.type ?? 'breadboard';
  if (!holesForBoardCache.has(t)) {
    const hs = t === 'miniboard' ? layout.holes.filter(h => Math.abs(h.x) <= 8.5 + 1e-6 && Math.abs(h.z) < 6)
      : t === 'halfboard' ? layout.holes.filter(h => Math.abs(h.x) <= 14.5 + 1e-6)
      : layout.holes;
    holesForBoardCache.set(t, { list: hs, keys: new Set(hs.map(h => h.key)) });
  }
  return holesForBoardCache.get(t).list;
}
function boardHasHole(board, key) {
  holesForBoard(board);
  return holesForBoardCache.get(board.type ?? 'breadboard').keys.has(key);
}
const boards = () => [...parts.values()].filter(p => isBreadboardType(p.type) && !p.leaving);
const pinWorld = (part, pin) => { part.group.updateMatrixWorld(true); return part.pins[pin].getWorldPosition(new THREE.Vector3()); };
function holeWorld(board, hole, dy = 0) {
  board.group.updateMatrixWorld(true);
  return board.group.localToWorld(new THREE.Vector3(hole.x, layout.topY + dy, hole.z));
}
function holeAtWorld(board, p, tol = 0.3) {
  board.group.updateMatrixWorld(true);
  const l = board.group.worldToLocal(p.clone());
  const h = holeByCoord.get(coordKey(l.x, l.z));
  if (!h || !boardHasHole(board, h.key) || Math.abs(l.x - h.x) > tol || Math.abs(l.z - h.z) > tol || l.y < layout.topY - 1 || l.y > layout.topY + 2.6) return null;      // a board's pins are named at the top of its header
  return h;
}
function holeNear(board, p) {
  board.group.updateMatrixWorld(true);
  const l = board.group.worldToLocal(p.clone());
  if (l.y < layout.topY - 0.5) return null;
  // snap to the nearest hole within reach, so clicks between holes still count
  let best = null, bestD = 0.85;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const h = holeByCoord.get(coordKey(Math.floor(l.x) + 0.5 + dx, Math.floor(l.z) + 0.5 + dz));
      const d = h && boardHasHole(board, h.key) ? Math.hypot(l.x - h.x, l.z - h.z) : Infinity;
      if (d < bestD) { best = h; bestD = d; }
    }
  }
  return best;
}

// picking lists
let pinHits = [], partMeshes = [], boardMeshes = [], wireMeshes = [];
function refreshPickLists() {
  pinHits = []; partMeshes = []; boardMeshes = []; wireMeshes = [];
  for (const p of parts.values()) {
    if (p === placing) continue;
    p.model.traverse(o => {
      if (o.userData.pinRef) pinHits.push(o);
      else if (o.isMesh && o.userData.partId != null) (isBreadboardType(p.type) ? boardMeshes : partMeshes).push(o);
    });
  }
  for (const w of wires.values()) wireMeshes.push(w.mesh, ...w.ends);
}

// =================================================================== parts
function defaultProps(type) {
  if (type === 'led') return { color: 'red' };
  if (type === 'resistor') return { ohms: 330 };
  if (type === 'switch') return { slide: 'left' };
  if (isDip(type)) return { on: Array(DIP_LEVERS[type]).fill(false) };
  if (type === 'supply') return { volts: 5 };
  if (type === 'ic14') return { chip: '7408' };
  if (type === 'ic16') return { chip: '74LS47' };
  if (type === 'sevenseg') return { common: 'anode', color: 'red' };
  if (type === 'isource') return { amps: 0.02 };
  if (type === 'pushbutton') return { pressed: false };
  if (type === 'pot') return { ohms: 10000, turn: 0.5 };
  if (type === 'capacitor') return { uf: 100 };
  if (type === 'ceramic') return { uf: 0.1 };
  if (type === 'inductor') return { mh: 10 };
  if (type === 'zener') return { volts: 5.1 };
  if (type === 'fuse') return { amps: 0.5 };
  if (type === 'ldr') return { light: 50 };
  if (type === 'thermistor') return { temp: 25 };
  if (type === 'mosfet') return {};
  if (type === 'crystal') return {};
  if (type === 'regulator') return {};
  if (type === 'lm317') return { volts: 5 };
  if (type === 'lm358') return {};
  if (type === 'rgbled') return {};
  if (type === 'pir') return { motion: false };
  if (type === 'ir') return { obstacle: false };
  if (type === 'sound') return { level: 50 };
  if (type === 'soil') return { moisture: 40 };
  if (type === 'toggle') return { slide: 'left' };
  if (type === 'relay') return {};
  if (type === 'hall') return { field: false };
  if (type === 'captouch') return { touched: false };
  if (type === 'mq2') return { gas: 0 };
  if (type === 'photodiode') return { light: 50 };
  if (type === 'keypad44') return { keys: Array(16).fill(false) };
  if (type === 'rotary') return { position: 1 };
  if (isBoard(type)) return { modes: {} };
  if (type === 'timer555' || type === 'dff7474' || type === 'adder7483' || type === 'l293d' || type === 'l298n' || type === 'atmega328p') return {};
  if (type === 'miniboard' || type === 'halfboard' || type === 'bbps' || type === 'barreljack' || type === 'transformer' || type === 'aabattery' || type === 'usbpower' || type === 'stepper' || type === 'bldc') return {};
  if (type === 'hcsr04') return { distance: 50 };
  if (type === 'dht11') return { temp: 24, humidity: 50 };
  if (type === 'bmp280') return { pressure: 1013 };
  if (type === 'ds18b20') return { temp: 25 };
  if (type === 'rotaryencoder') return { turn: 0, pressed: false };
  if (type === 'joystick') return { x: 50, y: 50, pressed: false };
  if (type === 'rfid') return { card: false };
  if (type === 'hcsr501') return { motion: false };
  if (type === 'hc05') return { connected: false };
  if (type === 'nrf24') return { link: false };
  if (type === 'ds3231') return { time: '12:00' };
  if (type === 'microsd') return { card: false };
  if (type === 'lcd1602') return { text: 'Hello, CircuitForge!' };
  if (type === 'lcd2004') return { text: 'Line one\nLine two' };
  if (type === 'oled096' || type === 'oled130') return { text: 'CircuitForge 3D' };
  if (type === 'tft24' || type === 'tft35') return { text: 'TFT Ready' };
  if (type === 'nokia5110') return { text: 'Nokia 5110' };
  if (type === 'epaper') return { text: 'E-Paper' };
  if (type === 'seg4') return { common: 'cathode', color: 'red' };
  if (type === 'matrix8x8') return { color: 'red' };
  if (type === 'neopixel') return { color: 'red' };
  return {};
}

function createPart(type, opts = {}) {
  const id = opts.id ?? nextId++;
  nextId = Math.max(nextId, id + 1);
  const t = templates[type];
  const group = new THREE.Group();
  const model = t.scene.clone(true);
  group.add(model);
  scene.add(group);
  const part = {
    id, type, group, model, rot: opts.rot ?? 0, mount: null, pins: {},
    props: { ...defaultProps(type), ...(opts.props ?? {}) }, burnt: !!opts.burnt, sch: opts.sch ?? null,
    brightness: 0, heat: 0, lensMats: [], bands: [], reading: null, segMats: {}, segGlow: {},
  };
  // circuit files come from other people; keep the one prop the UI iterates a real array
  if (isDip(type)) {
    const want = DIP_LEVERS[type];
    const on = Array.isArray(part.props.on) ? part.props.on : [];
    part.props.on = Array.from({ length: want }, (_, k) => on[k] === true);
  }
  if (type === 'keypad44') {
    const keys = Array.isArray(part.props.keys) ? part.props.keys : [];
    part.props.keys = Array.from({ length: 16 }, (_, k) => keys[k] === true);
  }

  model.traverse(o => {
    if (o.isMesh) {
      const name = o.material.name;
      if (name === 'LED_Epoxy' || name === 'RGB_Epoxy' || name === 'NeoPixel_LED') {
        o.material = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.9 });
        part.lensMats.push(o.material);
      } else {
        o.material = o.material.clone();
      }
      if (/^Band[1-4]$/.test(name)) part.bands[+name.slice(4) - 1] = o.material;
      if (name === 'Resistor_Body') part.bodyMat = o.material;
      const seg = /^Seg_(a|b|c|d|e|f|g|dp)$/.exec(name);
      if (seg) { part.segMats[seg[1]] = o.material; part.segGlow[seg[1]] = 0; }
      o.castShadow = !isBreadboardType(type) || o.name.includes('Body');
      o.receiveShadow = true;
      o.userData.partId = id;
    }
    if (o.userData.pin) part.pins[o.userData.pin] = o;
    if (o.userData.role === 'slider') { part.slider = o; part.sliderBaseX = o.position.x; }
    const lv = /^lever(\d+)$/.exec(o.userData.role ?? '');
    if (lv) { (part.levers ??= [])[+lv[1] - 1] = o; (part.leverBaseZ ??= [])[+lv[1] - 1] = o.position.z; }
    if (o.userData.role === 'plunger') { part.plunger = o; part.plungerBaseY = o.position.y; }
    if (o.userData.role === 'knob') part.knob = o;
    if (o.userData.role === 'rotor') { part.rotor = o; part.spin = 0; }
    if (o.userData.role === 'horn') { part.horn = o; part.hornAngle = 0; }
  });

  // invisible, generous click targets on every pin / terminal
  for (const [name, node] of Object.entries(part.pins)) {
    const r = type === 'battery' ? 1.4 : type === 'supply' || type === 'isource' ? 1.0 : 0.42;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.pinRef = { part: id, pin: name };
    node.add(hit);
  }

  if (type === 'led' || type === 'rgbled') {
    part.light = new THREE.PointLight(0xff2a12, 0, 18, 1.5);
    part.light.position.set(0, 4, 0);
    model.add(part.light);
    if (type === 'led') applyLedLook(part);
  }
  if (type === 'resistor') applyBands(part);
  if (type === 'switch') part.slider.position.x = part.sliderBaseX + (part.props.slide === 'left' ? -0.42 : 0.42);
  if (isDip(type)) part.levers?.forEach((o, k) => { o.position.z = dipLeverZ(part, k); });
  if (type === 'ic14' || type === 'ic16') makeChipLabel(part);
  if (type === 'sevenseg') applySegLook(part);
  if (DISPLAY_TYPES.has(type) || type === 'seg4' || type === 'matrix8x8') initScreen(part, model);
  if (type === 'supply' || type === 'isource') makeSupplyScreen(part);

  // floating readout
  const div = document.createElement('div');
  div.className = 'meter';
  part.meterEl = div;
  part.meter = new CSS2DObject(div);
  part.meter.position.set(0, t.box.max.y + (SOURCES.has(type) ? 1.5 : 1.2), 0);
  if (!isBreadboardType(type)) group.add(part.meter);


  parts.set(id, part);
  refreshPickLists();
  return part;
}

function applyLedLook(part) {
  const c = LED_COLORS[part.props.color] ?? LED_COLORS.red;
  for (const m of part.lensMats) {
    m.color.set(part.burnt ? 0x3a3030 : c.hex);
    m.emissive.set(c.glow);
    m.opacity = part.burnt ? 1 : 0.88;
    m.roughness = part.burnt ? 0.7 : 0.08;
  }
  part.light.color.set(c.glow);
}

const RGB_MIX = { r: [1.0, 0.08, 0.04], g: [0.1, 1.0, 0.25], b: [0.12, 0.3, 1.0] };
function tintRgbLens(p, r) {
  const ch = r.channels ?? {};
  const lvl = k => Math.max(0, Math.min(1, (ch[k]?.current ?? 0) / SPECS.led.iFull));
  const amt = { r: lvl('r'), g: lvl('g'), b: lvl('b') };
  const mix = [0, 0, 0];
  for (const k of ['r', 'g', 'b']) for (let i = 0; i < 3; i++) mix[i] += RGB_MIX[k][i] * amt[k];
  const top = Math.max(amt.r, amt.g, amt.b);
  for (const m of p.lensMats) {
    m.color.setRGB(0.85 * (top ? mix[0] / top : 0.6), 0.85 * (top ? mix[1] / top : 0.6), 0.85 * (top ? mix[2] / top : 0.6));
    m.emissive.setRGB(mix[0], mix[1], mix[2]);
    m.emissiveIntensity = top > 0.01 ? 0.9 : 0;
    m.opacity = top > 0.01 ? 0.95 : 0.75;
  }
  if (p.light) {
    p.light.color.setRGB(mix[0], mix[1], mix[2]);
    p.light.intensity = top > 0.01 ? 2.5 * top : 0;
  }
}

function applyBands(part) {
  const [d1, d2, mult] = resistorBands(part.props.ohms);
  part.bands[0].color.set(BAND_HEX[d1]);
  part.bands[1].color.set(BAND_HEX[d2]);
  part.bands[2].color.set(BAND_HEX[mult]);
  part.bands[3].color.set(GOLD_HEX);
  for (const b of part.bands) b.metalness = 0;
  part.bands[3].metalness = 0.8;
}

// printed part number on top of a chip
function makeChipLabel(part) {
  const half = part.type === 'ic16' ? 8 : 7;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half - 1.2, (half - 1.2) * 96 / 512).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false }));
  mesh.position.set(0.25, 1.663, 0.05);
  mesh.userData.partId = part.id;
  part.model.add(mesh);
  part.labelCanvas = c; part.labelTex = tex;
  drawChipLabel(part);
}
function drawChipLabel(part) {
  const g = part.labelCanvas.getContext('2d');
  g.clearRect(0, 0, 512, 96);
  g.fillStyle = 'rgba(225,225,228,0.92)';
  g.font = '600 52px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const chip = part.props.chip;
  g.fillText(chip.startsWith('74') ? `SN${chip}N` : `SN74${chip.slice(2)}N`, 256, 50);
  part.labelTex.needsUpdate = true;
}
// bench supply LCD
function makeSupplyScreen(part) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.48), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  mesh.position.set(-3.2, 3.85, 5.165);
  mesh.userData.partId = part.id;
  part.model.add(mesh);
  part.screenCanvas = c; part.screenTex = tex;
  drawSupplyScreen(part);
}
function drawSupplyScreen(part) {
  const g = part.screenCanvas.getContext('2d');
  const r = part.reading ?? {};
  g.fillStyle = '#0d2a14'; g.fillRect(0, 0, 320, 128);
  g.fillStyle = r.shorted ? '#ff5a4a' : '#6dff8a';
  g.font = 'bold 62px Consolas, "Courier New", monospace';
  g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  if (part.type === 'isource') {         // a current source shows its set current big, the voltage it needs small
    g.fillText(`${part.props.amps.toFixed(part.props.amps < 1 ? 3 : 2)}A`, 300, 68);
    g.font = 'bold 36px Consolas, "Courier New", monospace';
    if (!simMode) g.fillText(`${(r.voltage ?? 0).toFixed(2)}V`, 300, 114);
    part.screenTex.needsUpdate = true;
    return;
  }
  g.fillText(`${(simMode ? part.props.volts : r.voltage ?? part.props.volts).toFixed(2)}V`, 300, 68);
  g.font = 'bold 36px Consolas, "Courier New", monospace';
  if (!simMode) g.fillText(`${Math.abs(r.current ?? 0).toFixed(3)}A`, 300, 114);
  part.screenTex.needsUpdate = true;
}
function applySegLook(part) {
  const c = LED_COLORS[part.props.color] ?? LED_COLORS.red;
  for (const m of Object.values(part.segMats)) {
    m.emissive.set(c.glow);
    m.color.set(part.burnt ? 0x2a2222 : 0x9c9894);
  }
}

function setPose(part, x, y, z) {
  part.group.position.set(x, y, z);
  part.group.rotation.set(0, part.rot * Math.PI / 2, 0);
  part.group.updateMatrixWorld(true);
}

/** Try to drop a legged part so every leg lands in a breadboard hole. */
function tryMount(part, x, z) {
  const names = Object.keys(part.pins);
  for (const board of boards()) {
    setPose(part, x, layout.topY, z);
    const p0 = pinWorld(part, names[0]);
    const l = board.group.worldToLocal(p0.clone());
    // try the nearest holes first, so dropping near the centre channel still snaps
    const cands = [];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const hx = Math.floor(l.x) + 0.5 + dx, hz = Math.floor(l.z) + 0.5 + dz;
        const h = holeByCoord.get(coordKey(hx, hz));
        if (h) cands.push({ h, d: Math.hypot(hx - l.x, hz - l.z) });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    for (const { h } of cands) {
      const target = holeWorld(board, h);
      setPose(part, x + target.x - p0.x, layout.topY, z + target.z - p0.z);
      if (names.every(n => holeAtWorld(board, pinWorld(part, n)))) return board;
    }
  }
  return null;
}

/**
 * Click a chip or a small board into the nearest holes: every leg in a strip of its own, and no other part
 * underneath. `turn` lets it make a quarter turn when it only fits the other way.
 */
function clickIn(part, x, z, { turn = false, ignore = null } = {}) {
  const names = Object.keys(part.pins), was = part.rot;
  for (const rot of turn && Number.isInteger(was) ? [was, (was + 1) % 4] : [was]) {
    part.rot = rot;
    for (const board of boards()) {
      const legs = [];
      for (const p of parts.values()) if (p !== part && p.mount === board.id && !ignore?.has(p.id)) for (const n of Object.keys(p.pins)) legs.push(pinWorld(p, n));
      setPose(part, x, layout.topY, z);
      const p0 = pinWorld(part, names[0]), l = board.group.worldToLocal(p0.clone()), cands = [];
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        const hx = Math.floor(l.x) + 0.5 + dx, hz = Math.floor(l.z) + 0.5 + dz, h = holeByCoord.get(coordKey(hx, hz));
        if (h) cands.push({ h, d: Math.hypot(hx - l.x, hz - l.z) });
      }
      cands.sort((a, b) => a.d - b.d);
      for (const { h } of cands) {
        const target = holeWorld(board, h), px = x + target.x - p0.x, pz = z + target.z - p0.z;
        setPose(part, px, layout.topY, pz);
        const holes = names.map(n => holeAtWorld(board, pinWorld(part, n)));
        if (!holes.every(Boolean) || new Set(holes.map(o => o.group)).size < names.length) continue;
        const f = footprintOf([{ type: part.type, x: px, z: pz, rot }]);
        if (legs.some(v => v.x > f.minX && v.x < f.maxX && v.z > f.minZ && v.z < f.maxZ)) continue;
        return board;
      }
    }
  }
  part.rot = was;
  return null;
}
const spotOf = p => { const at = worldPos(p); return footprintOf([{ type: p.type, x: at.x, z: at.z, rot: p.rot }]); };
const touching = (f, g, slack) => f.minX + slack < g.maxX && f.maxX - slack > g.minX && f.minZ + slack < g.maxZ && f.maxZ - slack > g.minZ;
/** the free place on the table closest to x,z next to the breadboard a part was dropped on, or null when it is not over one */
function besideBoard(part, x, z) {
  const at = (px, pz) => footprintOf([{ type: part.type, x: px, z: pz, rot: part.rot }]);
  const f = at(x, z), under = boards().map(spotOf).find(g => touching(f, g, 1));
  if (!under) return null;
  const taken = [...parts.values()].filter(p => p !== part && p !== placing && !p.mount).map(spotOf);
  let best = null;
  const offer = (px, pz) => {
    px = snap(px); pz = snap(pz);
    const d = Math.hypot(px - x, pz - z);
    if ((!best || d < best.d) && !taken.some(g => touching(at(px, pz), g, -0.5))) best = { x: px, z: pz, d };
  };
  for (let out = 1.5; out < 60; out += 2) for (let along = -60; along <= 60; along += 2) {
    offer(x + along, z + under.maxZ - f.minZ + out);
    offer(x + along, z + under.minZ - f.maxZ - out);
    offer(x + under.maxX - f.minX + out, z + along);
    offer(x + under.minX - f.maxX - out, z + along);
  }
  return best;
}
// how placePart treats chips and boards: as dropped by hand, moved along with others, turned in place, or exactly as saved
const DROPPED = { turn: true, beside: true }, IN_PLACE = {}, AS_SAVED = { saved: true };

/** Place a part at world x,z: legged parts snap into breadboard holes when they fit. */
function placePart(part, x, z, commit = true, how = DROPPED) {
  if (part.group.parent !== scene) scene.attach(part.group);
  part.mount = null;
  if (isBreadboardType(part.type)) {
    setPose(part, Math.round(x), 0, Math.round(z));
    return;
  }
  let board = null;
  if (PLUGS.has(part.type) && !how.saved) board = clickIn(part, x, z, how);
  else if (LEGGED.has(part.type)) {
    board = tryMount(part, x, z);
    // older circuits have these lying loose; they only count as plugged in when saved exactly in the holes
    if (board && HOLE_FIT[part.type] && Math.hypot(part.group.position.x - x, part.group.position.z - z) > 0.05) board = null;
  }
  if (!board && commit && how.beside && (PLUGS.has(part.type) || isBoard(part.type))) {
    const to = besideBoard(part, x, z);
    if (to) {
      setPose(part, to.x, restY(part, to.x, to.z), to.z);
      toast(PLUGS.has(part.type) ? 'It does not fit in the holes there, so it was put beside the breadboard.' : 'This board is too wide to plug in, so it was put beside the breadboard.');
      return;
    }
  }
  if (board) {
    part.mount = board.id;
    if (commit) board.group.attach(part.group);
  } else {
    setPose(part, snap(x), restY(part, snap(x), snap(z)), snap(z));
  }
}
/** how high a part sits when its legs are in no holes: on the table, or on top of a breadboard it lies over, never inside it */
function restY(part, x, z) {
  const f = footprintOf([{ type: part.type, x, z, rot: part.rot }]);
  const over = !isBreadboardType(part.type) && boards().some(b => touching(f, spotOf(b), 1));       // merely touching the edge is still beside it
  return (legBelow[part.type] ?? 0) + (over ? layout.topY : 0);
}
/** the breadboard holes that already have a leg or a wire in them */
function usedHoles(except) {
  const used = new Set();
  for (const p of parts.values()) {
    if (!p.mount || p === except) continue;
    for (const n of Object.keys(p.pins)) { const h = holeAtWorld(parts.get(p.mount), pinWorld(p, n)); if (h) used.add(`${p.mount}|${h.key}`); }
  }
  for (const w of wires.values()) for (const ep of [w.a, w.b]) if (ep.kind === 'hole') used.add(`${ep.board}|${ep.hole}`);
  return used;
}
const NUDGES = [];
for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) if (dx || dz) NUDGES.push([dx, dz, Math.hypot(dx, dz)]);
NUDGES.sort((a, b) => a[2] - b[2]);
/**
 * Turn a part that is plugged into a breadboard. It takes the first of `rots` whose legs all find holes,
 * where it stands or in free holes close by. If none fits it goes back exactly as it was.
 */
function turnPlugged(part, rots, was) {
  const home = parts.get(was.mount), used = usedHoles(part);
  const settle = (rot, x, z, how = IN_PLACE) => {
    part.rot = rot;
    placePart(part, x, z, true, how);
    return part.mount === home.id;
  };
  for (const rot of rots) {
    if (settle(rot, was.x, was.z)) return true;
    for (const [dx, dz] of NUDGES) {
      if (settle(rot, was.x + dx, was.z + dz) && Object.keys(part.pins).every(n => !used.has(`${home.id}|${holeAtWorld(home, pinWorld(part, n)).key}`))) return true;
    }
  }
  settle(was.rot, was.x, was.z, AS_SAVED);
  toast('It does not fit that way round here. Move it somewhere with more room, then turn it.', 'warn');
  return false;
}

function worldPos(part) { return part.group.getWorldPosition(new THREE.Vector3()); }

/** where a part has to stand so that its middle stays put when it is turned (some models have their origin far from their body) */
function turnedAt(part, rot) {
  const at = worldPos(part), mid = templates[part.type].box.getCenter(new THREE.Vector3());
  const swing = q => { const a = q * Math.PI / 2; return [mid.x * Math.cos(a) + mid.z * Math.sin(a), mid.z * Math.cos(a) - mid.x * Math.sin(a)]; };
  const [ax, az] = swing(part.rot), [bx, bz] = swing(rot);
  return { x: at.x + ax - bx, z: at.z + az - bz };
}
function turnLoose(part, rot) {
  const to = turnedAt(part, rot);
  part.rot = rot;
  placePart(part, to.x, to.z);
}
/** the next quarter turn clockwise, seen from above (rot itself counts anticlockwise); a part saved at an odd angle by an older version straightens up */
const nextTurn = rot => (Math.ceil(rot - 0.001) + 3) % 4;
function rotatePart(part) {
  if (isBreadboardType(part.type)) {
    const by = nextTurn(part.rot) - part.rot + 4;
    part.rot = (part.rot + by) % 4;
    part.group.rotation.y = part.rot * Math.PI / 2;
    for (const p of parts.values()) if (p.mount === part.id) p.rot = (p.rot + by) % 4;
  } else {
    const pos = worldPos(part), r = part.rot;
    if (part.mount) turnPlugged(part, [3, 2, 1].map(k => (r + k) % 4), { rot: r, x: pos.x, z: pos.z, mount: part.mount });      // a chip only fits across the middle, so its next turn is half way round
    else turnLoose(part, nextTurn(r));
  }
  updateAllWires();
  if (selHelper) selHelper.update();
}
/** turn a part the other way round in one go: the battery's + and − post swap sides */
function flipPart(part) {
  if (isBreadboardType(part.type)) {
    part.rot = (part.rot + 2) % 4;
    part.group.rotation.y = part.rot * Math.PI / 2;
    for (const p of parts.values()) if (p.mount === part.id) p.rot = (p.rot + 2) % 4;
  } else {
    const pos = worldPos(part), r = part.rot;
    if (part.mount) turnPlugged(part, [(r + 2) % 4], { rot: r, x: pos.x, z: pos.z, mount: part.mount });
    else turnLoose(part, (r + 2) % 4);
  }
  updateAllWires();
  if (selHelper) selHelper.update();
}

function removePart(part) {
  if (isBreadboardType(part.type)) {
    part.leaving = true;                              // nothing may plug back into it
    for (const p of [...parts.values()]) {
      if (p.mount === part.id) { const pos = worldPos(p); placePart(p, pos.x, pos.z); }
    }
  }
  for (const w of [...wires.values()]) {
    if ([w.a, w.b].some(ep => (ep.kind === 'pin' && ep.part === part.id) || (ep.kind === 'hole' && ep.board === part.id))) removeWire(w);
  }
  part.meterEl.remove();
  part.group.removeFromParent();
  part.model.traverse(o => { if (o.isMesh) o.material.dispose(); });
  parts.delete(part.id);
  if (selected?.kind === 'part' && selected.id === part.id) select(null);
  else if (inGroup('part', part.id)) selectMany(group.filter(g => g.kind !== 'part' || g.id !== part.id));
  refreshPickLists();
}

// =================================================================== wires
function epWorld(ep) {
  if (ep.kind === 'hole') return holeWorld(parts.get(ep.board), holeByKey.get(ep.hole), -0.15);
  return pinWorld(parts.get(ep.part), ep.pin);
}
function epLabel(ep) {
  if (ep.kind === 'hole') return holeByKey.get(ep.hole).label;
  const p = parts.get(ep.part);
  return `${partTitle(p)}: ${pinLabel(p, ep.pin)}`;
}
function defaultWireColor(a, b) {
  for (const ep of [a, b]) {
    if (ep.kind === 'pin' && SOURCES.has(parts.get(ep.part).type)) return ep.pin === 'pos' ? '#e53935' : '#222222';
    if (ep.kind === 'hole') {
      const g = holeByKey.get(ep.hole).group;
      if (g.endsWith('p')) return '#e53935';
      if (g.endsWith('n')) return '#222222';
    }
  }
  return WIRE_COLORS[0];
}

const GLOW_TEX = (() => {                 // emissive maps read RGB: one flat dark grey
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = '#2b2b2b';
  g.fillRect(0, 0, 4, 4);
  return new THREE.CanvasTexture(c);
})();
const endGeo = new THREE.SphereGeometry(0.24, 12, 8);
/** keep route joints finite, inside the workspace and above the table */
function cleanJoint(j) {
  if (!j || typeof j !== 'object') return null;
  const x = Number(j.x), y = Number(j.y), z = Number(j.z);
  if (![x, y, z].every(Number.isFinite)) return null;
  return {
    x: +THREE.MathUtils.clamp(x, -240, 240).toFixed(3),
    y: +THREE.MathUtils.clamp(y, 0.12, 60).toFixed(3),
    z: +THREE.MathUtils.clamp(z, -240, 240).toFixed(3),
  };
}
function cleanJoints(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const j of list.slice(0, 48)) {
    const c = cleanJoint(j);
    if (c) out.push(c);
  }
  return out;
}
function createWire(a, b, opts = {}) {
  const id = opts.id ?? nextId++;
  nextId = Math.max(nextId, id + 1);
  const rawColor = typeof opts.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(opts.color) ? opts.color : null;
  const color = rawColor ?? defaultWireColor(a, b);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: new THREE.Color(color), emissiveIntensity: 0 });
  mat.emissiveMap = GLOW_TEX;               // keeps the lit wire dim, so the beads running along it stand out
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.castShadow = true;
  mesh.userData.wireId = id;
  const ends = [0, 1].map(() => {
    const e = new THREE.Mesh(endGeo, mat);
    e.userData.wireId = id;
    scene.add(e);
    return e;
  });
  scene.add(mesh);
  const w = { id, a, b, color, joints: cleanJoints(opts.joints), mesh, ends, curve: null, length: 0, flow: newFlow(), flowOn: false };
  wires.set(id, w);
  buildWire(w);
  refreshPickLists();
  return w;
}
/** a lead to a part off the board (a supply post): a loose cable */
function cableCurve(p0, p3) {
  const d = Math.hypot(p3.x - p0.x, p3.z - p0.z);
  const h = THREE.MathUtils.clamp(1.0 + d * 0.16, 1.4, 12);
  return new THREE.CubicBezierCurve3(p0, p0.clone().addScaledVector(UP, h), p3.clone().addScaledVector(UP, h), p3);
}
/** a jumper between two breadboard holes: down into each hole, then lying flat and straight
 *  just above the board, like a pre-bent jumper wire (not an arch) */
const JUMPER_LIFT = 0.55, JUMPER_BEND = 0.3;
function jumperCurve(p0, p3, lift = JUMPER_LIFT) {
  const y = Math.max(p0.y, p3.y) + lift;
  const t0 = new THREE.Vector3(p0.x, y, p0.z), t3 = new THREE.Vector3(p3.x, y, p3.z);
  const run = t0.distanceTo(t3);
  const r = Math.min(JUMPER_BEND, run / 2.01, (y - Math.min(p0.y, p3.y)) / 2.01);
  const dir = run > 1e-6 ? t3.clone().sub(t0).divideScalar(run) : new THREE.Vector3(1, 0, 0);
  const a1 = new THREE.Vector3(p0.x, y - r, p0.z), b1 = t0.clone().addScaledVector(dir, r);
  const b2 = t3.clone().addScaledVector(dir, -r), a2 = new THREE.Vector3(p3.x, y - r, p3.z);
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(p0, a1));
  path.add(new THREE.QuadraticBezierCurve3(a1, t0, b1));
  if (run > 2 * r + 1e-6) path.add(new THREE.LineCurve3(b1, b2));
  path.add(new THREE.QuadraticBezierCurve3(b2, t3, a2));
  path.add(new THREE.LineCurve3(a2, p3));
  return path;
}
/** how much of a straight run from p0 to p3 lies inside a footprint, as fractions of the run */
function runInside(p0, p3, x1, x2, z1, z2) {
  let t0 = 0, t1 = 1;
  for (const [d, o, lo, hi] of [[p3.x - p0.x, p0.x, x1, x2], [p3.z - p0.z, p0.z, z1, z2]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue; }
    let a = (lo - o) / d, b = (hi - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
/** a jumper whose run crosses a part is bent up and over it, so no wire ever cuts through a body.
 *  Resistors are the exception: a real jumper slides underneath their raised body, so a flat
 *  run at normal jumper height already clears the resistor without arcing over it. */
function liftOver(p0, p3) {
  let top = -Infinity;
  for (const part of parts.values()) {
    if (isBreadboardType(part.type) || (part.type === 'resistor' && part.mount)) continue;
    const b = templates[part.type]?.box;
    if (!b) continue;
    part.group.updateWorldMatrix(true, false);         // the box already has the model's own scale in it
    const m = part.group.matrixWorld;
    let x1 = Infinity, x2 = -Infinity, z1 = Infinity, z2 = -Infinity, y = -Infinity;
    for (const [x, z] of [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]]) {
      const v = new THREE.Vector3(x, b.max.y, z).applyMatrix4(m);
      x1 = Math.min(x1, v.x); x2 = Math.max(x2, v.x); z1 = Math.min(z1, v.z); z2 = Math.max(z2, v.z); y = Math.max(y, v.y);
    }
    const span = runInside(p0, p3, x1, x2, z1, z2);
    if (!span || (span[0] <= 0 && span[1] >= 1)) continue;      // no crossing, or both ends are under the part
    top = Math.max(top, y);
  }
  return top > -Infinity ? top - Math.max(p0.y, p3.y) + 0.45 : JUMPER_LIFT;
}
function wireCurve(p0, p3, flat) { return flat ? jumperCurve(p0, p3, liftOver(p0, p3)) : cableCurve(p0, p3); }
/** a custom-routed wire: a smooth, bendable polyline through the endpoints and route joints */
function routedCurve(points) {
  const pts = [];
  for (const p of points) {
    if (!pts.length || p.distanceTo(pts[pts.length - 1]) > 1e-4) pts.push(p.clone());
  }
  if (pts.length < 2) pts.push(points[points.length - 1].clone());
  const path = new THREE.CurvePath();
  if (pts.length === 2) { path.add(new THREE.LineCurve3(pts[0], pts[1])); return path; }
  let cur = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1], p = pts[i], next = pts[i + 1];
    const vin = p.clone().sub(prev), vout = next.clone().sub(p);
    const lin = vin.length(), lout = vout.length();
    const r = Math.min(0.5, lin * 0.45, lout * 0.45);
    const a = p.clone().addScaledVector(vin.divideScalar(lin), -r);
    const b = p.clone().addScaledVector(vout.divideScalar(lout), r);
    if (cur.distanceTo(a) > 1e-5) path.add(new THREE.LineCurve3(cur, a));
    path.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
    cur = b;
  }
  const last = pts[pts.length - 1];
  if (cur.distanceTo(last) > 1e-5) path.add(new THREE.LineCurve3(cur, last));
  return path;
}
/** the world points a wire passes through: start, each route joint, end */
function wireRoutePoints(w) {
  return [epWorld(w.a), ...w.joints.map(j => new THREE.Vector3(j.x, j.y, j.z)), epWorld(w.b)];
}
/** where the faint "add joint" handles sit: one at the middle of every stretch between route points */
function wireRouteMidpoints(w) {
  if (!w.curve) return [];
  const count = w.joints.length + 1;
  const out = [];
  for (let k = 0; k < count; k++) out.push({ index: k, pos: w.curve.getPointAt((k + 0.5) / count) });
  return out;
}
function buildWire(w) {
  const p0 = epWorld(w.a), p3 = epWorld(w.b);
  const flat = w.a.kind === 'hole' && w.b.kind === 'hole';
  const routed = w.joints.length > 0;
  if (routed) w.curve = routedCurve([p0, ...w.joints.map(j => new THREE.Vector3(j.x, j.y, j.z)), p3]);
  else w.curve = wireCurve(p0, p3, flat);
  w.length = w.curve.getLength();
  w.mesh.geometry.dispose();
  const segs = routed ? Math.max(48, Math.min(360, Math.round(w.length * 4) + 32))
    : flat ? Math.max(32, Math.min(200, Math.round(w.length * 6) + 24)) : Math.max(24, Math.min(96, Math.round(w.length * 2)));
  w.mesh.geometry = new THREE.TubeGeometry(w.curve, segs, flat ? 0.15 : 0.2, 8, false);
  w.ends[0].position.copy(p0);
  w.ends[1].position.copy(p3);
}
function updateAllWires() {
  for (const w of wires.values()) buildWire(w);
  refreshWireHandles();
}
function removeWire(w) {
  scene.remove(w.mesh, ...w.ends);
  w.mesh.geometry.dispose();
  w.mesh.material.dispose();
  wires.delete(w.id);
  if (selected?.kind === 'wire' && selected.id === w.id) select(null);
  else if (inGroup('wire', w.id)) selectMany(group.filter(g => g.kind !== 'wire' || g.id !== w.id));
  else refreshWireHandles();
  refreshPickLists();
}

// ---- route joints: handles for bending selected wires around parts and tight spaces
const jointGeo = new THREE.SphereGeometry(0.38, 16, 12);
const midHandleGeo = new THREE.OctahedronGeometry(0.34, 0);
const jointMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, depthTest: false, transparent: true, opacity: 0.96 });
const midHandleMat = new THREE.MeshBasicMaterial({ color: 0x18d2c4, depthTest: false, transparent: true, opacity: 0.95 });
const liftGeo = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 1], [0.42, 1], [0, 1.75]].map(([x, y]) => new THREE.Vector2(x, y)), 16);   // an arrow standing on the joint
const LIFT_GAP = 0.55;
const wireHandleGroup = new THREE.Group();
wireHandleGroup.renderOrder = 12;
scene.add(wireHandleGroup);
let handleMeshes = [];
function refreshWireHandles() {
  for (const m of handleMeshes) wireHandleGroup.remove(m);
  handleMeshes = [];
  if (simMode || readOnly || view === '2d' || selected?.kind !== 'wire') return;
  const w = wires.get(selected.id);
  if (!w) return;
  w.joints.forEach((j, index) => {
    const m = new THREE.Mesh(jointGeo, jointMat);
    m.position.set(j.x, j.y, j.z);
    m.renderOrder = 13;
    m.userData = { handle: 'joint', wireId: w.id, index };
    wireHandleGroup.add(m);
    handleMeshes.push(m);
    if (view === 'flat') return;                       // seen from straight above, up has no direction
    const up = new THREE.Mesh(liftGeo, jointMat);
    up.position.set(j.x, j.y + LIFT_GAP, j.z);
    up.renderOrder = 13;
    up.userData = { handle: 'lift', wireId: w.id, index };
    wireHandleGroup.add(up);
    handleMeshes.push(up);
  });
  for (const mid of wireRouteMidpoints(w)) {
    const m = new THREE.Mesh(midHandleGeo, midHandleMat);
    m.position.copy(mid.pos);
    m.renderOrder = 12;
    m.userData = { handle: 'mid', wireId: w.id, index: mid.index };
    wireHandleGroup.add(m);
    handleMeshes.push(m);
  }
}
/** zoomed out, the handles grow so they stay big enough to grab */
function sizeWireHandles() {
  for (const m of handleMeshes) {
    const { handle, wireId, index } = m.userData;
    const j = handle === 'lift' ? wires.get(wireId)?.joints[index] : null;
    const k = view === 'flat' ? 1 : THREE.MathUtils.clamp(camera.position.distanceTo(m.position) / 55, 1, 3);
    m.scale.setScalar(k);
    if (j) m.position.y = j.y + LIFT_GAP * k;
  }
}
function handleHit() {
  if (!handleMeshes.length) return null;
  const hits = ray.intersectObjects(handleMeshes, false);
  return hits[0] ? { ...hits[0].object.userData, point: hits[0].point } : null;
}
function wireJointTip(handle, w, index) {
  if (handle === 'mid') return view === 'flat' ? 'Drag to bend the wire here' : 'Drag up to lift the wire, sideways to bend it';
  const j = w?.joints?.[index];
  return `Joint ${index + 1}${j ? ` · height ${j.y.toFixed(2)}` : ''} · ${handle === 'lift' ? 'drag up or down' : 'drag to move'} · right-click to remove`;
}

const previewMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, emissive: 0x1e88e5, emissiveIntensity: 0.4, transparent: true, opacity: 0.7 });
const preview = new THREE.Mesh(new THREE.BufferGeometry(), previewMat);
preview.visible = false;
scene.add(preview);
function wiringCurve(fromEp, target, joints = []) {
  const p0 = epWorld(fromEp);
  if (joints.length) return routedCurve([p0, ...joints.map(j => new THREE.Vector3(j.x, j.y, j.z)), target]);
  return wireCurve(p0, target, fromEp.kind === 'hole');
}
function updatePreview(target) {
  if (!wiringFrom || !target) { preview.visible = false; return; }
  preview.geometry.dispose();
  preview.geometry = new THREE.TubeGeometry(wiringCurve(wiringFrom, target, wiringJoints), wiringJoints.length ? 160 : 64, 0.15, 8, false);
  preview.visible = true;
}

// =================================================================== hole highlights (connected strip)
const HL_MAX = 64;
const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
const hl = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2), hlMat, HL_MAX);
hl.count = 0;
hl.frustumCulled = false;
hl.renderOrder = 2;
scene.add(hl);
const tmpM = new THREE.Matrix4();
const C_GROUP = new THREE.Color(0x45c96a), C_HOLE = new THREE.Color(0x1e88e5);
function showHighlight(board, hole) {
  if (!board || !hole) { hl.count = 0; return; }
  let n = 0;
  for (const h of holesByGroup.get(hole.group)) {
    if (n >= HL_MAX) break;
    tmpM.makeTranslation(h.x, layout.topY + 0.02, h.z).premultiply(board.group.matrixWorld);
    hl.setMatrixAt(n, tmpM);
    hl.setColorAt(n, h === hole ? C_HOLE : C_GROUP);
    n++;
  }
  hl.count = n;
  hl.instanceMatrix.needsUpdate = true;
  hl.instanceColor.needsUpdate = true;
}

// =================================================================== current flow
// Every wire that carries current glows, with beads running along it in the direction
// the current moves. flow.js keeps the beads in step from one wire to the next.
const MAX_DOTS = 4000;
const FLOW_COLOR = new THREE.Color(0xffb43c);

const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshBasicMaterial({ color: EMBED_ANY ? 0xffc928 : 0xffffff, toneMapped: false }), MAX_DOTS);
beads.count = 0;
beads.frustumCulled = false;
beads.raycast = () => {};                 // clicks go to the wire underneath
const beadAt = new THREE.Matrix4();
scene.add(beads);

let flowPrev = 0;
function updateFlow(time, settle = false) {
  const dt = Math.min(0.08, Math.max(0, time - flowPrev));
  flowPrev = time;
  const items = [];
  for (const w of wires.values()) {
    const even = simClock?.flows;                        // in a blinking circuit even the small timing currents show
    const I = showFlow && netResult && !stage?.falling ? (simClock?.flows?.get('w' + w.id) ?? netResult.current.get('w' + w.id) ?? 0) : 0;
    const A = Math.abs(I);
    const live = A > (even ? 5e-6 : 0.0002);
    const sel = (selected?.kind === 'wire' && selected.id === w.id) || inGroup('wire', w.id);
    // with the display switched off the beads go at once; a circuit that stops lets them fade
    if (!showFlow) w.flow.level = 0;
    items.push({ w, flow: w.flow, amps: I, speed: live ? Math.min(16, 1.6 + 2.4 * Math.log10(1 + A * 1000)) : 0 });
    if (live) {
      const energy = 1 + 3.2 * Math.log10(1 + A * 1000);          // quietly small for µA, strong for amps
      const pulse = 0.85 + 0.15 * Math.sin(time * 5 + w.id * 1.7);
      w.mesh.material.emissive.copy(FLOW_COLOR);
      w.mesh.material.emissiveIntensity = Math.max(sel ? 0.5 : 0, Math.min(2.6, 0.55 + energy * 0.18) * pulse);
      w.flowOn = true;
    } else if (w.flowOn) {
      w.flowOn = false;
      w.mesh.material.emissive.set(w.color);
      w.mesh.material.emissiveIntensity = sel ? 0.5 : 0;
    }
  }
  stepFlows(items, dt, settle);
  let n = 0;
  for (const { w, flow } of items) {
    if (!flow.level || !w.curve) continue;
    const count = beadCount(w.length);
    for (let k = 0; k < count && n < MAX_DOTS; k++) {
      const s = (k + flow.phase) / count, size = beadSize(flow, s, w.length, count);
      if (size > 0.01) beads.setMatrixAt(n++, beadAt.makeScale(size, size, size).setPosition(w.curve.getPointAt(s)));
    }
  }
  beads.count = n;
  beads.instanceMatrix.needsUpdate = true;
}

// smoke
const fx = [];
function smoke(pos, count = 10, dark = false) {
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: dark ? 0x555555 : 0x9a9a9a }));
    s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
    s.scale.setScalar(1);
    scene.add(s);
    fx.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.2), life: 0, max: 2 + Math.random() });
  }
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life += dt;
    const t = f.life / f.max;
    if (t >= 1) { scene.remove(f.s); f.s.material.dispose(); fx.splice(i, 1); continue; }
    f.s.position.addScaledVector(f.v, dt);
    f.s.scale.setScalar(1 + t * 5);
    f.s.material.opacity = 0.6 * (1 - t);
  }
}

// =================================================================== simulation
/** union-find over breadboard strips, legs sitting in holes and wires: which points are connected */
function connectivity(live) {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(k) !== r) { const nx = parent.get(k); parent.set(k, r); k = nx; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const epKey = ep => (ep.kind === 'hole' ? `B${ep.board}:${ep.hole}` : `P${ep.part}:${ep.pin}`);
  for (const b of live.filter(p => isBreadboardType(p.type))) {
    for (const h of holesForBoard(b)) union(`B${b.id}:${h.key}`, `B${b.id}:G:${h.group}`);
  }
  for (const p of live) {
    if (!p.mount) continue;
    const board = parts.get(p.mount);
    for (const pin of Object.keys(p.pins)) {
      const h = holeAtWorld(board, pinWorld(p, pin));
      if (h) union(`P${p.id}:${pin}`, `B${board.id}:${h.key}`);
    }
  }
  return { find, union, epKey };
}

const isChip = p => p.type === 'ic14' || p.type === 'ic16';
const ldrOhms = p => Math.max(50, Math.round(SPECS.ldr.rMid * Math.pow(50 / Math.max(1, Math.min(100, p.props.light ?? 50)), SPECS.ldr.dark)));
const thermOhms = p => Math.round(SPECS.thermistor.r25 * Math.exp(SPECS.thermistor.beta * (1 / (273.15 + Math.max(-20, Math.min(120, p.props.temp ?? 25))) - 1 / 298.15)));
const RGB_CH = ['r', 'g', 'b'];
const RGB_VF = { r: 1.8, g: 2.2, b: 3.0 };
const isSensorModule = t => t === 'pir' || t === 'ir' || t === 'sound' || t === 'soil' || t === 'hall' || t === 'captouch' || t === 'mq2';
const sensorOut = p => {
  if (p.type === 'pir') return p.props.motion ? SPECS.sensor.vOut : 0;
  if (p.type === 'ir') return p.props.obstacle ? 0.05 : SPECS.sensor.vOut;
  if (p.type === 'sound') return SPECS.sensor.vOut * Math.max(0, Math.min(100, p.props.level ?? 50)) / 100;
  if (p.type === 'soil') return SPECS.sensor.vOut * Math.max(0, Math.min(100, p.props.moisture ?? 40)) / 100;
  if (p.type === 'hall') return p.props.field ? 0.05 : SPECS.sensor.vOut;
  if (p.type === 'captouch') return p.props.touched ? SPECS.sensor.vOut : 0;
  if (p.type === 'mq2') return 0.1 + 4.4 * Math.max(0, Math.min(100, p.props.gas ?? 0)) / 100;
  return 0;
};


// =================================================================== Phase 3 helpers
const NEW_PART_TYPES = new Set(['m2560','nano','leonardo','esp32','esp8266','pico','atmega328p','miniboard','halfboard','solderboard','perfboard','protoboard','bbps','jumpers','transformer','timer555','dff7474','adder7483','l293d','l298n','hcsr04','dht11','bmp280','ds18b20','rotaryencoder','joystick','rfid','hcsr501','hc05','nrf24','ds3231','microsd','lcd1602','lcd2004','oled096','oled130','tft24','tft35','nokia5110','epaper','seg4','matrix8x8','stepper','bldc','neopixel','aabattery','usbpower','barreljack']);
const isExtraType = t => NEW_PART_TYPES.has(t);
const DISPLAY_TYPES = new Set(['lcd1602','lcd2004','oled096','oled130','tft24','tft35','nokia5110','epaper']);
const DISPLAY_STYLE = {
  lcd1602: { bg: '#1b6fa8', fg: '#f2f8ff', dim: '#0c2a3d', size: 30, cols: 16, rows: 2 },
  lcd2004: { bg: '#1b6fa8', fg: '#f2f8ff', dim: '#0c2a3d', size: 24, cols: 20, rows: 4 },
  oled096: { bg: '#000000', fg: '#5fd7ff', dim: '#05141c', size: 24, cols: 16, rows: 3 },
  oled130: { bg: '#000000', fg: '#ffffff', dim: '#05141c', size: 24, cols: 16, rows: 3 },
  tft24: { bg: '#12203a', fg: '#e8f4ff', dim: '#081018', size: 30, cols: 16, rows: 3 },
  tft35: { bg: '#12203a', fg: '#e8f4ff', dim: '#081018', size: 32, cols: 16, rows: 3 },
  nokia5110: { bg: '#c9d4c0', fg: '#1a2a1a', dim: '#8f9a8a', size: 24, cols: 14, rows: 3 },
  epaper: { bg: '#f2f0e6', fg: '#222222', dim: '#c9c7bd', size: 24, cols: 16, rows: 3 },
};
const MOD_CFG = {
  hcsr04: { pins: ['vcc', 'gnd', 'trig', 'echo'], read: (v) => ({ trig: v('trig') }), outputs: (p, s) => ({ echo: (s.trig ?? 0) > 2 ? 3.3 : 0.05 }) },
  dht11: { pins: ['vcc', 'gnd', 'out'], read: (v, p) => ({ temp: p.props.temp ?? 24, humidity: p.props.humidity ?? 50 }), outputs: (p, s) => ({ out: 3.3 * Math.max(0, Math.min(1, (s.temp ?? 24) / 60)) }) },
  ds18b20: { pins: ['vcc', 'gnd', 'out'], read: (v, p) => ({ temp: p.props.temp ?? 25 }), outputs: (p, s) => ({ out: 3.3 * Math.max(0, Math.min(1, ((s.temp ?? 25) + 10) / 95)) }) },
  bmp280: { pins: ['vcc', 'gnd', 'sda', 'scl'], read: (v, p) => ({ pressure: p.props.pressure ?? 1013 }) },
  rotaryencoder: { pins: ['vcc', 'gnd', 'clk', 'dt', 'sw'], read: (v, p) => ({ turn: Math.max(0, Math.min(3, Math.round(p.props.turn ?? 0))), pressed: !!p.props.pressed }), outputs: (p, s) => ({ clk: (s.turn === 1 || s.turn === 2) ? 3.3 : 0.05, dt: (s.turn === 2 || s.turn === 3) ? 3.3 : 0.05, sw: s.pressed ? 0.05 : 3.3 }) },
  joystick: { pins: ['vcc', 'gnd', 'vrx', 'vry', 'sw'], read: (v, p) => ({ x: Math.max(0, Math.min(100, p.props.x ?? 50)), y: Math.max(0, Math.min(100, p.props.y ?? 50)), pressed: !!p.props.pressed }), outputs: (p, s) => ({ vrx: 3.3 * s.x / 100, vry: 3.3 * s.y / 100, sw: s.pressed ? 0.05 : 3.3 }) },
  rfid: { pins: ['vcc', 'gnd', 'sda', 'sck', 'mosi', 'miso', 'irq', 'rst'], read: (v, p) => ({ card: !!p.props.card }), outputs: (p, s) => ({ irq: s.card ? 0.05 : 3.3 }) },
  hcsr501: { pins: ['vcc', 'gnd', 'out'], read: (v, p) => ({ motion: !!p.props.motion }), outputs: (p, s) => ({ out: s.motion ? 3.3 : 0.05 }) },
  hc05: { pins: ['vcc', 'gnd', 'txd', 'rxd', 'state', 'en'], read: (v, p) => ({ connected: !!p.props.connected }), outputs: (p, s) => ({ txd: 3.3, state: s.connected ? 3.3 : 0.05 }) },
  nrf24: { pins: ['gnd', 'vcc', 'ce', 'csn', 'sck', 'mosi', 'miso', 'irq'], read: (v, p) => ({ link: !!p.props.link }), outputs: (p, s) => ({ irq: s.link ? 3.3 : 0.05 }) },
  ds3231: { pins: ['32k', 'sqw', 'scl', 'sda', 'vcc', 'gnd'], read: (v, p) => ({ time: String(p.props.time ?? '12:00') }), outputs: (p, s) => ({ sqw: 3.3, '32k': 3.3 }) },
  microsd: { pins: ['vcc', 'gnd', 'cs', 'mosi', 'clk', 'miso'], read: (v, p) => ({ card: !!p.props.card }) },
};
const SEG4_PINS = ['d1', 'd2', 'd3', 'd4', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
const MATRIX_PINS = [...Array.from({ length: 8 }, (_, i) => `r${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `c${i + 1}`)];
const EXTRA_OUT_PINS = { l293d: ['3', '6', '11', '14'], l298n: ['out1', 'out2', 'out3', 'out4'] };

function initScreen(part, model) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  part.screen = { cv, ctx, tex };
  model.traverse(o => {
    if (o.isMesh && o.material?.name === 'Display_Screen') {
      o.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    }
  });
}
function drawDisplayCanvas(p, powered, r) {
  const sc = p.screen; if (!sc) return;
  const ctx = sc.ctx;
  if (DISPLAY_TYPES.has(p.type)) {
    const st = DISPLAY_STYLE[p.type];
    ctx.fillStyle = powered ? st.bg : st.dim;
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = powered ? st.fg : st.dim;
    ctx.textBaseline = 'middle';
    const lines = String(p.props.text ?? '').split(/\n/).slice(0, st.rows);
    const lh = 160 / st.rows;
    lines.forEach((line, i) => {
      let size = st.size;
      ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
      while (ctx.measureText(line).width > 244 && size > 8) { size -= 1; ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`; }
      ctx.fillText(line.slice(0, st.cols), 8, lh * (i + 0.5));
    });
  } else if (p.type === 'seg4') {
    ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, 256, 160);
    const segs = { a: [0.1, 0, 0.9, 0], b: [1, 0.08, 1, 0.5], c: [1, 0.5, 1, 0.92], d: [0.1, 1, 0.9, 1], e: [0, 0.5, 0, 0.92], f: [0, 0.08, 0, 0.5], g: [0.1, 0.5, 0.9, 0.5] };
    const col = LED_COLORS[p.props.color]?.hex ?? '#ff3b2f';
    for (let d = 0; d < 4; d++) {
      const ox = 12 + d * 60, oy = 18, w = 44, h = 120;
      const lit = r?.digits?.[d] ?? '';
      for (const [sKey, [x1, y1, x2, y2]] of Object.entries(segs)) {
        ctx.strokeStyle = lit.includes(sKey) ? col : '#2a2a30';
        ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ox + x1 * w, oy + y1 * h); ctx.lineTo(ox + x2 * w, oy + y2 * h); ctx.stroke();
      }
    }
  } else if (p.type === 'matrix8x8') {
    ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, 256, 160);
    const cells = r?.cells ?? [];
    const col = LED_COLORS[p.props.color]?.hex ?? '#ff3b2f';
    const cell = 17, ox = 36, oy = 12;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      ctx.fillStyle = cells[r]?.[c] ? col : '#22222a';
      ctx.beginPath(); ctx.arc(ox + c * cell + cell / 2, oy + r * cell + cell / 2, cell * 0.38, 0, Math.PI * 2); ctx.fill();
    }
  }
  sc.tex.needsUpdate = true;
}

function boardNote(p) {
  const t = p.type;
  if (t === 'miniboard') return `<p class="note">A <b>mini breadboard</b> has 170 holes: 17 columns of 5-hole strips (a–e and f–j) with a centre channel, and <b>no power rails</b>. Parts plug into it and snap to its holes exactly like the full-size board. Column numbers shown in tips follow the full-board numbering.</p>`;
  if (t === 'halfboard') return `<p class="note">A <b>half-size breadboard</b> has 400 holes: 30 columns of 5-hole strips plus shorter + and − power rails along the edges. Parts plug into it and snap to its holes exactly like the full-size board.</p>`;
  if (t === 'solderboard') return `<p class="note">A <b>solderable breadboard</b> has the same layout as a breadboard but strips are joined permanently with solder. Electrically it is a blank insulating board until you solder parts and wires to its pads.</p>`;
  if (t === 'perfboard') return `<p class="note">A <b>perfboard</b> is a grid of isolated copper pads. Each hole is independent, so you join them with solder bridges and wires. Shown here as a blank prototyping board.</p>`;
  if (t === 'protoboard') return `<p class="note">A <b>PCB prototype board</b> is a blank copper-clad board with pre-drilled pads for building a permanent circuit. Nothing is connected yet — it is the physical base you solder parts onto.</p>`;
  if (t === 'jumpers') return `<p class="note">A <b>jumper wire set</b> with four insulated jumpers that really conduct. Jumper 1 joins <b>L1</b> to <b>R1</b>, jumper 2 joins <b>L2</b> to <b>R2</b>, and so on. Drop the pack on the breadboard so its eight ends land in holes, or click any end and run a wire to a pin. It works anywhere a plain wire does — and current flows through it in Simulate mode.</p>`;
  if (t === 'bbps') return `<p class="note">The <b>breadboard power supply module</b> plugs into a breadboard's power rails and feeds them from a DC adapter. Here its <b>5v</b> pin outputs 5 V, its <b>3v3</b> pin outputs 3.3 V and <b>gnd</b> is the shared ground.</p>`;
  if (t === 'barreljack') return `<p class="note">A <b>DC barrel jack</b> is the socket a wall adapter plugs into. Its two terminals are <b>center (+)</b> and <b>sleeve (−)</b>; wire them to your circuit's input. It does not generate power itself.</p>`;
  if (t === 'transformer') return `<p class="note">A <b>transformer</b> has two separate windings on one iron core (primary and secondary). It only passes <b>alternating current</b>: at DC the windings are just wire resistance, so no voltage appears on the secondary. Here primary ≈ 40 Ω and secondary ≈ 2 Ω.</p>`;
  return '';
}

function extraInspector(p, r, row) {
  const t = p.type;
  const slider = (prop, label, unit, min, max, val, step = 1) => `<div class="label">${label}: <span data-sliderlabel="${prop}">${val}${unit}</span></div><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-slider="${prop}" data-unit="${unit}" class="range">`;
  const boolChip = (prop, label, onText, offText) => `<div class="chips"><button class="chip ${p.props[prop] ? 'sel' : ''}" data-boolprop="${prop}">${p.props[prop] ? onText : offText}</button></div>`;
  const typeChanges = { m2560: 'Mega 2560', nano: 'Nano', leonardo: 'Leonardo', esp32: 'ESP32 DevKit', esp8266: 'NodeMCU', pico: 'Pico' };
  if (typeChanges[t]) return `<p class="note">This model uses the same simplified pin header as the Uno in this app — <b>5v, 3v3, gnd, vin</b> plus <b>D0–D13</b> and <b>A0–A5</b> — so programs and circuits behave like the Arduino board. Set each pin to <b>H</b> (drive high), <b>L</b> (pull low) or <b>X</b> (input) exactly like the Uno.</p>`;
  if (t === 'atmega328p') return row('Supply (pin 7–8)', r.powered ? fmtV(r.voltage ?? 0) : 'Off') + row('GND pins', '8, 22') + `<p class="note">The <b>ATmega328P</b> is the 28-pin microcontroller chip at the heart of the Arduino Uno. It needs about 5 V between VCC (pin 7) and GND (pin 8). Its I/O pins belong to ports B, C and D; flashing a program onto it is what the Arduino IDE does for the Uno board.</p>`;
  if (['miniboard','halfboard','solderboard','perfboard','protoboard','jumpers','bbps','barreljack','transformer'].includes(t)) return boardNote(p);
  if (t === 'hcsr04') return slider('distance', 'Distance to object', ' cm', 2, 400, p.props.distance ?? 50) + row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('TRIG input', fmtV(r.trig ?? 0)) + row('ECHO output', `${(r.outs?.echo ?? 0) > 1.5 ? 'HIGH' : 'LOW'} · ${fmtV(r.outs?.echo ?? 0)}`) + `<p class="note">The <b>HC-SR04</b> sends a 40 kHz ultrasonic ping from its left cylinder when <b>TRIG</b> goes HIGH, then holds <b>ECHO</b> HIGH for a time proportional to the distance. Here ECHO goes HIGH whenever TRIG is high while powered, and the distance slider shows the object's range.</p>`;
  if (t === 'dht11') return slider('temp', 'Temperature', ' °C', 0, 50, p.props.temp ?? 24) + slider('humidity', 'Humidity', ' %', 20, 95, p.props.humidity ?? 50) + row('Supply', r.powered ? 'On' : 'Off') + row('DATA voltage', fmtV(r.outs?.out ?? 0)) + `<p class="note">A <b>DHT11</b> measures temperature and humidity. In real life it sends a digital pulse train on its DATA pin; this simulator represents the DATA pin as an analog voltage that rises with temperature so you can wire it to comparators and pins.</p>`;
  if (t === 'ds18b20') return slider('temp', 'Temperature', ' °C', -10, 85, p.props.temp ?? 25) + row('Supply', r.powered ? 'On' : 'Off') + row('OUT voltage', fmtV(r.outs?.out ?? 0)) + `<p class="note">The <b>DS18B20</b> is a digital thermometer (1-Wire bus, −55 to +125 °C, 0.5 °C steps). Its OUT voltage here maps −10 °C to 0 V and +85 °C to 3.3 V so you can feed it into an analog input or comparator.</p>`;
  if (t === 'bmp280') return slider('pressure', 'Pressure', ' hPa', 900, 1100, p.props.pressure ?? 1013) + row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Reading', `${p.props.pressure ?? 1013} hPa`) + `<p class="note">The <b>BMP280</b> measures barometric pressure over I²C (SDA/SCL). Sea-level pressure is about 1013 hPa; higher pressure usually means fair weather, lower pressure means storms.</p>`;
  if (t === 'rotaryencoder') return `<div class="label">Quadrature step (turn the knob)</div><div class="chips">${[0,1,2,3].map(n => `<button class="chip ${(r.turn ?? 0) === n ? 'sel' : ''}" data-enc="${n}">${n}</button>`).join('')}</div>` + `<div class="label">Push switch</div>` + boolChip('pressed', 'pressed', 'Pressed', 'Released') + row('Supply', r.powered ? 'On' : 'Off') + row('CLK / DT', `${fmtV(r.outs?.clk ?? 0)} / ${fmtV(r.outs?.dt ?? 0)}`) + row('SW', `${(r.outs?.sw ?? 0) < 1.5 ? 'LOW · pressed' : 'HIGH'}`) + `<p class="note">A <b>rotary encoder</b> outputs two square waves (CLK and DT) 90° out of phase as you turn it. By checking which changes first, a microcontroller knows the direction. The push switch (SW) is active low.</p>`;
  if (t === 'joystick') return slider('x', 'X axis', '%', 0, 100, p.props.x ?? 50) + slider('y', 'Y axis', '%', 0, 100, p.props.y ?? 50) + `<div class="label">Push switch</div>` + boolChip('pressed', 'pressed', 'Pressed', 'Released') + row('Supply', r.powered ? 'On' : 'Off') + row('VRX / VRY', `${fmtV(r.outs?.vrx ?? 0)} / ${fmtV(r.outs?.vry ?? 0)}`) + row('SW', `${(r.outs?.sw ?? 0) < 1.5 ? 'LOW · pressed' : 'HIGH'}`) + `<p class="note">The <b>joystick module</b> is two potentiometers (X and Y) plus a push switch. At rest each axis outputs half the supply (~1.65 V); moving the stick swings VRX or VRY toward 0 V or 3.3 V.</p>`;
  if (t === 'rfid') return `<div class="label">RFID card</div>` + boolChip('card', 'card', 'Card present', 'No card') + row('Supply (3.3 V)', r.powered ? 'On' : 'Off (needs 3 V+)') + row('IRQ', `${(r.outs?.irq ?? 0) < 1.5 ? 'LOW · card read' : 'HIGH'}`) + `<p class="note">The <b>RC522</b> reads 13.56 MHz RFID tags and talks over SPI (SDA/SCK/MOSI/MISO). When a tag comes close it pulls <b>IRQ</b> LOW and sends its ID. It needs 3.3 V power.</p>`;
  if (t === 'hcsr501') return `<div class="label">Sensing</div>` + boolChip('motion', 'motion', 'Motion detected', 'No motion') + row('Supply', r.powered ? 'On' : 'Off') + row('OUT', `${(r.outs?.out ?? 0) > 1.5 ? 'HIGH · motion' : 'LOW · clear'}`) + `<p class="note">The <b>HC-SR501</b> is a PIR motion module with a large white Fresnel dome, adjustable sensitivity and delay pots. Its output goes <b>HIGH (3.3 V)</b> while it sees warm motion.</p>`;
  if (t === 'hc05') return `<div class="label">Bluetooth link</div>` + boolChip('connected', 'connected', 'Paired', 'Not paired') + row('Supply', r.powered ? 'On' : 'Off') + row('TXD / STATE', `${fmtV(r.outs?.txd ?? 0)} / ${fmtV(r.outs?.state ?? 0)}`) + `<p class="note">The <b>HC-05</b> is a serial Bluetooth module: it bridges UART (TXD/RXD) to a wireless link. STATE goes HIGH when another device is paired.</p>`;
  if (t === 'nrf24') return `<div class="label">Radio link</div>` + boolChip('link', 'link', 'Linked', 'No link') + row('Supply', r.powered ? 'On' : 'Off') + row('IRQ', `${(r.outs?.irq ?? 0) > 1.5 ? 'HIGH · data ready' : 'LOW'}`) + `<p class="note">The <b>NRF24L01</b> is a 2.4 GHz SPI radio transceiver for short-range wireless links between boards. IRQ goes HIGH here when its link is up.</p>`;
  if (t === 'ds3231') return `<div class="label">Time</div><div class="chips"><input data-textprop="time" maxlength="8" value="${esc(String(p.props.time ?? '12:00'))}" style="width:90px"></div>` + row('Supply', r.powered ? 'On' : 'Off') + row('SQW / 32K', `${fmtV(r.outs?.sqw ?? 0)} / ${fmtV(r.outs?.['32k'] ?? 0)}`) + `<p class="note">The <b>DS3231</b> is a temperature-compensated real-time clock with a coin-cell backup. It talks I²C (SDA/SCL) and can output a 1 Hz square wave on SQW and a 32.768 kHz clock on 32K.</p>`;
  if (t === 'microsd') return `<div class="label">Card</div>` + boolChip('card', 'card', 'Card inserted', 'No card') + row('Supply', r.powered ? 'On' : 'Off') + `<p class="note">A <b>MicroSD card module</b> lets a microcontroller read and write files over SPI (CS, MOSI, CLK, MISO). It needs 3.3 V on its logic pins.</p>`;
  if (DISPLAY_TYPES.has(t)) {
    return `<div class="label">Text to show</div><div class="chips"><input data-textprop="text" maxlength="60" value="${esc(String(p.props.text ?? ''))}" style="width:100%"></div>` + row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Interface', 'I²C · SDA / SCL') + `<p class="note">This <b>${esc(INFO[t].name)}</b> turns on when powered through VCC and GND and shows the text above on its screen. Real modules receive their pixels over I²C/SPI from a microcontroller; edit the text here to preview what the display would show.</p>`;
  }
  if (t === 'seg4') {
    const digits = (r.digits ?? []).map(d => d || ' ').join(' ');
    return `<div class="label">Type</div><div class="chips">${['anode', 'cathode'].map(c => `<button class="chip ${c === p.props.common ? 'sel' : ''}" data-s4common="${c}">Common ${c}</button>`).join('')}</div>` + `<div class="label">Color</div><div class="swatches">${Object.entries(LED_COLORS).map(([k, c]) => `<div class="swatch ${k === p.props.color ? 'sel' : ''}" data-s4color="${k}" title="${c.label}" style="background:${c.hex}"></div>`).join('')}</div>` + row('Digits lit', digits.trim() || 'none') + row('Total current', fmtI(r.current ?? 0)) + `<p class="note">A <b>4-digit 7-segment display</b> shares segments a–g and dp across all four digits; pins D1–D4 choose which digit is active. Drive a segment pin HIGH and a digit pin LOW (common cathode) with resistors to light it. With 12 pins you only need 4 resistors, but a real display is scanned digit by digit very fast.</p>`;
  }
  if (t === 'matrix8x8') {
    return `<div class="label">Color</div><div class="swatches">${Object.entries(LED_COLORS).map(([k, c]) => `<div class="swatch ${k === p.props.color ? 'sel' : ''}" data-mxcolor="${k}" title="${c.label}" style="background:${c.hex}"></div>`).join('')}</div>` + row('LEDs lit', r.lit ?? 0) + row('Total current', fmtI(r.current ?? 0)) + `<p class="note">An <b>8×8 LED matrix</b> has 64 LEDs at the crossings of 8 row pins and 8 column pins. Driving a row HIGH and a column LOW lights that dot. Like a keypad, multiplexing lets 16 pins control 64 LEDs.</p>`;
  }
  if (t === 'timer555') {
    return row('Supply (pin 8)', r.powered ? fmtV(r.vcc ?? 0) : 'Off') + row('Output (pin 3)', r.high ? 'HIGH' : 'LOW') + row('Output voltage', fmtV(r.voltage ?? 0)) + row('Trigger / Threshold', `${fmtV(r.trig ?? 0)} / ${fmtV(r.thresh ?? 0)}`) + row('Discharge (pin 7)', r.high ? 'Open' : 'Pulling to GND') + `<p class="note">The <b>555 timer</b> compares its TRIGGER and THRESHOLD pins with 1/3 and 2/3 of its supply. A LOW on TRIG sets the output HIGH; when THRESHOLD rises above 2/3 VCC the output goes LOW and the open-collector DISCHARGE pin pulls to ground. Reset (pin 4) active LOW forces the output LOW. In this static simulator it works as a latching threshold detector — add an RC network to build real flashers and one-shots.</p>`;
  }
  if (t === 'dff7474') {
    return row('Supply (pin 14)', r.powered ? fmtV(r.vcc ?? 0) : 'Off') + row('Flip-flop 1', `D = ${r.d1 ? 1 : 0} · CLK = ${r.clk1 ? 1 : 0} · Q = ${r.q1 ? 1 : 0}`) + row('Flip-flop 2', `D = ${r.d2 ? 1 : 0} · CLK = ${r.clk2 ? 1 : 0} · Q = ${r.q2 ? 1 : 0}`) + `<p class="note">The <b>7474</b> holds two D-type flip-flops. It stores the value on D: when the clock is HIGH the stored bit follows D, and when the clock goes LOW the value is frozen on Q (with Q̄ always inverted). Active-low PRESET sets Q = 1 and active-low CLEAR resets Q = 0. This simulator uses a level-sensitive model so you can watch bits being captured.</p>`;
  }
  if (t === 'adder7483') {
    return row('Supply (pin 16)', r.powered ? fmtV(r.vcc ?? 0) : 'Off') + row('Inputs A / B', `${r.a ?? 0} + ${r.b ?? 0} + carry ${r.cin ?? 0}`) + row('Result', `${r.sum ?? 0} (C4 = ${r.cout ?? 0})`) + `<p class="note">The <b>7483 / 74LS283</b> adds two 4-bit binary numbers A and B plus carry-in C0 and outputs the 4-bit sum S1–S4 and carry-out C4. Pin numbers follow the 74LS283: A1–A4 = 5, 3, 14, 12; B1–B4 = 6, 2, 15, 11; C0 = 7; S1–S4 = 4, 1, 13, 10; C4 = 9.</p>`;
  }
  if (t === 'l293d') {
    return row('Logic supply (pin 16)', r.powered ? fmtV(r.vcc1 ?? 0) : 'Off') + row('Motor supply (pin 8)', fmtV(r.vcc2 ?? 0)) + row('Channel 1', `${r.outs?.[0] === 1 ? 'OUT1 HIGH' : r.outs?.[0] === 0 ? 'OUT1 LOW' : 'off'}, ${r.outs?.[1] === 1 ? 'OUT2 HIGH' : r.outs?.[1] === 0 ? 'OUT2 LOW' : 'off'}`) + row('Channel 2', `${r.outs?.[2] === 1 ? 'OUT3 HIGH' : r.outs?.[2] === 0 ? 'OUT3 LOW' : 'off'}, ${r.outs?.[3] === 1 ? 'OUT4 HIGH' : r.outs?.[3] === 0 ? 'OUT4 LOW' : 'off'}`) + `<p class="note">The <b>L293D</b> contains four half-H-bridges forming two DC motor channels. With enable 1,2EN (pin 1) HIGH, OUT1 follows 1A and OUT2 follows 2A; with 3,4EN (pin 9) HIGH, OUT3 follows 3A and OUT4 follows 4A. Outputs switch the motor supply on pin 8. Set IN1 = H, IN2 = L to spin a motor forward; swap them to reverse; both same to brake.</p>`;
  }
  if (t === 'l298n') {
    return row('Motor supply (VCC)', fmtV(r.vcc ?? 0)) + row('Channel A', `${r.outs?.[0] === 1 ? 'OUT1 HIGH' : r.outs?.[0] === 0 ? 'OUT1 LOW' : 'off'}, ${r.outs?.[1] === 1 ? 'OUT2 HIGH' : r.outs?.[1] === 0 ? 'OUT2 LOW' : 'off'}`) + row('Channel B', `${r.outs?.[2] === 1 ? 'OUT3 HIGH' : r.outs?.[2] === 0 ? 'OUT3 LOW' : 'off'}, ${r.outs?.[3] === 1 ? 'OUT4 HIGH' : r.outs?.[3] === 0 ? 'OUT4 LOW' : 'off'}`) + `<p class="note">The <b>L298N module</b> is a dual H-bridge for DC or stepper motors. ENA enables motor A, ENB enables motor B (pulled HIGH by default). With ENA high, OUT1/OUT2 follow IN1/IN2 and switch the motor supply (VCC, typically 9–12 V); IN1 = H and IN2 = L drives the motor one way, the reverse drives it the other way. Connect the motor between OUT1 and OUT2.</p>`;
  }
  if (t === 'stepper') {
    return row('Phases energised', (r.phases ?? []).filter(Boolean).join(', ') || 'none') + row('Coil current', fmtI(r.current ?? 0)) + row('Common', 'Red wire · +') + `<p class="note">This <b>unipolar stepper motor</b> has four coils sharing a common positive lead. Energising a phase pulls its coil to ground through the driver (a ULN2003/L293D). In real life the phases switch in sequence A-B-C-D to step the rotor; here energised coils hold their phases on.</p>`;
  }
  if (t === 'bldc') {
    return row('State', r.on ? 'Spinning' : 'Stopped') + row('Current', fmtI(r.current ?? 0)) + `<p class="note">A <b>brushless DC motor</b> has three phase windings (A, B, C) and no brushes: an electronic speed controller switches the phases in sequence. Here its star-connected windings show conduction when a phase is powered.</p>`;
  }
  if (t === 'neopixel') {
    return `<div class="label">Color</div><div class="swatches">${Object.entries(LED_COLORS).map(([k, c]) => `<div class="swatch ${k === p.props.color ? 'sel' : ''}" data-neocolor="${k}" title="${c.label}" style="background:${c.hex}"></div>`).join('')}</div>` + row('Supply', r.powered ? fmtV(r.voltage ?? 0) : 'Off') + row('DIN signal', fmtV(r.din ?? 0)) + row('State', r.on ? 'Lit' : 'Dark') + `<p class="note">A <b>NeoPixel strip</b> has individually addressable RGB LEDs on one data line (DIN). Each pixel latches the colour it receives and passes the rest along. Give it 5 V on VCC/GND and a data signal on DIN above 1.5 V to light the strip.</p>`;
  }
  if (t === 'aabattery') return row('Voltage', fmtV(r.voltage ?? 0)) + row('Current', fmtI(r.current ?? 0)) + `<p class="note">Two AA cells in series give about <b>3 V</b>. The red wire is <b>+</b> and the black wire is <b>−</b>.</p>`;
  if (t === 'usbpower') return row('Voltage', fmtV(r.voltage ?? 0)) + row('Current', fmtI(r.current ?? 0)) + `<p class="note">A USB wall adapter supplies a steady <b>5 V</b> at up to about 1 A — the same supply the Arduino Uno uses.</p>`;
  return '';
}

function extraMeter(p, r, el, tag) {
  const t = p.type;
  if (isBoard(t) && t !== 'arduino') { /* handled by isBoard branch, but label uses board name there */ }
  const hide = () => { el.style.display = 'none'; };
  if (t === 'jumpers') { hide(); return; }
  if (t === 'atmega328p') { el.textContent = `${tag}${r.powered ? 'powered' : 'no power'}`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (['miniboard','halfboard','solderboard','perfboard','protoboard','jumpers','barreljack'].includes(t)) { hide(); return; }
  if (t === 'bbps') { el.textContent = `${tag}5 V / 3.3 V`; el.classList.add('on'); return; }
  if (t === 'transformer') { el.textContent = `${tag}AC only · sec ${fmtV(Math.abs(r.sec ?? 0))}`; return; }
  if (t === 'timer555') { el.textContent = r.powered ? `${tag}OUT ${r.high ? 'HIGH' : 'LOW'}` : `${tag}no power`; el.classList.add(r.powered ? 'on' : 'bad'); return; }
  if (t === 'dff7474') { el.textContent = r.powered ? `${tag}Q1=${r.q1 ? 1 : 0} Q2=${r.q2 ? 1 : 0}` : `${tag}no power`; el.classList.add(r.powered ? 'on' : 'bad'); return; }
  if (t === 'adder7483') { el.textContent = r.powered ? `${tag}sum ${r.sum ?? 0}` : `${tag}no power`; el.classList.add(r.powered ? 'on' : 'bad'); return; }
  if (t === 'l293d' || t === 'l298n') {
    const o = r.outs ?? [];
    el.textContent = `${tag}A: ${o[0] === 1 ? 'H' : o[0] === 0 ? 'L' : '-'}${o[1] === 1 ? 'H' : o[1] === 0 ? 'L' : '-'} · B: ${o[2] === 1 ? 'H' : o[2] === 0 ? 'L' : '-'}${o[3] === 1 ? 'H' : o[3] === 0 ? 'L' : '-'}`;
    if (o.some(x => x != null)) el.classList.add('on');
    return;
  }
  if (t === 'hcsr04') { el.textContent = `${tag}${(r.outs?.echo ?? 0) > 1.5 ? 'echo HIGH' : r.powered ? 'idle' : 'no power'}`; if (!r.powered) el.classList.add('bad'); else if ((r.outs?.echo ?? 0) > 1.5) el.classList.add('on'); return; }
  if (t === 'dht11') { el.textContent = r.powered ? `${tag}${p.props.temp}°C · ${p.props.humidity}%` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'ds18b20') { el.textContent = r.powered ? `${tag}${p.props.temp} °C` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'bmp280') { el.textContent = r.powered ? `${tag}${p.props.pressure} hPa` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'rotaryencoder') { el.textContent = `${tag}${r.powered ? `step ${r.turn ?? 0}${r.pressed ? ' · pressed' : ''}` : 'no power'}`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'joystick') { el.textContent = r.powered ? `${tag}X ${fmtV(r.outs?.vrx ?? 0)} · Y ${fmtV(r.outs?.vry ?? 0)}` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'rfid') { el.textContent = r.powered ? `${tag}${p.props.card ? 'card read' : 'no card'}` : `${tag}no power`; if (!r.powered) el.classList.add('bad'); else if (p.props.card) el.classList.add('on'); return; }
  if (t === 'hcsr501') { el.textContent = `${tag}${(r.outs?.out ?? 0) > 1.5 ? 'MOTION' : 'clear'}`; if ((r.outs?.out ?? 0) > 1.5) el.classList.add('on'); return; }
  if (t === 'hc05') { el.textContent = `${tag}${r.powered ? (p.props.connected ? 'paired' : 'ready') : 'no power'}`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'nrf24') { el.textContent = r.powered ? `${tag}${p.props.link ? 'linked' : 'listening'}` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'ds3231') { el.textContent = r.powered ? `${tag}${p.props.time ?? '12:00'}` : `${tag}no power`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (t === 'microsd') { el.textContent = `${tag}${r.powered ? (p.props.card ? 'card inserted' : 'no card') : 'no power'}`; if (r.powered) el.classList.add('on'); else el.classList.add('bad'); return; }
  if (DISPLAY_TYPES.has(t)) { el.textContent = r.powered ? `${tag}on` : `${tag}off`; if (r.powered) el.classList.add('on'); return; }
  if (t === 'seg4') { el.textContent = r.lit ? `${tag}${(r.digits ?? []).map(d => d || ' ').join(' ')}` : `${tag}dark`; if (r.lit) el.classList.add('on'); return; }
  if (t === 'matrix8x8') { el.textContent = `${tag}${r.lit ?? 0} LEDs`; if (r.lit) el.classList.add('on'); return; }
  if (t === 'stepper') { el.textContent = r.on ? `${tag}holding ${(r.phases ?? []).map((v, i) => v ? 'ABCD'[i] : '').join('')}` : `${tag}free`; if (r.on) el.classList.add('on'); return; }
  if (t === 'bldc') { el.textContent = r.on ? `${tag}spinning ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}stopped`; if (r.on) el.classList.add('on'); return; }
  if (t === 'neopixel') { el.textContent = r.on ? `${tag}lit` : `${tag}dark`; if (r.on) el.classList.add('on'); return; }
  if (t === 'aabattery' || t === 'usbpower') { /* handled by SOURCES branch */ return; }
  extraUnknownMeter(p, r, el, tag);
}
let extraUnknownMeter = () => {};

/* ---- time ----
   Most circuits settle at once, so runSim solves them once per change. Capacitors do not: each one is solved as a source
   holding its voltage behind a conductance C/h (the backward Euler rule SPICE uses), and simClock below moves the circuit
   on by h over and over until nothing changes any more, or for ever when the circuit blinks by itself. */
const CAP_PINS = { capacitor: ['pos', 'neg'], ceramic: ['p1', 'p2'] };
const FIRST_LOOK = 0.02;       // a change is first solved as if this long had passed, so a filling capacitor is no short circuit
const LASTING = 0.12;          // the rush into an empty capacitor harms nothing; the same current for this long does
let simClock = null;           // { step(h), show(res) } while the circuit on the table has capacitors

function runSim() {
  const live = [...parts.values()].filter(p => p !== placing);
  const { find, union, epKey } = connectivity(live);
  // the two common pins of a 7-segment display are joined inside it
  for (const p of live) if (p.type === 'sevenseg') union(`P${p.id}:com`, `P${p.id}:com2`);
  // a tactile pushbutton's legs are joined in pairs inside it (1a-1b and 2a-2b)
  for (const p of live) if (p.type === 'pushbutton') { union(`P${p.id}:1a`, `P${p.id}:1b`); union(`P${p.id}:2a`, `P${p.id}:2b`); }

  // number the nets and build the element list
  const index = new Map();
  const node = key => { const r = find(key); if (!index.has(r)) index.set(r, index.size); return index.get(r); };
  const pn = (p, pin) => node(`P${p.id}:${pin}`);
  const base = [], caps = [];
  for (const w of wires.values()) base.push({ id: 'w' + w.id, a: node(epKey(w.a)), b: node(epKey(w.b)), G: 1 / SPECS.wire.r, E: 0 });
  for (const p of live) {
    const id = 'p' + p.id;
    if (p.type === 'battery') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.battery.rInternal, E: SPECS.battery.voltage });
    if (p.type === 'supply') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / (p.props.ideal ? 1e-4 : SPECS.supply.rInternal), E: p.props.volts });
    if (p.type === 'isource') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.isource.rParallel, E: 0, I: p.props.amps });
    if (isBoard(p.type)) {
      const g = pn(p, 'gnd');
      base.push({ id: `${id}_5v`, a: pn(p, '5v'), b: g, G: 1 / SPECS.arduino.r5, E: 5.0 });
      base.push({ id: `${id}_3v3`, a: pn(p, '3v3'), b: g, G: 1 / SPECS.arduino.r33, E: 3.3 });
      base.push({ id: `${id}_vin`, a: pn(p, 'vin'), b: g, G: 1 / SPECS.arduino.rFloat, E: 0 });
      const modes = p.props.modes && typeof p.props.modes === 'object' ? p.props.modes : {};
      const pwmMap = p.props.pwm && typeof p.props.pwm === 'object' ? p.props.pwm : {};
      for (const pin of ARDUINO_LOGIC_PINS) {
        const mode = modes[pin] ?? 'X';
        const duty = pwmMap[pin];
        const spec = mode === 'H' && Number.isFinite(duty)
          ? { G: 1 / SPECS.arduino.rOut, E: 5.0 * Math.max(0, Math.min(255, duty)) / 255 }
          : mode === 'H' ? { G: 1 / SPECS.arduino.rOut, E: 5.0 }
          : mode === 'P' ? { G: 1 / 20000, E: 5.0 }          // INPUT_PULLUP
          : mode === 'L' ? { G: 1 / SPECS.arduino.rLow, E: SPECS.arduino.vLow }
            : { G: 1 / SPECS.arduino.rFloat, E: 0 };
        base.push({ id: `p${p.id}_${pin}`, a: pn(p, pin), b: g, ...spec });
      }
    }
    if (CAP_PINS[p.type]) {
      const [a, b] = CAP_PINS[p.type], el = { id, a: pn(p, a), b: pn(p, b), G: 0, E: 0 };
      base.push(el);
      if (el.a !== el.b) caps.push({ p, el });
    }
    if (p.type === 'buzzer') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.buzzer.r, E: 0 });
    if (p.type === 'motor') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.motor.r, E: 0 });
    if (p.type === 'servo') base.push({ id, a: pn(p, 'vcc'), b: pn(p, 'gnd'), G: 1 / SPECS.servo.rIdle, E: 0 });
    if (isTransistor(p.type)) {
      const pnp = p.type === 'pnp';
      // the base-emitter junction; the collector-emitter path is added once the base current is known
      base.push({ id: `${id}_be`, a: pn(p, pnp ? 'e' : 'b'), b: pn(p, pnp ? 'b' : 'e'), G: 1 / SPECS.transistor.rs, E: SPECS.transistor.vbe, diode: true });
      pn(p, 'c');
    }
    if (p.type === 'pushbutton') { pn(p, '1a'); pn(p, '2a'); if (p.props.pressed) base.push({ id, a: pn(p, '1a'), b: pn(p, '2a'), G: 1 / SPECS.pushbutton.rOn, E: 0 }); }
    if (p.type === 'pot') {
      const r1 = Math.max(SPECS.pot.rWiperMin, p.props.ohms * p.props.turn), r2 = Math.max(SPECS.pot.rWiperMin, p.props.ohms * (1 - p.props.turn));
      base.push({ id, a: pn(p, 'end1'), b: pn(p, 'wiper'), G: 1 / r1, E: 0 }, { id: `q${p.id}`, a: pn(p, 'wiper'), b: pn(p, 'end2'), G: 1 / r2, E: 0 });
    }
    if (p.type === 'diode') { pn(p, 'anode'); pn(p, 'cathode'); if (!p.burnt) base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.diode.rs, E: SPECS.diode.vf, diode: true }); }
    if (p.type === 'irled') { pn(p, 'anode'); pn(p, 'cathode'); if (!p.burnt) base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.led.rs, E: SPECS.irled.vf, diode: true }); }
    if (p.type === 'photodiode') {
      pn(p, 'anode'); pn(p, 'cathode');
      base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.photodiode.rs, E: SPECS.photodiode.vf, diode: true });
      const light = Math.max(0, Math.min(100, p.props.light ?? 50));
      if (light > 0) base.push({ id: `${id}_ph`, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.photodiode.rLeak, I: SPECS.photodiode.iFull * light / 100, E: 0 });
    }
    if (p.type === 'abuzzer') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.abuzzer.r, E: 0 });
    if (p.type === 'vibmotor') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.vibmotor.r, E: 0 });
    if (p.type === 'solenoid') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.solenoid.r, E: 0 });
    if (p.type === 'schottky') { pn(p, 'anode'); pn(p, 'cathode'); base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.schottky.rs, E: SPECS.schottky.vf, diode: true }); }
    if (p.type === 'zener') {
      pn(p, 'anode'); pn(p, 'cathode');
      base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.zener.rs, E: SPECS.zener.vf, diode: true });
      base.push({ id: `${id}_rev`, a: pn(p, 'cathode'), b: pn(p, 'anode'), G: 1 / SPECS.zener.rs, E: p.props.volts ?? 5.1, diode: true });
    }
    if (p.type === 'fuse') { pn(p, 'p1'); pn(p, 'p2'); if (!p.blown) base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / SPECS.fuse.r, E: 0 }); }
    if (p.type === 'ldr') base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / ldrOhms(p), E: 0 });
    if (p.type === 'thermistor') base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / thermOhms(p), E: 0 });
    if (p.type === 'inductor') base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / SPECS.inductor.r, E: 0 });
    if (p.type === 'mosfet') { pn(p, 'g'); pn(p, 'd'); pn(p, 's'); }
    if (p.type === 'crystal') base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / SPECS.crystal.r, E: 0 });
    if (p.type === 'regulator' || p.type === 'lm317') {
      pn(p, 'in'); pn(p, 'out');
      pn(p, p.type === 'lm317' ? 'adj' : 'gnd');
    }
    if (p.type === 'lm358') for (const n of ['1', '2', '3', '4', '5', '6', '7', '8']) pn(p, n);
    if (p.type === 'rgbled') {
      pn(p, 'k');
      for (const ch of RGB_CH) {
        pn(p, ch);
        base.push({ id: `p${p.id}_${ch}`, a: pn(p, ch), b: pn(p, 'k'), G: 1 / SPECS.led.rs, E: RGB_VF[ch], diode: true });
      }
    }
    if (isSensorModule(p.type)) {
      pn(p, 'vcc'); pn(p, 'gnd');
      for (const pin of (p.type === 'mq2' ? ['do', 'ao'] : ['out'])) pn(p, pin);
    }
    if (p.type === 'relay') {
      for (const pin of ['vcc', 'gnd', 'in', 'com', 'no', 'nc']) pn(p, pin);
      base.push({ id: `ri${id}`, a: pn(p, 'in'), b: pn(p, 'gnd'), G: 1 / SPECS.relay.rIn, E: 0 });
    }
    if (MOD_CFG[p.type]) {
      for (const pin of MOD_CFG[p.type].pins) pn(p, pin);
      const pulls = { hcsr04: ['trig'], hc05: ['rxd', 'en'], nrf24: ['ce', 'csn', 'sck', 'mosi'], microsd: ['cs', 'mosi', 'clk'], bmp280: ['sda', 'scl'], ds3231: ['scl', 'sda'], rfid: ['sda', 'sck', 'mosi', 'miso', 'rst'], nokia5110: [] }[p.type];
      if (pulls) for (const pin of pulls) base.push({ id: `md${p.id}_${pin}`, a: pn(p, pin), b: pn(p, 'gnd'), G: 1 / 100000, E: 0 });
    }
    if (p.type === 'aabattery') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.aabattery.rInternal, E: 3.0 });
    if (p.type === 'usbpower') base.push({ id, a: pn(p, 'pos'), b: pn(p, 'neg'), G: 1 / SPECS.supply.rInternal, E: 5.0 });
    if (p.type === 'barreljack') { pn(p, 'center'); pn(p, 'sleeve'); }
    if (p.type === 'bbps') {
      pn(p, '5v'); pn(p, '3v3'); pn(p, 'gnd');
      base.push({ id: `b5${p.id}`, a: pn(p, '5v'), b: pn(p, 'gnd'), G: 1 / 0.1, E: 5.0 });
      base.push({ id: `b3${p.id}`, a: pn(p, '3v3'), b: pn(p, 'gnd'), G: 1 / 0.15, E: 3.3 });
    }
    if (p.type === 'transformer') {
      pn(p, 'pri1'); pn(p, 'pri2'); pn(p, 'sec1'); pn(p, 'sec2');
      base.push({ id, a: pn(p, 'pri1'), b: pn(p, 'pri2'), G: 1 / SPECS.transformer.rPri, E: 0 });
      base.push({ id: `s${p.id}`, a: pn(p, 'sec1'), b: pn(p, 'sec2'), G: 1 / SPECS.transformer.rSec, E: 0 });
    }
    if (p.type === 'atmega328p') {
      for (let k = 1; k <= 28; k++) pn(p, String(k));
      base.push({ id: `g${p.id}`, a: pn(p, '8'), b: pn(p, '22'), G: 1 / 0.01, E: 0 });
      base.push({ id, a: pn(p, '7'), b: pn(p, '8'), G: 1 / 1000, E: 0 });
    }
    if (p.type === 'timer555' || p.type === 'dff7474' || p.type === 'adder7483') for (const pin of Object.keys(p.pins)) pn(p, pin);
    if (p.type === 'l293d') {
      for (let k = 1; k <= 16; k++) pn(p, String(k));
      for (const g of ['5', '12', '13']) base.push({ id: `g${p.id}_${g}`, a: pn(p, '4'), b: pn(p, g), G: 1 / 0.01, E: 0 });
      for (const ip of ['1', '2', '7', '9', '10', '15']) base.push({ id: `pd${p.id}_${ip}`, a: pn(p, ip), b: pn(p, '4'), G: 1 / 100000, E: 0 });
    }
    if (p.type === 'l298n') {
      for (const pin of ['vcc', 'gnd', 'ena', 'in1', 'in2', 'enb', 'in3', 'in4', 'out1', 'out2', 'out3', 'out4']) pn(p, pin);
      for (const ip of ['in1', 'in2', 'in3', 'in4']) base.push({ id: `pd${p.id}_${ip}`, a: pn(p, ip), b: pn(p, 'gnd'), G: 1 / 100000, E: 0 });
      for (const ep of ['ena', 'enb']) base.push({ id: `pu${p.id}_${ep}`, a: pn(p, 'vcc'), b: pn(p, ep), G: 1 / 10000, E: 0 });
    }
    if (DISPLAY_TYPES.has(p.type)) { pn(p, 'vcc'); pn(p, 'gnd'); pn(p, 'sda'); pn(p, 'scl'); }
    if (p.type === 'seg4') {
      for (const pin of SEG4_PINS) pn(p, pin);
      const vf = LED_COLORS[p.props.color]?.vf ?? 1.8;
      for (const d of ['1', '2', '3', '4']) for (const s of SEGS) {
        const [a, b] = p.props.common === 'anode' ? [pn(p, 'd' + d), pn(p, s)] : [pn(p, s), pn(p, 'd' + d)];
        base.push({ id: `g${p.id}_${d}_${s}`, a, b, G: 1 / SPECS.led.rs, E: vf, diode: true });
      }
    }
    if (p.type === 'matrix8x8') {
      for (const pin of MATRIX_PINS) pn(p, pin);
      const vf = LED_COLORS[p.props.color]?.vf ?? 1.8;
      for (let r = 1; r <= 8; r++) for (let c = 1; c <= 8; c++) {
        base.push({ id: `x${p.id}_${r}_${c}`, a: pn(p, `r${r}`), b: pn(p, `c${c}`), G: 1 / SPECS.led.rs, E: vf, diode: true });
      }
    }
    if (p.type === 'stepper') {
      pn(p, 'common');
      for (const ph of ['a', 'b', 'c', 'd']) {
        pn(p, ph);
        base.push({ id: `st${p.id}_${ph}`, a: pn(p, ph), b: pn(p, 'common'), G: 1 / SPECS.stepper.rPhase, E: 0 });
      }
    }
    if (p.type === 'bldc') {
      for (const ph of ['a', 'b', 'c']) {
        pn(p, ph);
        base.push({ id: `bl${p.id}_${ph}`, a: pn(p, ph), b: pn(p, '_star'), G: 1 / SPECS.bldc.rPhase, E: 0 });
      }
    }
    if (p.type === 'neopixel') {
      pn(p, 'vcc'); pn(p, 'gnd'); pn(p, 'din');
      base.push({ id: `nd${p.id}`, a: pn(p, 'din'), b: pn(p, 'gnd'), G: 1 / 100000, E: 0 });
    }
    if (p.type === 'jumpers') {
      // four independent pre-wired jumpers: L1-R1 ... L4-R4 (same copper as a drawn wire)
      for (let k = 1; k <= 4; k++) {
        pn(p, `l${k}`); pn(p, `r${k}`);
        base.push({ id: `p${p.id}_j${k}`, a: pn(p, `l${k}`), b: pn(p, `r${k}`), G: 1 / SPECS.wire.r, E: 0 });
      }
    }
    if (p.type === 'resistor') base.push({ id, a: pn(p, 'p1'), b: pn(p, 'p2'), G: 1 / p.props.ohms, E: 0 });
    if (p.type === 'switch' || p.type === 'toggle') base.push({ id, a: pn(p, 'common'), b: pn(p, p.props.slide), G: 1 / SPECS.switch.rOn, E: 0 });
    if (p.type === 'rotary') {
      pn(p, 'common');
      for (let k = 1; k <= 4; k++) pn(p, String(k));
      const pos = Math.max(1, Math.min(4, Math.round(p.props.position ?? 1)));
      base.push({ id, a: pn(p, 'common'), b: pn(p, String(pos)), G: 1 / SPECS.switch.rOn, E: 0 });
    }
    if (p.type === 'keypad44') {
      for (const pin of ['r1', 'r2', 'r3', 'r4', 'c1', 'c2', 'c3', 'c4']) pn(p, pin);
      p.props.keys.forEach((on, k) => {
        if (on) base.push({ id: `${id}_${k}`, a: pn(p, `r${Math.floor(k / 4) + 1}`), b: pn(p, `c${k % 4 + 1}`), G: 1 / SPECS.switch.rOn, E: 0 });
      });
    }
    if (isDip(p.type)) {
      const n = DIP_LEVERS[p.type];
      for (let k = 1; k <= 2 * n; k++) pn(p, String(k));
      p.props.on.forEach((on, k) => { if (on) base.push({ id: `${id}_${k}`, a: pn(p, String(k + 1)), b: pn(p, String(2 * n - k)), G: 1 / SPECS.switch.rOn, E: 0 }); });
    }
    if (p.type === 'led') {
      pn(p, 'anode'); pn(p, 'cathode');
      if (!p.burnt) base.push({ id, a: pn(p, 'anode'), b: pn(p, 'cathode'), G: 1 / SPECS.led.rs, E: LED_COLORS[p.props.color].vf, diode: true });
    }
    if (p.type === 'sevenseg') {
      const vf = LED_COLORS[p.props.color].vf;
      for (const s of SEGS) {
        const [a, b] = p.props.common === 'anode' ? [pn(p, 'com'), pn(p, s)] : [pn(p, s), pn(p, 'com')];
        if (!p.burnt) base.push({ id: `s${p.id}_${s}`, a, b, G: 1 / SPECS.led.rs, E: vf, diode: true });
      }
    }
    if (isChip(p)) for (const pin of Object.keys(p.pins)) pn(p, pin);
  }

  // logic chips and transistors: solve, read their inputs, and repeat until nothing changes
  const chips = live.filter(isChip);
  const transistors = live.filter(p => isTransistor(p.type));
  const mosfets = live.filter(p => p.type === 'mosfet');
  const regs = live.filter(p => p.type === 'regulator' || p.type === 'lm317');
  const opamps = live.filter(p => p.type === 'lm358');
  for (const p of mosfets) p.state = { on: false };
  for (const p of regs) p.state = { on: false };
  for (const p of opamps) p.state = { pwr: false, out1: 0, out2: 0 };
  const sensors = live.filter(p => isSensorModule(p.type));
  for (const p of sensors) p.state = { on: false };
  const relays = live.filter(p => p.type === 'relay');
  for (const p of relays) p.state = { on: false };
  const mods = live.filter(p => MOD_CFG[p.type]);
  for (const p of mods) p.state = {};
  const timers = live.filter(p => p.type === 'timer555');
  for (const p of timers) if (!caps.length || !p.state) p.state = { on: false, q: false, vcc: 5 };   // mid-blink, a 555 remembers its output
  const flops = live.filter(p => p.type === 'dff7474');
  for (const p of flops) p.state = { pwr: false, q1: false, q2: false, vcc: 5 };
  const adders = live.filter(p => p.type === 'adder7483');
  for (const p of adders) p.state = { pwr: false, outs: null, vcc: 5 };
  const drivers = live.filter(p => p.type === 'l293d' || p.type === 'l298n');
  for (const p of drivers) p.state = { outs: [null, null, null, null] };
  for (const p of chips) p.logic = { powered: true, out: CHIPS[p.props.chip].evaluate(() => true) };
  let res, passed = 0;                                   // passed: seconds since the last look, 0 right after a change
  const settle = h => {
  for (const { p, el } of caps) { el.G = Math.max(1e-12, (p.props.uf ?? 1) * 1e-6 / h); el.E = p.vc ?? 0; }
  for (let pass = 0; pass < 16; pass++) {
    const els = base.slice();
    for (const p of chips) {
      const def = CHIPS[p.props.chip], vcc = pn(p, String(def.vcc)), gnd = pn(p, String(def.gnd));
      els.push({ id: 'p' + p.id, a: vcc, b: gnd, G: 1 / SPECS.chip.rIdle, E: 0 });
      for (const ip of def.inputs) els.push({ id: `u${p.id}_${ip}`, a: vcc, b: pn(p, String(ip)), G: 1 / SPECS.chip.rPullUp, E: 0 });
      if (!p.logic.powered) continue;
      for (const [op, high] of p.logic.out) {
        if (high && def.openCollector) continue;         // open collector: HIGH means "let go"
        const s = high ? SPECS.chip.high : SPECS.chip.low;
        els.push({ id: `o${p.id}_${op}`, a: pn(p, String(op)), b: gnd, G: 1 / s.r, E: s.E });
      }
    }
    for (const p of transistors) {
      if (!p.state?.on) continue;
      const pnp = p.type === 'pnp';
      els.push({ id: `t${p.id}`, a: pn(p, pnp ? 'e' : 'c'), b: pn(p, pnp ? 'c' : 'e'), G: 1 / SPECS.transistor.rOn, E: SPECS.transistor.vceSat });
    }
    for (const p of mosfets) {
      if (p.state?.on) els.push({ id: `m${p.id}`, a: pn(p, 'd'), b: pn(p, 's'), G: 1 / SPECS.mosfet.rdsOn, E: 0 });
    }
    for (const p of regs) {
      const ref = p.type === 'lm317' ? 'adj' : 'gnd';
      const target = p.type === 'regulator' ? 5 : (p.props.volts ?? 5);
      if (p.state?.on) els.push({ id: `rs${p.id}`, a: pn(p, 'out'), b: pn(p, ref), G: 1 / SPECS.regulator.rOut, E: target });
      else els.push({ id: `rp${p.id}`, a: pn(p, 'in'), b: pn(p, 'out'), G: 1 / SPECS.regulator.rPass, E: 0 });
    }
    for (const p of sensors) {
      if (p.state?.on) {
        els.push({ id: `sd${p.id}`, a: pn(p, p.type === 'mq2' ? 'ao' : 'out'), b: pn(p, 'gnd'), G: 1 / SPECS.sensor.rOut, E: sensorOut(p) });
        if (p.type === 'mq2') els.push({ id: `sdd${p.id}`, a: pn(p, 'do'), b: pn(p, 'gnd'), G: 1 / SPECS.sensor.rOut, E: (p.props.gas ?? 0) >= 50 ? 0.05 : SPECS.sensor.vOut });
      }
    }
    for (const p of relays) {
      els.push({ id: `rc${p.id}`, a: pn(p, 'com'), b: pn(p, p.state.on ? 'no' : 'nc'), G: 1 / SPECS.relay.rOn, E: 0 });
      if (p.state.on) els.push({ id: `rl${p.id}`, a: pn(p, 'vcc'), b: pn(p, 'gnd'), G: 1 / SPECS.relay.rCoil, E: 0 });
    }
    for (const p of mods) {
      const cfg = MOD_CFG[p.type];
      if (!p.state?.on || !cfg.outputs) continue;
      const outs = cfg.outputs(p, p.state);
      for (const [pin, volt] of Object.entries(outs)) els.push({ id: `mo${p.id}_${pin}`, a: pn(p, pin), b: pn(p, 'gnd'), G: 1 / SPECS.sensor.rOut, E: volt });
    }
    for (const p of timers) {
      els.push({ id: `tq${p.id}`, a: pn(p, '8'), b: pn(p, '1'), G: 1 / 10000, E: 0 });
      if (p.state.on) {
        const vcc = p.state.vcc ?? 5;
        els.push({ id: `to${p.id}`, a: pn(p, '3'), b: pn(p, '1'), G: 1 / SPECS.timer555.rOut, E: p.state.q ? Math.max(0, vcc - 0.25) : 0.1 });
        if (!p.state.q) els.push({ id: `td${p.id}`, a: pn(p, '7'), b: pn(p, '1'), G: 1 / SPECS.timer555.rDis, E: 0.1 });
      }
    }
    for (const p of flops) {
      els.push({ id: `fq${p.id}`, a: pn(p, '14'), b: pn(p, '7'), G: 1 / 8000, E: 0 });
      if (p.state.pwr) {
        const vh = Math.max(0, (p.state.vcc ?? 5) - 0.25);
        els.push({ id: `fa${p.id}_1`, a: pn(p, '5'), b: pn(p, '7'), G: 1 / SPECS.flop7474.rOut, E: p.state.q1 ? vh : 0.1 });
        els.push({ id: `fa${p.id}_2`, a: pn(p, '6'), b: pn(p, '7'), G: 1 / SPECS.flop7474.rOut, E: p.state.q1 ? 0.1 : vh });
        els.push({ id: `fa${p.id}_3`, a: pn(p, '9'), b: pn(p, '7'), G: 1 / SPECS.flop7474.rOut, E: p.state.q2 ? vh : 0.1 });
        els.push({ id: `fa${p.id}_4`, a: pn(p, '8'), b: pn(p, '7'), G: 1 / SPECS.flop7474.rOut, E: p.state.q2 ? 0.1 : vh });
      }
    }
    for (const p of adders) {
      els.push({ id: `aq${p.id}`, a: pn(p, '16'), b: pn(p, '8'), G: 1 / 8000, E: 0 });
      if (p.state.pwr && p.state.outs) {
        const vh = Math.max(0, (p.state.vcc ?? 5) - 0.25);
        for (const [pin, hi] of p.state.outs) els.push({ id: `ao${p.id}_${pin}`, a: pn(p, String(pin)), b: pn(p, '8'), G: 1 / SPECS.adder7483.rOut, E: hi ? vh : 0.1 });
      }
    }
    for (const p of drivers) {
      const outs = EXTRA_OUT_PINS[p.type];
      const gnd = p.type === 'l293d' ? '4' : 'gnd';
      const vcc = p.type === 'l293d' ? '8' : 'vcc';
      if (p.type === 'l293d') els.push({ id: `dq${p.id}`, a: pn(p, '16'), b: gnd, G: 1 / 8000, E: 0 });
      for (let k = 0; k < 4; k++) {
        const stv = p.state?.outs?.[k];
        if (stv === 1) els.push({ id: `do${p.id}_${k}`, a: pn(p, vcc), b: pn(p, outs[k]), G: 1 / SPECS.driver.rOn, E: 0 });
        else if (stv === 0) els.push({ id: `do${p.id}_${k}`, a: pn(p, outs[k]), b: pn(p, gnd), G: 1 / SPECS.driver.rOn, E: 0 });
      }
    }
    for (const p of opamps) {
      els.push({ id: `oq${p.id}`, a: pn(p, '8'), b: pn(p, '4'), G: 1 / 5000, E: 0 });
      if (p.state?.pwr) {
        els.push({ id: `oa${p.id}_1`, a: pn(p, '1'), b: pn(p, '4'), G: 1 / SPECS.lm358.rOut, E: p.state.out1 });
        els.push({ id: `oa${p.id}_2`, a: pn(p, '7'), b: pn(p, '4'), G: 1 / SPECS.lm358.rOut, E: p.state.out2 });
      }
    }
    res = solveNetwork(index.size, els);
    simNodes = { find, epKey, index };
    let changed = false;
    for (const p of chips) {
      const def = CHIPS[p.props.chip], vg = res.V[pn(p, String(def.gnd))];
      const powered = res.V[pn(p, String(def.vcc))] - vg > SPECS.chip.vMin;
      const levels = new Map();
      const out = def.evaluate(pin => { const hi = res.V[pn(p, String(pin))] - vg > SPECS.chip.vThreshold; levels.set(pin, hi); return hi; });
      if (powered !== p.logic.powered || [...out].some(([k, v]) => p.logic.out.get(k) !== v)) changed = true;
      p.logic = { powered, out, levels };
    }
    for (const p of transistors) {
      const ib = res.current.get(`p${p.id}_be`) ?? 0;
      const vc = res.V[pn(p, 'c')] - res.V[pn(p, 'e')];
      const pnp = p.type === 'pnp';
      // it only closes the right way round: collector above emitter for an NPN, the other way for a PNP
      const on = (res.on.get(`p${p.id}_be`) ?? false) && ib > SPECS.transistor.ibMin && (pnp ? vc < -0.05 : vc > 0.05);
      if (on !== !!p.state?.on) changed = true;
      p.state = { on, ib };
    }
    for (const p of mosfets) {
      const vgs = res.V[pn(p, 'g')] - res.V[pn(p, 's')];
      const on = vgs > SPECS.mosfet.vth;
      if (on !== !!p.state?.on) changed = true;
      p.state = { on, vgs };
    }
    for (const p of regs) {
      const ref = p.type === 'lm317' ? 'adj' : 'gnd';
      const target = p.type === 'regulator' ? 5 : (p.props.volts ?? 5);
      const vin = res.V[pn(p, 'in')] - res.V[pn(p, ref)];
      const on = vin > target + SPECS.regulator.dropout;
      if (on !== !!p.state?.on) changed = true;
      p.state = { on, vin };
    }
    for (const p of opamps) {
      const vp = res.V[pn(p, '8')] - res.V[pn(p, '4')];
      const pwr = vp > SPECS.lm358.vMin;
      // the output swings to drive (in+ minus in-) to zero; 0.8 is the damping
      // factor that keeps both followers and amplifiers stable across passes
      const swing = diff => diff * 0.8;
      const out1 = pwr ? Math.max(0, Math.min(vp, p.state.out1 + swing(res.V[pn(p, '3')] - res.V[pn(p, '2')]))) : 0;
      const out2 = pwr ? Math.max(0, Math.min(vp, p.state.out2 + swing(res.V[pn(p, '5')] - res.V[pn(p, '6')]))) : 0;
      if (pwr !== p.state.pwr || Math.abs(out1 - p.state.out1) > 0.02 || Math.abs(out2 - p.state.out2) > 0.02) changed = true;
      p.state = { pwr, out1, out2 };
    }
    for (const p of sensors) {
      const vin = res.V[pn(p, 'vcc')] - res.V[pn(p, 'gnd')];
      const on = vin > SPECS.sensor.vMin;
      if (on !== !!p.state?.on) changed = true;
      p.state = { on, vin };
    }
    for (const p of relays) {
      const vin = res.V[pn(p, 'vcc')] - res.V[pn(p, 'gnd')];
      const vinIn = res.V[pn(p, 'in')] - res.V[pn(p, 'gnd')];
      const on = vin > SPECS.relay.vMin && vinIn > SPECS.relay.vIn;
      if (on !== !!p.state?.on) changed = true;
      p.state = { on };
    }
    for (const p of mods) {
      const cfg = MOD_CFG[p.type];
      const vin = res.V[pn(p, 'vcc')] - res.V[pn(p, 'gnd')];
      const on = vin > (cfg.vMin ?? SPECS.sensor.vMin);
      const read = cfg.read ? cfg.read(pin => res.V[pn(p, pin)] - res.V[pn(p, 'gnd')], p) : {};
      const prev = p.state || {};
      if (on !== !!prev.on) changed = true;
      for (const [k, v] of Object.entries(read)) if (prev[k] !== v) changed = true;
      p.state = { on, ...read };
    }
    for (const p of timers) {
      const v = pin => res.V[pn(p, pin)] - res.V[pn(p, '1')];
      const vcc = v('8');
      const powered = vcc > SPECS.timer555.vMin;
      const prev = p.state || {};
      let q = false;
      if (powered) {
        if (v('4') < 1.0) q = false;
        else if (v('2') < vcc / 3) q = true;
        else if (v('6') > vcc * 2 / 3) q = false;
        else q = !!prev.q;
      }
      if (powered !== !!prev.on || q !== !!prev.q || Math.abs(vcc - (prev.vcc ?? 5)) > 0.2) changed = true;
      p.state = { on: powered, q, vcc };
    }
    for (const p of flops) {
      const V7 = res.V[pn(p, '7')];
      const v = pin => res.V[pn(p, pin)] - V7;
      const vcc = v('14');
      const pwr = vcc > SPECS.flop7474.vMin;
      const prev = p.state || {};
      const ch = (d, clk, pre, clr, old) => {
        if (!pwr) return false;
        if (v(clr) < SPECS.flop7474.vth) return false;
        if (v(pre) < SPECS.flop7474.vth) return true;
        if (v(clk) > SPECS.flop7474.vth) return v(d) > SPECS.flop7474.vth;
        return !!old;
      };
      const q1 = ch('2', '3', '4', '1', prev.q1);
      const q2 = ch('12', '11', '10', '13', prev.q2);
      if (pwr !== !!prev.pwr || q1 !== !!prev.q1 || q2 !== !!prev.q2) changed = true;
      p.state = { pwr, q1, q2, vcc };
    }
    for (const p of adders) {
      const V8 = res.V[pn(p, '8')];
      const v = pin => res.V[pn(p, pin)] - V8;
      const vcc = v('16');
      const pwr = vcc > SPECS.adder7483.vMin;
      const hi = pin => v(pin) > SPECS.adder7483.vth ? 1 : 0;
      const a = hi('5') + 2 * hi('3') + 4 * hi('14') + 8 * hi('12');
      const b = hi('6') + 2 * hi('2') + 4 * hi('15') + 8 * hi('11');
      const cin = hi('7');
      const total = a + b + cin;
      const outs = [['4', total & 1], ['1', (total >> 1) & 1], ['13', (total >> 2) & 1], ['10', (total >> 3) & 1], ['9', total > 15 ? 1 : 0]].map(([pin, bit]) => [pin, !!bit]);
      const prev = p.state || {};
      const same = prev.outs && prev.outs.length === outs.length && prev.outs.every((o, i) => o[1] === outs[i][1]);
      if (pwr !== !!prev.pwr || !same) changed = true;
      p.state = { pwr, outs, vcc };
    }
    for (const p of drivers) {
      const prev = p.state || {};
      let outs = [null, null, null, null];
      if (p.type === 'l293d') {
        const V4 = res.V[pn(p, '4')];
        const pwr = res.V[pn(p, '16')] - V4 > SPECS.driver.vMin;
        if (pwr) {
          const on = pin => res.V[pn(p, pin)] - V4 > SPECS.driver.vth;
          const en1 = on('1'), en2 = on('9');
          outs = [en1 ? (on('2') ? 1 : 0) : null, en1 ? (on('7') ? 1 : 0) : null, en2 ? (on('10') ? 1 : 0) : null, en2 ? (on('15') ? 1 : 0) : null];
        }
      } else {
        const Vg = res.V[pn(p, 'gnd')];
        const on = pin => res.V[pn(p, pin)] - Vg > 2.0;
        const enA = on('ena'), enB = on('enb');
        outs = [enA ? (on('in1') ? 1 : 0) : null, enA ? (on('in2') ? 1 : 0) : null, enB ? (on('in3') ? 1 : 0) : null, enB ? (on('in4') ? 1 : 0) : null];
      }
      if (!prev.outs || outs.some((v, i) => v !== prev.outs[i])) changed = true;
      p.state = { outs };
    }
    if (!changed) break;
  }
  };
  settle(FIRST_LOOK);
  // too much current only counts once it has lasted, when there are capacitors it could be filling
  const lasting = (p, bad) => {
    if (!caps.length) return bad;
    p.strain = bad ? (p.strain ?? 0) + passed : 0;
    return p.strain > LASTING;
  };
  // read results back onto the parts; returns nothing, and starts over if something burned out
  const show = (tick = false) => {
  const V = (p, pin) => res.V[pn(p, pin)] ?? 0;

  // read results back onto the parts; LEDs that got too much current burn out
  for (const p of live) {
    if (p.burnt) continue;
    const I = p.type === 'sevenseg' ? Math.max(...SEGS.map(s => res.current.get(`s${p.id}_${s}`) ?? 0)) : res.current.get('p' + p.id) ?? 0;
    if (p.type === 'fuse' && !p.blown && lasting(p, Math.abs(I) > (p.props.amps ?? 0.5))) {
      p.blown = true;
      smoke(p.group.localToWorld(new THREE.Vector3(0, 2, 0)), 14, true);
      pop();
      toast(`<b>Fuse blown!</b> ${fmtI(Math.abs(I))} went through it, but this fuse is rated ${p.props.amps} A. Select it and press Replace fuse, or Ctrl+Z.`, 'warn', 8000);
      return runSim();
    }
    if (p.type === 'diode' && lasting(p, I > SPECS.diode.iMax)) {
      p.burnt = true;
      smoke(p.group.localToWorld(new THREE.Vector3(0, 2, 0)), 16, true);
      pop();
      toast(`💥 <b>Diode burned out!</b> ${fmtI(I)} went through it, but a 1N4001 can only take about 1 A. Add a resistor.`, 'warn', 8000);
      return runSim();
    }
    if ((p.type === 'led' || p.type === 'irled' || p.type === 'sevenseg') && lasting(p, I > SPECS.led.iMax)) {
      p.burnt = true;
      if (p.type === 'led') applyLedLook(p); else applySegLook(p);
      smoke(p.group.localToWorld(new THREE.Vector3(0, 4.5, 0)), 16, true);
      pop();
      toast(`💥 <b>${p.type === 'led' ? 'LED' : 'Display segment'} burned out!</b> ${fmtI(I)} went through it, but an LED can only take about ${SPECS.led.iMax * 1000} mA.<br>
        Put a <b>resistor</b> in series with it to limit the current.`, 'warn', 8000);
      return runSim();
    }
  }
  netResult = res;
  let lit = 0, shorted = false;
  for (const p of live) {
    const I = res.current.get('p' + p.id) ?? 0;
    const r = { current: I };
    if (p.type === 'isource') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.current = -I;
      r.open = Math.abs(r.voltage) > SPECS.isource.vMax;
    } else if (p.type === 'crystal') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
    } else if (p.type === 'regulator' || p.type === 'lm317') {
      const ref = p.type === 'lm317' ? 'adj' : 'gnd';
      r.vin = V(p, 'in') - V(p, ref);
      r.voltage = V(p, 'out') - V(p, ref);
      r.regulated = !!p.state?.on;
      r.current = Math.abs(res.current.get((p.state?.on ? `rs${p.id}` : `rp${p.id}`)) ?? 0);
    } else if (p.type === 'lm358') {
      r.powered = !!p.state?.pwr;
      r.voltage = V(p, '8') - V(p, '4');
      r.out1 = V(p, '1') - V(p, '4');
      r.out2 = V(p, '7') - V(p, '4');
      r.diff1 = V(p, '3') - V(p, '2');
      r.diff2 = V(p, '5') - V(p, '6');
    } else if (isBoard(p.type)) {
      const gndV = V(p, 'gnd');
      r.voltage = V(p, '5v') - gndV;
      r.current = ['5v', '3v3', ...ARDUINO_LOGIC_PINS].reduce((sum, pin) => sum + Math.abs(res.current.get(`p${p.id}_${pin}`) ?? 0), 0);
      const modes = p.props.modes ?? {};
      r.highPins = ARDUINO_LOGIC_PINS.filter(x => (modes[x] ?? 'X') === 'H');
      r.pins = {};
      for (const pin of ARDUINO_LOGIC_PINS) r.pins[pin] = V(p, pin) - gndV;
      p.pinVoltages = r.pins;
    } else if (SOURCES.has(p.type)) {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.current = -I;
      r.shorted = lasting(p, !p.props.ideal && r.current > ((p.type === 'battery' || p.type === 'aabattery') ? SPECS.battery.shortAmps : SPECS.supply.shortAmps));
      if (r.shorted && !p.reading?.shorted) {
        toast(`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px"><path d="M12 2L1 21h22L12 2zm0 4l7.53 13H4.47L12 6zm-1 6v4h2v-4h-2zm0 6v2h2v-2h-2z"/></svg> <b>Short circuit!</b> ${fmtI(r.current)} is pouring straight out of the ${p.type === 'battery' ? 'battery' : 'power supply'}. Remove that wire!`, 'warn', 7000);
        blip(140, 0.35, 'sawtooth', 0.05);
      }
      shorted ||= r.shorted;
    } else if (p.type === 'led') {
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.on = res.on.get('p' + p.id) ?? false;
      r.reversed = !r.on && !p.burnt && r.voltage < -1;
      if (r.on) lit++;
    } else if (p.type === 'irled') {
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.on = (res.on.get('p' + p.id) ?? false) && !p.burnt;
      r.reversed = !r.on && !p.burnt && r.voltage < -1;
      if (r.on) lit++;
    } else if (p.type === 'photodiode') {
      const light = Math.max(0, Math.min(100, p.props.light ?? 50));
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.photo = SPECS.photodiode.iFull * light / 100;
      r.conducting = res.on.get('p' + p.id) ?? false;
      r.current = I;
    } else if (p.type === 'resistor') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
      r.power = I * I * p.props.ohms;
      r.hot = lasting(p, !p.props.ideal && r.power > SPECS.resistor.powerRating);
      if (r.hot && !p.reading?.hot) toast(`🔥 <b>Resistor overheating:</b> ${fmtW(r.power)} is more than its ${SPECS.resistor.powerRating * 1000} mW rating. Use a bigger resistance.`, 'warn', 7000);
    } else if (p.type === 'sevenseg') {
      r.segs = {};
      for (const s of SEGS) r.segs[s] = res.on.get(`s${p.id}_${s}`) ? res.current.get(`s${p.id}_${s}`) : 0;
      const on = 'abcdefg'.split('').filter(s => r.segs[s] > 0).join('');
      r.current = Object.values(r.segs).reduce((a, b) => a + b, 0);
      r.char = on ? (SEG_CHARS[on] ?? '?') : '';
      r.lit = on.length + (r.segs.dp > 0 ? 1 : 0);
    } else if (p.type === 'diode') {
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.on = res.on.get('p' + p.id) ?? false;
    } else if (p.type === 'schottky') {
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.on = res.on.get('p' + p.id) ?? false;
    } else if (p.type === 'zener') {
      r.voltage = V(p, 'anode') - V(p, 'cathode');
      r.on = res.on.get('p' + p.id) ?? false;
      r.zener = res.on.get(`p${p.id}_rev`) ?? false;
    } else if (p.type === 'fuse') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
      r.blown = !!p.blown;
      r.current = p.blown ? 0 : I;
    } else if (p.type === 'rotary') {
      r.position = Math.max(1, Math.min(4, Math.round(p.props.position ?? 1)));
      r.current = I;
    } else if (p.type === 'keypad44') {
      r.pressed = [];
      p.props.keys.forEach((on, k) => { if (on) r.pressed.push(k); });
      r.current = r.pressed.reduce((sum, k) => sum + Math.abs(res.current.get(`p${p.id}_${k}`) ?? 0), 0);
    } else if (p.type === 'ldr' || p.type === 'thermistor') {
      r.ohms = p.type === 'ldr' ? ldrOhms(p) : thermOhms(p);
      r.voltage = V(p, 'p1') - V(p, 'p2');
    } else if (p.type === 'ceramic') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
      r.charge = p.props.uf * 1e-6 * r.voltage;
    } else if (p.type === 'inductor') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
    } else if (p.type === 'mosfet') {
      r.voltage = V(p, 'd') - V(p, 's');
      r.vgs = V(p, 'g') - V(p, 's');
      r.on = p.state?.on ?? false;
      r.current = res.current.get(`m${p.id}`) ?? 0;
    } else if (p.type === 'crystal') {
      r.voltage = V(p, 'p1') - V(p, 'p2');
    } else if (p.type === 'regulator' || p.type === 'lm317') {
      const ref = p.type === 'lm317' ? 'adj' : 'gnd';
      r.vin = V(p, 'in') - V(p, ref);
      r.voltage = V(p, 'out') - V(p, ref);
      r.regulated = !!p.state?.on;
      r.current = Math.abs(res.current.get((p.state?.on ? `rs${p.id}` : `rp${p.id}`)) ?? 0);
    } else if (p.type === 'lm358') {
      r.powered = !!p.state?.pwr;
      r.voltage = V(p, '8') - V(p, '4');
      r.out1 = V(p, '1') - V(p, '4');
      r.out2 = V(p, '7') - V(p, '4');
      r.diff1 = V(p, '3') - V(p, '2');
      r.diff2 = V(p, '5') - V(p, '6');
    } else if (p.type === 'rgbled') {
      r.channels = {};
      for (const ch of RGB_CH) {
        r.channels[ch] = { current: res.current.get(`p${p.id}_${ch}`) ?? 0, on: res.on.get(`p${p.id}_${ch}`) ?? false };
      }
      r.current = r.channels.r.current + r.channels.g.current + r.channels.b.current;
      tintRgbLens(p, r);
    } else if (isSensorModule(p.type)) {
      r.powered = !!p.state?.on;
      r.voltage = V(p, p.type === 'mq2' ? 'ao' : 'out') - V(p, 'gnd');
      if (p.type === 'mq2') r.digital = V(p, 'do') - V(p, 'gnd');
    } else if (p.type === 'relay') {
      r.on = !!p.state?.on;
      r.current = res.current.get(`rc${p.id}`) ?? 0;
      r.coil = res.current.get(`rl${p.id}`) ?? 0;
    } else if (MOD_CFG[p.type]) {
      const cfg = MOD_CFG[p.type];
      const st = p.state || {};
      r.powered = !!st.on;
      r.outs = {};
      if (cfg.outputs) {
        for (const pin of Object.keys(cfg.outputs(p, st))) r.outs[pin] = V(p, pin) - V(p, 'gnd');
      }
      for (const [k, v] of Object.entries(st)) if (k !== 'on' && !(k in r.outs)) r[k] = v;
      r.voltage = Object.values(r.outs)[0] ?? null;
    } else if (p.type === 'atmega328p') {
      r.voltage = V(p, '7') - V(p, '8');
      r.powered = r.voltage > 4;
    } else if (p.type === 'transformer') {
      r.voltage = V(p, 'pri1') - V(p, 'pri2');
      r.sec = V(p, 'sec1') - V(p, 'sec2');
    } else if (p.type === 'bbps') {
      r.v5 = V(p, '5v') - V(p, 'gnd');
      r.v33 = V(p, '3v3') - V(p, 'gnd');
    } else if (p.type === 'barreljack') {
      r.voltage = V(p, 'center') - V(p, 'sleeve');
    } else if (p.type === 'timer555') {
      const st = p.state || {};
      r.powered = !!st.on;
      r.high = !!st.q;
      r.vcc = st.vcc ?? 0;
      r.voltage = V(p, '3') - V(p, '1');
      r.trig = V(p, '2') - V(p, '1');
      r.thresh = V(p, '6') - V(p, '1');
    } else if (p.type === 'dff7474') {
      const st = p.state || {};
      const V7 = V(p, '7');
      r.powered = !!st.pwr;
      r.vcc = st.vcc ?? 0;
      r.q1 = !!st.q1; r.q2 = !!st.q2;
      r.d1 = V(p, '2') - V7 > 1.4; r.clk1 = V(p, '3') - V7 > 1.4;
      r.d2 = V(p, '12') - V7 > 1.4; r.clk2 = V(p, '11') - V7 > 1.4;
    } else if (p.type === 'adder7483') {
      const st = p.state || {};
      const V8 = V(p, '8');
      const hi = pin => V(p, pin) - V8 > 1.4 ? 1 : 0;
      r.powered = !!st.pwr;
      r.vcc = st.vcc ?? 0;
      r.a = hi('5') + 2 * hi('3') + 4 * hi('14') + 8 * hi('12');
      r.b = hi('6') + 2 * hi('2') + 4 * hi('15') + 8 * hi('11');
      r.cin = hi('7');
      r.sum = r.a + r.b + r.cin;
      r.cout = r.sum > 15 ? 1 : 0;
    } else if (p.type === 'l293d' || p.type === 'l298n') {
      r.outs = p.state?.outs ?? [null, null, null, null];
      const gnd = p.type === 'l293d' ? '4' : 'gnd';
      r.vcc1 = p.type === 'l293d' ? V(p, '16') - V(p, gnd) : null;
      r.vcc2 = p.type === 'l293d' ? V(p, '8') - V(p, gnd) : null;
      r.vcc = p.type === 'l298n' ? V(p, 'vcc') - V(p, gnd) : null;
      r.on = r.outs.some(x => x != null);
      r.powered = p.type === 'l293d' ? (r.vcc1 ?? 0) > SPECS.driver.vMin : (r.vcc ?? 0) > 1;
    } else if (DISPLAY_TYPES.has(p.type)) {
      r.voltage = V(p, 'vcc') - V(p, 'gnd');
      r.powered = r.voltage > SPECS.display.vMin;
      drawDisplayCanvas(p, r.powered, r);
    } else if (p.type === 'seg4') {
      r.digits = [];
      let anyLit = 0;
      const vf = LED_COLORS[p.props.color]?.vf ?? 1.8;
      for (const d of ['1', '2', '3', '4']) {
        let on = '';
        for (const s of SEGS) if ((res.on.get(`g${p.id}_${d}_${s}`) ?? false) && (res.current.get(`g${p.id}_${d}_${s}`) ?? 0) > 1e-4) on += s;
        r.digits.push(on);
        anyLit += on.length;
      }
      r.current = 0;
      drawDisplayCanvas(p, true, r);
    } else if (p.type === 'matrix8x8') {
      r.cells = [];
      let litCells = 0;
      for (let rr = 0; rr < 8; rr++) {
        const row = [];
        for (let cc = 0; cc < 8; cc++) {
          const on = (res.on.get(`x${p.id}_${rr + 1}_${cc + 1}`) ?? false) && (res.current.get(`x${p.id}_${rr + 1}_${cc + 1}`) ?? 0) > 1e-4;
          row.push(on);
          if (on) litCells++;
        }
        r.cells.push(row);
      }
      r.lit = litCells;
      drawDisplayCanvas(p, true, r);
    } else if (p.type === 'stepper') {
      r.phases = ['a', 'b', 'c', 'd'].map(ph => Math.abs(res.current.get(`st${p.id}_${ph}`) ?? 0) > SPECS.stepper.iOn);
      r.current = ['a', 'b', 'c', 'd'].reduce((s, ph) => s + Math.abs(res.current.get(`st${p.id}_${ph}`) ?? 0), 0);
      r.on = r.phases.some(Boolean);
    } else if (p.type === 'bldc') {
      r.current = ['a', 'b', 'c'].reduce((s, ph) => s + Math.abs(res.current.get(`bl${p.id}_${ph}`) ?? 0), 0);
      r.on = ['a', 'b', 'c'].some(ph => Math.abs(res.current.get(`bl${p.id}_${ph}`) ?? 0) > SPECS.bldc.iOn);
    } else if (p.type === 'neopixel') {
      r.voltage = V(p, 'vcc') - V(p, 'gnd');
      r.din = V(p, 'din') - V(p, 'gnd');
      r.powered = r.voltage > SPECS.neopixel.vMin;
      r.on = r.powered && r.din > SPECS.neopixel.vData;
      const c = LED_COLORS[p.props.color] ?? LED_COLORS.red;
      for (const m of p.lensMats) {
        m.color.set(c.hex);
        m.emissive.set(r.on ? c.glow : '#000000');
        m.emissiveIntensity = r.on ? 1.1 : 0;
        m.opacity = 1;
      }
    } else if (p.type === 'capacitor') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.charge = p.props.uf * 1e-6 * r.voltage;
      r.reversed = r.voltage < -0.5;
    } else if (p.type === 'buzzer' || p.type === 'abuzzer') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.on = I > (p.type === 'abuzzer' ? SPECS.abuzzer.iOn : SPECS.buzzer.iOn);
    } else if (p.type === 'vibmotor') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.on = Math.abs(I) > SPECS.vibmotor.iOn;
    } else if (p.type === 'solenoid') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.on = I > SPECS.solenoid.iOn;
    } else if (p.type === 'motor') {
      r.voltage = V(p, 'pos') - V(p, 'neg');
      r.on = Math.abs(I) > SPECS.motor.iOn;
      r.dir = Math.sign(I);
    } else if (p.type === 'servo') {
      r.voltage = V(p, 'vcc') - V(p, 'gnd');
      r.powered = r.voltage > SPECS.servo.vMin;
      r.signal = V(p, 'sig') - V(p, 'gnd');
      r.target = r.powered ? Math.max(0, Math.min(1, r.signal / r.voltage)) * 180 : null;   // null: no power, the horn stays put
    } else if (isTransistor(p.type)) {
      r.voltage = V(p, 'c') - V(p, 'e');
      r.vbe = V(p, 'b') - V(p, 'e');
      r.ib = p.state?.ib ?? 0;
      r.on = p.state?.on ?? false;
      r.current = res.current.get(`t${p.id}`) ?? 0;          // the collector current
    } else if (p.type === 'pot') {
      r.wiper = V(p, 'wiper') - V(p, 'end2');      // measured from end 2, like a meter's black probe there
      r.voltage = V(p, 'end1') - V(p, 'end2');
    } else if (p.type === 'pushbutton') {
      r.voltage = V(p, '1a') - V(p, '2a');
    } else if (isChip(p)) {
      const def = CHIPS[p.props.chip];
      r.voltage = V(p, String(def.vcc)) - V(p, String(def.gnd));
      r.powered = p.logic.powered;
      r.levels = p.logic.levels;
      r.out = p.logic.out;
    }
    p.reading = r;
    updateMeter(p);
  }
  if (!tick && lit > (runSim.lastLit ?? 0)) blip(880, 0.1, 'triangle', 0.04);
  buzz(live.some(p => (p.type === 'buzzer' || p.type === 'abuzzer') && p.reading?.on));
  runSim.lastLit = lit;

  statusEl.hidden = false;
  if (simMode) { statusEl.className = 'status idle'; statusEl.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" style="vertical-align:-2px"><path d="M4 2l10 6-10 6V2z"/></svg> Simulation mode · click the switches'; }
  else if (shorted) { statusEl.className = 'status short'; statusEl.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px"><path d="M12 2L1 21h22L12 2zm0 4l7.53 13H4.47L12 6zm-1 6v4h2v-4h-2zm0 6v2h2v-2h-2z"/></svg> Short circuit'; }
  else if (!live.length) { statusEl.className = 'status idle'; statusEl.textContent = 'Drag in some parts to start'; }
  else if (live.some(p => (SOURCES.has(p.type) || isBoard(p.type)) && Math.abs(p.reading?.current ?? 0) > 1e-4 && !p.reading?.open)) {
    // a circuit that is simply working stays quiet; the glowing wires say it already
    statusEl.textContent = '';
    statusEl.hidden = true;
  }
  else { statusEl.hidden = true; statusEl.textContent = ''; }
  if (!tick) { renderInspector(); save(); }
  };

  simClock = !caps.length ? null : makeClock({
    // move on by h seconds; returns how fast the busiest capacitor is changing, in volts per second
    step(h) {
      settle(h);
      let fastest = 0;
      for (const { p, el } of caps) {
        const now = res.V[el.a] - res.V[el.b];
        fastest = Math.max(fastest, Math.abs(now - (p.vc ?? 0)) / h);
        p.vc = now;
      }
      return fastest;
    },
    result: () => res,
    // what is on and what is off just now: a circuit whose list keeps changing is blinking
    switches: () => [...timers.map(p => !!p.state?.q), ...transistors.map(p => !!p.state?.on), ...chips.flatMap(p => [...p.logic.out.values()]), ...res.on.values()],
    show(seconds, blurred) { const sharp = res; res = blurred ?? res; passed = seconds; show(true); passed = 0; res = sharp; },
    strained: () => live.some(p => p.strain > 0 && p.strain <= LASTING),
  });
  show();
}

function makeClock(sim) {
  const old = simClock;                       // a circuit changed while blinking keeps its rhythm
  const c = { flows: old?.flows ?? null };
  let asleep = false, now = 0, unseen = 0, list = null, beat = -1, cost = 1, lastPanel = 0;
  let flips = [], turn = null, blur = null;
  const newTurn = () => ({ time: 0, high: 0, sum: new Map(), size: new Map(), up: new Map() });

  // current averaged over one whole blink, so the beads run evenly instead of stopping and starting with every flash
  function follow(h, res) {
    const next = sim.switches(), changed = list ? next.findIndex((v, i) => v !== list[i]) : -1;
    if (changed >= 0) {
      flips.push(now);
      if (beat < 0 || beat >= next.length) beat = changed;
      if (next[beat] && !list[beat]) {
        if (turn && turn.time < 2.5) {
          c.flows = new Map();
          for (const [id, sum] of turn.sum) c.flows.set(id, Math.abs(sum) > turn.size.get(id) * 0.2 ? sum / turn.time : (turn.up.get(id) ?? 0) / (turn.high || 1));
        } else c.flows = null;
        turn = newTurn();
      }
    }
    list = next;
    while (flips.length && now - flips[0] > 1) flips.shift();
    if (turn) {
      turn.time += h; if (next[beat]) turn.high += h;
      if (turn.time > 2.5) { turn = null; c.flows = null; }        // too slow, or it stopped: show the current as it is
      else for (const [id, i] of res.current) {
        if (id[0] !== 'w') continue;
        turn.sum.set(id, (turn.sum.get(id) ?? 0) + i * h); turn.size.set(id, (turn.size.get(id) ?? 0) + Math.abs(i) * h);
        if (next[beat]) turn.up.set(id, (turn.up.get(id) ?? 0) + i * h);
      }
    } else if (!flips.length && now > 2.5) c.flows = null;
    return changed >= 0;
  }

  // faster than the eye can follow, an LED looks steadily lit at its average brightness
  function smear(h, res) {
    const k = Math.min(1, h / 0.25);
    if (!blur || blur.V.length !== res.V.length) blur = { V: [...res.V], current: new Map(res.current), on: new Map(res.on) };
    res.V.forEach((v, i) => { blur.V[i] += (v - blur.V[i]) * k; });
    for (const [id, i] of res.current) { const was = blur.current.get(id) ?? 0; blur.current.set(id, was + (i - was) * k); }
    for (const id of res.on.keys()) blur.on.set(id, blur.current.get(id) > 1e-5);
  }

  c.tick = dt => {
    if (asleep || !(dt > 0)) return;
    const rapid = flips.length > 16, want = Math.ceil(dt / (rapid ? 0.002 : 0.008));
    const n = Math.max(1, Math.min(want, Math.floor(6 / cost))), h = dt / n, began = performance.now();   // at most about 6 ms of work a frame
    let fastest = 0, flipped = false;
    for (let i = 0; i < n; i++) {
      now += h;
      fastest = Math.max(fastest, sim.step(h));
      if (follow(h, sim.result())) flipped = true;
      if (rapid) smear(h, sim.result()); else blur = null;
    }
    cost += ((performance.now() - began) / n - cost) * 0.1; cost = Math.max(0.05, cost);
    unseen += dt;
    const done = fastest < 0.002 && !flips.length && !sim.strained();
    if ((flipped && !rapid) || unseen > 0.05 || done) {
      const seconds = unseen; unseen = 0;
      sim.show(seconds, blur);
      if (simClock !== c) return;                                  // something burned out and the circuit was solved afresh
      // the panel is redrawn a few times a second, and never under a press or the keyboard
      if (selected && (now - lastPanel > 0.2 || done) && !inspectorEl.matches(':active') && !inspectorEl.contains(document.activeElement)) { lastPanel = now; renderInspector(); }
    }
    if (done && !sim.strained()) { asleep = true; c.flows = null; }     // still too much current somewhere: keep counting
  };
  return c;
}

function updateMeter(p) {
  const r = p.reading ?? {};
  const el = p.meterEl;
  if (p.type === 'jumpers') { el.className = 'meter'; el.textContent = ''; return; }
  el.className = metersVisible(p) ? 'meter show' : 'meter';
  el.style.display = '';
  const tag = p.props.label ? `${p.props.label.split(' ')[0]} · ` : '';
  if (p.type === 'isource') {
    el.textContent = r.open ? `${tag}${fmtI(p.props.amps)} · nowhere to go (open)` : `${tag}${fmtI(p.props.amps)} · ${fmtV(r.voltage ?? 0)}`;
    if (r.open) el.classList.add('bad');
    drawSupplyScreen(p);
  } else if (p.type === 'diode') {
    if (p.burnt) { el.textContent = 'burnt out'; el.classList.add('bad'); }
    else if (r.on) { el.textContent = `${tag}${fmtI(r.current)}`; el.classList.add('on'); }
    else el.textContent = `${tag}blocking`;
  } else if (p.type === 'zener') {
    if (r.zener) { el.textContent = `${tag}clamping ${fmtV(Math.abs(r.voltage ?? 0))}`; el.classList.add('on'); }
    else if (r.on) { el.textContent = `${tag}${fmtI(r.current)}`; el.classList.add('on'); }
    else el.textContent = `${tag}blocking`;
  } else if (p.type === 'schottky') {
    if (r.on) { el.textContent = `${tag}${fmtI(r.current)}`; el.classList.add('on'); }
    else el.textContent = `${tag}blocking`;
  } else if (p.type === 'fuse') {
    el.textContent = r.blown ? `${tag}blown` : `${tag}${fmtI(Math.abs(r.current ?? 0))}`;
    if (r.blown) el.classList.add('bad');
  } else if (p.type === 'ldr' || p.type === 'thermistor') {
    el.textContent = `${tag}${fmtOhms(r.ohms ?? 0)} · ${fmtV(r.voltage ?? 0)}`;
  } else if (p.type === 'ceramic') {
    el.textContent = `${tag}${fmtUF(p.props.uf)} · ${fmtV(r.voltage ?? 0)}`;
  } else if (p.type === 'inductor') {
    el.textContent = `${tag}${p.props.mh} mH · ${fmtI(Math.abs(r.current ?? 0))}`;
  } else if (p.type === 'mosfet') {
    el.textContent = r.on ? `${tag}ON · ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}off`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'crystal') {
    el.textContent = `${tag}quartz`;
  } else if (p.type === 'regulator') {
    el.textContent = r.regulated ? `${tag}5 V · ${fmtI(r.current ?? 0)}` : `${tag}dropout ${fmtV(r.vin ?? 0)}`;
    el.classList.add(r.regulated ? 'on' : 'bad');
  } else if (p.type === 'lm317') {
    el.textContent = r.regulated ? `${tag}${fmtV(r.voltage ?? 0)} · ${fmtI(r.current ?? 0)}` : `${tag}dropout ${fmtV(r.vin ?? 0)}`;
    el.classList.add(r.regulated ? 'on' : 'bad');
  } else if (p.type === 'lm358') {
    el.textContent = !r.powered ? `${tag}no power` : `${tag}out ${fmtV(r.out1 ?? 0)} / ${fmtV(r.out2 ?? 0)}`;
    el.classList.add(r.powered ? 'on' : 'bad');
  } else if (p.type === 'rgbled') {
    const lit = RGB_CH.filter(ch => r.channels?.[ch]?.on);
    el.textContent = lit.length ? `${tag}${lit.map(ch => ch.toUpperCase()).join('+')} · ${fmtI(r.current ?? 0)}` : `${tag}off`;
    if (lit.length) el.classList.add('on');
  } else if (p.type === 'pir') {
    el.textContent = r.voltage > 1.5 ? `${tag}MOTION` : `${tag}clear`;
    if (r.voltage > 1.5) el.classList.add('on');
  } else if (p.type === 'ir') {
    el.textContent = r.voltage < 1.5 ? `${tag}obstacle` : `${tag}clear`;
    if (r.voltage < 1.5) el.classList.add('on');
  } else if (p.type === 'sound') {
    el.textContent = `${tag}${fmtV(r.voltage ?? 0)}`;
    if (r.voltage > 0.4) el.classList.add('on');
  } else if (p.type === 'soil') {
    el.textContent = `${tag}${fmtV(r.voltage ?? 0)}`;
    if (r.voltage > 0.4) el.classList.add('on');
  } else if (p.type === 'hall') {
    el.textContent = r.voltage < 1.5 ? `${tag}magnet` : `${tag}no field`;
    if (r.voltage < 1.5) el.classList.add('on');
  } else if (p.type === 'captouch') {
    el.textContent = r.voltage > 1.5 ? `${tag}touched` : `${tag}idle`;
    if (r.voltage > 1.5) el.classList.add('on');
  } else if (p.type === 'mq2') {
    el.textContent = `${tag}${fmtV(r.voltage ?? 0)}${r.digital < 1.5 ? ' · alarm' : ''}`;
    if (r.digital < 1.5) el.classList.add('on');
  } else if (p.type === 'relay') {
    el.textContent = r.on ? `${tag}coil ON · NO closed` : `${tag}NC closed`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'irled') {
    if (p.burnt) { el.textContent = 'burnt out'; el.classList.add('bad'); }
    else if (r.on) { el.textContent = `${tag}emitting IR`; el.classList.add('on'); }
    else el.textContent = `${tag}off`;
  } else if (p.type === 'photodiode') {
    el.textContent = `${tag}${fmtI(r.photo ?? 0)} in light`;
  } else if (p.type === 'abuzzer') {
    el.textContent = r.on ? `${tag}beeping` : `${tag}quiet`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'vibmotor') {
    el.textContent = r.on ? `${tag}buzzing ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}still`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'solenoid') {
    el.textContent = r.on ? `${tag}pulled in · ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}released`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'capacitor') {
    el.textContent = `${tag}${fmtUF(p.props.uf)} · ${fmtV(r.voltage ?? 0)}`;
    if (r.reversed) el.classList.add('bad');
  } else if (isBoard(p.type)) {
    const high = (r.highPins ?? []).map(x => x.toUpperCase());
    el.textContent = `${tag}${p.type === 'arduino' ? 'UNO' : INFO[p.type]?.name ?? 'board'} · ${high.length ? `${high.slice(0, 3).join(' ')}${high.length > 3 ? '…' : ''} high` : '5 V ready'}`;
    if (high.length) el.classList.add('on');
  } else if (p.type === 'buzzer') {
    el.textContent = r.on ? `${tag}beeping` : `${tag}quiet`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'motor') {
    el.textContent = r.on ? `${tag}spinning ${r.dir > 0 ? '↺' : '↻'} ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}stopped`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'servo') {
    el.textContent = r.powered ? `${tag}${Math.round(p.hornAngle ?? 0)}°` : `${tag}no power`;
    if (!r.powered) el.classList.add('bad');
  } else if (isTransistor(p.type)) {
    el.textContent = r.on ? `${tag}ON · ${fmtI(Math.abs(r.current ?? 0))}` : `${tag}off`;
    if (r.on) el.classList.add('on');
  } else if (p.type === 'pot') {
    el.textContent = `${tag}${Math.round(p.props.turn * 100)}% · wiper ${fmtV(r.wiper ?? 0)}`;
  } else if (p.type === 'pushbutton') {
    el.textContent = p.props.pressed ? `${tag}pressed` : `${tag}up`;
    if (p.props.pressed) el.classList.add('on');
  } else if (SOURCES.has(p.type)) {
    el.textContent = `${fmtV(r.voltage ?? 0)} · ${fmtI(r.current ?? 0)}`;
    if (r.shorted) el.classList.add('bad');
    if (p.type === 'supply') drawSupplyScreen(p);
  } else if (p.type === 'led') {
    if (p.burnt) { el.textContent = 'burnt out'; el.classList.add('bad'); }
    else if (r.on) { el.textContent = tag + fmtI(r.current); el.classList.add('on'); }
    else if (r.reversed) { el.textContent = 'backwards'; el.classList.add('bad'); }
    else el.textContent = tag + 'off';
  } else if (p.type === 'resistor') { el.textContent = tag + fmtOhms(p.props.ohms) + (p.props.ideal ? ` · ${fmtI(Math.abs(r.current ?? 0))}` : ''); if (r.hot) el.classList.add('bad'); }
  else if (isDip(p.type)) {
    const names = p.props.names;
    if (names?.some(Boolean)) {
      el.textContent = names.map((n, k) => n ? `${n}=${p.props.on[k] ? 1 : 0}` : '').filter(Boolean).join(' ');
      el.classList.toggle('on', p.props.on.some(Boolean));
    } else el.textContent = `${tag}` + p.props.on.map((on, k) => `${k + 1}:${on ? 'on' : 'off'}`).join(' ');
  }
  else if (p.type === 'switch' || p.type === 'toggle') {
    if (p.props.label?.includes('(')) { el.textContent = `${p.props.label.match(/\((.*)\)/)[1]} = ${p.props.slide === 'right' ? 1 : 0}`; el.classList.toggle('on', p.props.slide === 'right'); }
    else el.style.display = 'none';
  } else if (p.type === 'rotary') {
    el.textContent = `${tag}pos ${r.position ?? 1}${Math.abs(r.current ?? 0) > 1e-4 ? ` · ${fmtI(Math.abs(r.current))}` : ''}`;
    if (Math.abs(r.current ?? 0) > 1e-4) el.classList.add('on');
  } else if (p.type === 'keypad44') {
    if (r.pressed?.length) { el.textContent = `${tag}key ${r.pressed.map(k => k + 1).join('+')} · ${fmtI(r.current)}`; el.classList.add('on'); }
    else el.textContent = `${tag}no key`;
  } else if (isChip(p)) {
    if (!r.powered) { el.textContent = `${tag}no power`; el.classList.add('bad'); }
    else { el.textContent = `${tag}${p.props.chip}`; el.classList.add('on'); }
  } else if (p.type === 'sevenseg') {
    if (p.burnt) { el.textContent = 'burnt out'; el.classList.add('bad'); }
    else if (r.lit) { el.textContent = `${tag}shows ${r.char === '?' ? 'a symbol' : r.char || '.'}`; el.classList.add('on'); }
    else el.textContent = `${tag}dark`;
  } else if (isExtraType(p.type)) {
    extraMeter(p, r, el, tag);
  }
}

// =================================================================== selection + inspector
function select(sel) {
  group = [];
  for (const h of groupHelpers) { scene.remove(h); h.dispose(); }
  groupHelpers = [];
  selected = sel;
  for (const p of parts.values()) p.meterEl?.classList.toggle('show', metersVisible(p));
  if (selHelper) { scene.remove(selHelper); selHelper.dispose(); selHelper = null; }
  for (const w of wires.values()) w.mesh.material.emissiveIntensity = sel?.kind === 'wire' && sel.id === w.id ? 0.5 : 0;
  refreshWireHandles();
  if (sel?.kind === 'part') {
    selHelper = new THREE.BoxHelper(parts.get(sel.id).model, 0x1e88e5);
    selHelper.material.depthTest = false;
    selHelper.renderOrder = 3;
    scene.add(selHelper);
  }
  renderInspector();
  for (const fn of selectionHooks) fn(selected);
}

/** select several parts and wires at once; one or none falls back to the ordinary selection */
function selectMany(list) {
  if (list.length < 2) { select(list[0] ?? null); return; }
  select(null);
  group = list;
  for (const g of group) {
    if (g.kind === 'wire') { wires.get(g.id).mesh.material.emissiveIntensity = 0.5; continue; }
    const h = new THREE.BoxHelper(parts.get(g.id).model, 0x1e88e5);
    h.material.depthTest = false;
    h.renderOrder = 3;
    scene.add(h);
    groupHelpers.push(h);
  }
  renderInspector();
  for (const fn of selectionHooks) fn(selected);
}
const selection = () => (group.length ? group : selected ? [selected] : []);
function toggleInSelection(item) {
  const now = selection(), rest = now.filter(g => g.kind !== item.kind || g.id !== item.id);
  selectMany(rest.length < now.length ? rest : [...now, item]);
}
function removeGroup() {
  const list = group;
  pushUndo();
  select(null);
  for (const g of list) if (g.kind === 'wire' && wires.has(g.id)) removeWire(wires.get(g.id));
  // parts come off before the breadboards that carry them
  const gone = list.filter(g => g.kind === 'part').map(g => parts.get(g.id)).filter(Boolean);
  for (const p of gone.sort((a, b) => isBreadboardType(a.type) - isBreadboardType(b.type))) removePart(p);
  runSim();
}

// ---- drawing a box around things to select them
const areaEl = document.createElement('div');
areaEl.id = 'select-area';
areaEl.hidden = true;
document.body.appendChild(areaEl);
let area = null;                  // {x0, y0, x1, y1, add} in window pixels
function drawArea(e) {
  area.x1 = e.clientX; area.y1 = e.clientY;
  areaEl.hidden = false;
  areaEl.style.left = `${Math.min(area.x0, area.x1)}px`;
  areaEl.style.top = `${Math.min(area.y0, area.y1)}px`;
  areaEl.style.width = `${Math.abs(area.x1 - area.x0)}px`;
  areaEl.style.height = `${Math.abs(area.y1 - area.y0)}px`;
}
function dropArea() { area = null; areaEl.hidden = true; }
function finishArea() {
  const a = area, r = el.getBoundingClientRect(), v = new THREE.Vector3(), box = new THREE.Box3();
  dropArea();
  const inside = (x, y, z) => {
    v.set(x, y, z).project(camera);
    const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
    return v.z < 1 && sx >= Math.min(a.x0, a.x1) && sx <= Math.max(a.x0, a.x1) && sy >= Math.min(a.y0, a.y1) && sy <= Math.max(a.y0, a.y1);
  };
  const found = [];
  for (const p of parts.values()) {
    if (p === placing) continue;
    box.setFromObject(p.model);
    const { min, max } = box;
    // a breadboard has to be all the way inside, so a box drawn on it picks only what is plugged in there
    const hit = isBreadboardType(p.type)
      ? [min.x, max.x].every(x => [min.z, max.z].every(z => inside(x, max.y, z)))
      : inside((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
    if (hit) found.push({ kind: 'part', id: p.id });
  }
  for (const w of wires.values()) if ([w.a, w.b].every(ep => { const p = epWorld(ep); return p && inside(p.x, p.y, p.z); })) found.push({ kind: 'wire', id: w.id });
  const keep = a.add ? selection().filter(g => !found.some(f => f.kind === g.kind && f.id === g.id)) : [];
  selectMany([...keep, ...found]);
}

// ---- moving everything that is selected, hole by hole, so the pieces keep their places next to each other
let groupDrag = null;
function startGroupDrag(point) {
  pushUndo();
  const ids = new Set(group.filter(g => g.kind === 'part').map(g => g.id));
  const roots = [...ids].map(id => parts.get(id)).filter(p => !ids.has(p.mount));      // the rest ride on their breadboard
  const rides = id => ids.has(id) || ids.has(parts.get(id)?.mount);
  const lines = [];
  for (const w of wires.values()) {
    const own = inGroup('wire', w.id);
    const ends = ['a', 'b'].map(k => {
      const ep = w[k], carried = ep.kind === 'pin' ? rides(ep.part) : ids.has(ep.board);
      return { k, ep, carried, from: !carried && own && ep.kind === 'hole' ? epWorld(ep) : null };
    });
    if (ends.some(n => n.carried || n.from)) lines.push({ w, ends, joints: w.joints.map(j => ({ ...j })) });
  }
  const board = parts.get(roots.find(p => p.mount != null)?.mount ?? lines.flatMap(l => l.ends).find(n => n.from)?.ep.board);
  groupDrag = {
    plane: new THREE.Plane(UP, -point.y), point: point.clone(), lines, dx: 0, dz: 0, steps: { x: 0, z: 0 },
    turn: board ? board.rot * Math.PI / 2 : 0,
    roots: roots.map(part => { const at = worldPos(part); return { part, x: at.x, z: at.z }; }),
  };
}
function moveGroup(commit) {
  const gd = groupDrag, up = UP, step = new THREE.Vector3();
  const at = commit ? null : ray.ray.intersectPlane(gd.plane, new THREE.Vector3());
  if (at) {
    step.subVectors(at, gd.point).setY(0).applyAxisAngle(up, -gd.turn);
    const steps = { x: Math.round(step.x), z: Math.round(step.z) };
    if (steps.x === gd.steps.x && steps.z === gd.steps.z) return;
    gd.steps = steps;
    step.set(steps.x, 0, steps.z).applyAxisAngle(up, gd.turn);
    gd.dx = step.x; gd.dz = step.z;
  } else if (!commit) return;
  const how = { ignore: new Set(gd.roots.map(r => r.part.id)), beside: true };
  for (const r of gd.roots) placePart(r.part, r.x + gd.dx, r.z + gd.dz, commit, how);
  for (const { w, ends, joints } of gd.lines) {
    // a selected wire takes its ends along to the matching holes; if one would miss the board, both stay
    const next = ends.map(n => {
      if (!n.from) return n.ep;
      const at = (dx, dz) => {
        const p = n.from.clone().add(new THREE.Vector3(dx, 0, dz).applyAxisAngle(up, gd.turn));
        for (const b of boards()) { const h = holeAtWorld(b, p, 0.45); if (h) return { kind: 'hole', board: b.id, hole: h.key }; }
        return null;
      };
      // an end that would run off its rows keeps its row: that is the same strip further along, and rails have gaps to step over
      const rail = /^[FN][pn]/.test(n.ep.hole), { x, z } = gd.steps;
      return at(x, z) ?? at(x, 0) ?? (rail ? at(x + 1, 0) ?? at(x - 1, 0) : null);
    });
    const ok = next.every(Boolean);
    ends.forEach((n, i) => { w[n.k] = ok ? next[i] : n.ep; });
    const along = ok && ends.every(n => n.carried || n.from);
    w.joints = joints.map(j => (along ? { x: j.x + gd.dx, y: j.y, z: j.z + gd.dz } : { ...j }));
  }
  updateAllWires();
  for (const h of groupHelpers) h.update();
}
function endGroupDrag() {
  moveGroup(true);
  groupDrag = null;
  runSim();
  selectMany(group);              // redraw the outlines and the wire glow
}

// =================================================================== floating rotate button
const rotateBtn = document.createElement('button');
rotateBtn.className = 'rotate-btn';
rotateBtn.type = 'button';
rotateBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>';
rotateBtn.title = 'Rotate: click or drag, 90° at a time';
document.body.appendChild(rotateBtn);
let rotating = null;

/** Turn a part to `rot` quarter turns; a breadboard carries the parts plugged into it. */
function setPartRot(part, rot) {
  const delta = rot - part.rot;
  if (part.group.parent === scene && !isBreadboardType(part.type)) { const to = turnedAt(part, rot); part.group.position.x = to.x; part.group.position.z = to.z; }
  part.rot = ((rot % 4) + 4) % 4;
  const boardY = part.group.parent === scene ? 0 : (part.group.parent?.rotation.y ?? 0);   // rot is the turn in the world
  part.group.rotation.y = part.rot * Math.PI / 2 - boardY;
  if (isBreadboardType(part.type)) {
    for (const p of parts.values()) if (p.mount === part.id) p.rot = (((p.rot + delta) % 4) + 4) % 4;
  }
  part.group.updateMatrixWorld(true);
  updateAllWires();
  selHelper?.update();
}

function placeRotateBtn() {
  const p = selected?.kind === 'part' && !simMode && !placing && !drag && view !== '2d' ? parts.get(selected.id) : null;
  if (!p) { rotateBtn.style.display = 'none'; return; }
  let x, y;
  const m = p.meterEl.getBoundingClientRect();          // sit just above the reading when there is one
  if (m.height) { x = m.left + m.width / 2; y = m.top - 22; }
  else {
    const top = worldPos(p);
    top.y += templates[p.type].box.max.y;
    top.project(camera);
    if (top.z > 1) { rotateBtn.style.display = 'none'; return; }
    x = (top.x * 0.5 + 0.5) * window.innerWidth;
    y = (-top.y * 0.5 + 0.5) * window.innerHeight - 30;
  }
  rotateBtn.style.display = 'block';
  rotateBtn.style.left = `${x}px`;
  rotateBtn.style.top = `${y}px`;
}

rotateBtn.addEventListener('pointerdown', e => {
  const p = selected?.kind === 'part' ? parts.get(selected.id) : null;
  if (!p || e.button !== 0 || !canEdit()) return;
  e.preventDefault(); e.stopPropagation();
  const c = p.group.localToWorld(templates[p.type].box.getCenter(new THREE.Vector3())).project(camera);      // it turns about its middle, so measure from there
  const cx = (c.x * 0.5 + 0.5) * window.innerWidth, cy = (-c.y * 0.5 + 0.5) * window.innerHeight;
  rotating = { part: p, cx, cy, x0: e.clientX, y0: e.clientY, a: Math.atan2(e.clientY - cy, e.clientX - cx), acc: 0, startRot: p.rot, was: { rot: p.rot, x: worldPos(p).x, z: worldPos(p).z, mount: p.mount }, moved: false };
});
window.addEventListener('pointermove', e => {
  const r = rotating;
  if (!r) return;
  if (!r.moved) {
    if (Math.hypot(e.clientX - r.x0, e.clientY - r.y0) < 5) return;
    r.moved = true;
  }
  const a = Math.atan2(e.clientY - r.cy, e.clientX - r.cx);
  let d = a - r.a;                                        // unwrap, so a drag past ±180° keeps turning the same way
  if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
  r.a = a;
  r.acc -= d;                                             // the screen angle grows clockwise, a positive rotation.y is anticlockwise
  const rot = Math.round(r.startRot + r.acc / (Math.PI / 2));      // parts only stand at 0, 90, 180 or 270 degrees
  if (((rot % 4) + 4) % 4 === r.part.rot) return;
  if (!r.turned) { r.turned = true; pushUndo(); }
  setPartRot(r.part, rot);
});
function endRotate() {
  const r = rotating;
  if (!r) return;
  rotating = null;
  const p = r.part;
  if (!r.moved) { pushUndo(); rotatePart(p); }            // a plain click is a quarter turn
  else if (r.turned) {
    const pos = worldPos(p);
    if (r.was.mount) {                                     // legs only fit holes at quarter turns: take the one nearest to where it was let go
      const q = ((p.rot % 4) + 4) % 4, near = Math.round(q) % 4;
      turnPlugged(p, near === r.was.rot ? [near] : [near, (near + (q > near ? 1 : 3)) % 4], r.was);
    } else placePart(p, pos.x, pos.z, true);
    updateAllWires();
    selHelper?.update();
  }
  runSim();
}
window.addEventListener('pointerup', endRotate);
window.addEventListener('pointercancel', endRotate);

let holdInspector = false;     // true while the knob slider is being dragged (re-drawing would drop the drag)
function ohmsField(ohms) {
  const [, mult] = [...OHM_UNITS].reverse().find(([, m]) => ohms >= m) ?? OHM_UNITS[0];
  const num = +(ohms / mult).toPrecision(6);
  return `<div class="ohms-field"><input type="number" min="0" step="any" value="${num}" data-ohmsnum aria-label="Resistance">
    <select data-ohmsunit aria-label="Unit">${OHM_UNITS.map(([name, m]) =>
      `<option value="${m}" ${m === mult ? 'selected' : ''}>${name}</option>`).join('')}</select></div>`;
}
const wireSwatches = (color, attr = 'color') => `<div class="swatches wire-swatches">${WIRE_COLORS.map(c =>
  `<button type="button" class="swatch ${String(color).toLowerCase() === c ? 'sel' : ''}" data-${attr}="${c}" title="${WIRE_COLOR_NAMES[c] ?? c}" aria-label="${WIRE_COLOR_NAMES[c] ?? c} colour" style="background:${c}"></button>`).join('')}</div>`;
function renderWireToolInspector() {
  inspectorEl.classList.remove('hidden');
  inspectorEl.innerHTML = `<h3>Jumper Wire</h3>`
    + `<p class="note" style="margin-top:0">One flexible wire. Click a <b>pin or breadboard hole</b> to start. While drawing, click empty space to add route joints, then click the far end to connect it. Press <kbd>Esc</kbd> to cancel.</p>`
    + `<div class="label">Wire color</div>${wireSwatches(wireToolColor, 'newcolor')}`
    + `<div class="btns"><button type="button" data-act="cancelwire">Cancel</button></div>`
    + `<p class="note">After placing, pull a teal point up to lift the wire or sideways to bend it. Drag an orange joint to move it, or its arrow to raise and lower it.</p>`;
}
function renderInspector() {
  if (holdInspector) return;
  if (group.length) {
    const np = group.filter(g => g.kind === 'part').length, nw = group.length - np;
    const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
    inspectorEl.classList.remove('hidden');
    inspectorEl.innerHTML = `<h3>${[np && count(np, 'part'), nw && count(nw, 'wire')].filter(Boolean).join(' and ')} selected</h3>`
      + (readOnly ? '' : '<p class="note">Drag any of them to move them all. Hold <b>Shift</b> and click to add or remove one.</p>')
      + `<div class="btns"><button type="button" data-act="cleargroup">Deselect</button><button type="button" data-act="deletegroup" class="danger">Delete all</button></div>`;
    return;
  }
  if (!selected) {
    if (wireTool) renderWireToolInspector(); else inspectorEl.classList.add('hidden');
    return;
  }
  inspectorEl.classList.remove('hidden');
  const row = (k, v) => `<div class="row"><span>${k}</span><b>${v}</b></div>`;
  let html = '';
  if (selected.kind === 'part') {
    const p = parts.get(selected.id);
    if (!p) { select(null); return; }
    const r = p.reading ?? {};
    html += `<h3>${partTitle(p)}</h3>`;
    if (p.type === 'battery') {
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('Current', fmtI(r.current ?? 0)) + row('Power', fmtW((r.voltage ?? 0) * (r.current ?? 0)));
      html += `<p class="note">Wire the small round stud (<b>+</b>) and the big socket (<b>−</b>) to the breadboard's power rails.</p>`;
    } else if (p.type === 'led') {
      html += `<div class="label">Color</div><div class="swatches">${Object.entries(LED_COLORS).map(([k, c]) =>
        `<div class="swatch ${k === p.props.color ? 'sel' : ''}" data-led="${k}" title="${c.label} · turns on at ${c.vf} V" style="background:${c.hex}"></div>`).join('')}</div>`;
      html += row('State', p.burnt ? 'Burnt out' : r.on ? 'On' : 'Off') + row('Current', fmtI(r.current ?? 0)) + row('Voltage', fmtV(r.voltage ?? 0))
        + row('Brightness', `${Math.round(Math.min(1, (r.current ?? 0) / SPECS.led.iFull) * 100)}%`) + row('Turn-on voltage', `${LED_COLORS[p.props.color].vf} V`);
      html += `<p class="note">Current only flows from the <b>anode</b> (bent leg) to the <b>cathode</b> (flat side). Always use a resistor in series!</p>`;
      if (p.burnt) html += `<div class="btns"><button data-act="repair" class="primary">Replace LED</button></div>`;
    } else if (p.type === 'resistor') {
      html += `<div class="label">Resistance</div><div class="chips">${RES_VALUES.map(v =>
        `<button class="chip ${v === p.props.ohms ? 'sel' : ''}" data-ohms="${v}">${fmtOhms(v)}</button>`).join('')}</div>`;
      html += ohmsField(p.props.ohms);
      const [d1, d2, m] = resistorBands(p.props.ohms);
      html += `<div class="bands">${[BAND_HEX[d1], BAND_HEX[d2], BAND_HEX[m], GOLD_HEX].map(c => `<i style="background:${c}"></i>`).join('')}
        <span>${d1}${d2} × 10<sup>${m}</sup></span></div>`;
      html += row('Resistance', fmtOhms(p.props.ohms)) + row('Current', fmtI(r.current ?? 0)) + row('Voltage across', fmtV(Math.abs(r.voltage ?? 0))) + row('Heat', fmtW(r.power ?? 0));
      if (p.props.ideal) html += `<p class="note">This is an <b>ideal</b> (textbook) resistor from a diagram, so it never overheats.</p>`;
      html += `<p class="note">Ohm's law: current = voltage ÷ resistance. Bigger resistance → less current → dimmer LED.</p>`;
    } else if (p.type === 'switch' || p.type === 'toggle') {
      const isTog = p.type === 'toggle';
      html += row('Position', p.props.slide === 'left' ? 'Left' : 'Right') + row('Current', fmtI(Math.abs(r.current ?? 0)));
      html += `<p class="note">${isTog ? 'A toggle switch is a lever-driven changeover switch: the' : 'The'} middle (<b>common</b>) pin connects to the <b>left</b> pin when the lever is left${isTog ? '' : ' / slid left'}, and to the <b>right</b> pin when it is right.</p>`;
      html += `<div class="btns"><button data-act="toggle" class="primary">${isTog ? 'Flip' : 'Slide'} ${p.props.slide === 'left' ? 'right <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" style="vertical-align:-1px"><path d="M1 7h11M9 4l3 3-3 3"/></svg>' : '<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" style="vertical-align:-1px"><path d="M15 7H4M7 4L4 7l3 3"/></svg> left'}</button></div>`;
    } else if (p.type === 'rotary') {
      const pos = r.position ?? 1;
      html += `<div class="label">Position (click a contact)</div><div class="chips">${[1, 2, 3, 4].map(n =>
        `<button class="chip ${pos === n ? 'sel' : ''}" data-rot="${n}">${n}</button>`).join('')}</div>`;
      html += row('Common connected to', `Position ${pos}`) + row('Current', fmtI(Math.abs(r.current ?? 0)));
      html += `<p class="note">A <b>rotary switch</b> is a selector: turning the knob connects the <b>common</b> pin to one of the numbered contacts (1–4). Clicking it in simulate mode also turns it to the next position.</p>`;
    } else if (p.type === 'keypad44') {
      const pressed = r.pressed ?? [];
      html += `<div class="label">Keys (click to press)</div><div class="chips kp-chips">${p.props.keys.map((on, k) =>
        `<button class="chip ${on ? 'sel' : ''}" data-key="${k}">${k + 1}</button>`).join('')}</div>`;
      html += row('Keys held', pressed.length ? pressed.map(k => k + 1).join(', ') : 'none') + row('Current', fmtI(r.current ?? 0));
      html += `<p class="note">Inside a <b>4×4 membrane keypad</b> the 16 buttons sit at the crossings of 4 rows (pins <b>R1–R4</b>) and 4 columns (pins <b>C1–C4</b>). Pressing a key joins its row pin to its column pin — that lets a microcontroller find 16 keys with only 8 pins by scanning rows and columns.</p>`;
    } else if (isDip(p.type)) {
      html += `<div class="label">Switches (click one, or click a lever on the box)</div><div class="chips">${p.props.on.map((on, k) =>
        `<button class="chip ${on ? 'sel' : ''}" data-dip="${k}">${k + 1}${dipName(p, k)}: ${on ? 'ON' : 'off'}</button>`).join('')}</div>`;
      html += `<p class="note">A switch box holds ${DIP_LEVERS[p.type]} on/off switches. Switch <b>k</b> connects pin k (front row) to the pin straight across from it (back row) when its lever is slid to <b>ON</b>.</p>`;
    } else if (p.type === 'isource') {
      html += `<div class="label">Output current</div><div class="chips">${[...new Set([...ISOURCE_AMPS, p.props.amps])].sort((a, b) => a - b).map(v =>
        `<button class="chip ${v === p.props.amps ? 'sel' : ''}" data-amps="${v}">${fmtI(v)}</button>`).join('')}</div>`;
      html += row('Current', fmtI(p.props.amps)) + row('Voltage across it', r.open ? 'no path!' : fmtV(r.voltage ?? 0)) + row('Power', fmtW(Math.abs((r.voltage ?? 0) * p.props.amps)));
      html += `<p class="note">A current source pushes the <b>same current</b> out of its <b>+</b> post no matter what is connected, and raises or lowers its voltage to do it. It needs a complete loop back to <b>−</b>.</p>`;
    } else if (p.type === 'diode') {
      html += row('State', p.burnt ? 'Burnt out' : r.on ? 'Conducting' : 'Blocking') + row('Current', fmtI(r.current ?? 0)) + row('Voltage', fmtV(r.voltage ?? 0)) + row('Turn-on voltage', `${SPECS.diode.vf} V`);
      html += `<p class="note">A diode lets current flow only from the <b>anode</b> to the <b>cathode</b> (the end with the silver band), like a one-way valve.</p>`;
      if (p.burnt) html += `<div class="btns"><button data-act="repair" class="primary">Replace diode</button></div>`;
    } else if (p.type === 'capacitor') {
      html += `<div class="label">Capacitance</div><div class="chips">${CAP_VALUES.map(v =>
        `<button class="chip ${v === p.props.uf ? 'sel' : ''}" data-uf="${v}">${fmtUF(v)}</button>`).join('')}</div>`;
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('Stored charge', `${((r.charge ?? 0) * 1e6).toFixed(1)} µC`) + row('Current', Math.abs(r.current ?? 0) < 1e-3 ? `${Math.round((r.current ?? 0) * 1e6) || 0} µA` : fmtI(r.current));
      html += `<p class="note">A capacitor stores charge. It fills up and empties through the parts around it, and a bigger capacitor or resistor makes that slower. The stripe marks the <b>−</b> leg.</p>`;
    } else if (p.type === 'buzzer') {
      html += row('State', r.on ? 'Beeping' : 'Quiet') + row('Current', fmtI(r.current ?? 0)) + row('Voltage', fmtV(r.voltage ?? 0));
      html += `<p class="note">The buzzer beeps when current flows from its <b>+</b> leg to its <b>−</b> leg.</p>`;
    } else if (p.type === 'abuzzer') {
      html += row('State', r.on ? 'Beeping (steady)' : 'Quiet') + row('Current', fmtI(r.current ?? 0)) + row('Voltage', fmtV(r.voltage ?? 0));
      html += `<p class="note">An <b>active buzzer</b> has its own oscillator inside, so it makes a steady tone whenever DC power reaches its <b>+</b> and <b>−</b> legs. It needs more current than a logic pin gives — switch it with a transistor for a loud beep. The longer leg is <b>+</b>.</p>`;
    } else if (p.type === 'vibmotor') {
      html += row('State', r.on ? 'Buzzing' : 'Still') + row('Current', fmtI(Math.abs(r.current ?? 0))) + row('Voltage', fmtV(Math.abs(r.voltage ?? 0)));
      html += `<p class="note">A <b>vibration motor</b> is a tiny DC motor with an off-centre weight. When current flows it spins and the lopsided weight shakes the whole device — that is how phones buzz. It only turns one way and needs only a few volts; switch it with a transistor.</p>`;
    } else if (p.type === 'solenoid') {
      html += row('State', r.on ? 'Plunger pulled in' : 'Plunger released') + row('Current', fmtI(Math.abs(r.current ?? 0))) + row('Voltage', fmtV(Math.abs(r.voltage ?? 0)));
      html += `<p class="note">A <b>solenoid</b> is a coil wound around a movable iron plunger. Current in the coil makes a magnetic field that pulls the plunger in; switch the current off and a spring pushes it back. Solenoids are used for door locks, valves and pinball flippers.</p>`;
    } else if (p.type === 'irled') {
      html += row('State', p.burnt ? 'Burnt out' : r.on ? 'Emitting infrared' : 'Off') + row('Forward voltage', fmtV(r.voltage ?? 0)) + row('Current', fmtI(Math.abs(r.current ?? 0)));
      html += `<p class="note">An <b>infrared LED</b> works just like a normal LED but emits light beyond red, which our eyes cannot see. Remote controls use it at 38 kHz, and an IR receiver or photodiode can sense it. Its forward drop is only about 1.2 V, so it still needs a series resistor.</p>`;
    } else if (p.type === 'photodiode') {
      html += `<div class="label">Light: <span data-sliderlabel="light">${p.props.light}%</span></div><input type="range" min="0" max="100" value="${p.props.light}" data-slider="light" data-unit="%" class="range">`;
      html += row('Photocurrent', fmtI(r.photo ?? 0)) + row('Voltage', fmtV(r.voltage ?? 0)) + row('Mode', r.conducting ? 'Forward conducting' : 'Reverse biased');
      html += `<p class="note">A <b>photodiode</b> is a diode that lets a small reverse current flow when light hits its junction — about ${(SPECS.photodiode.iFull * 1000).toFixed(0)} mA in full light here. Wire it <b>backwards</b> (cathode to +) with a resistor and the voltage across the resistor follows the light, perfect for light meters and IR receivers.</p>`;
    } else if (isTransistor(p.type)) {
      const pnp = p.type === 'pnp';
      html += row('State', r.on ? 'Conducting (ON)' : 'Blocking (off)') + row('Base current', fmtI(Math.abs(r.ib ?? 0)))
        + row('Collector current', fmtI(Math.abs(r.current ?? 0))) + row(pnp ? 'Emitter → collector' : 'Collector → emitter', fmtV(Math.abs(r.voltage ?? 0)));
      html += `<p class="note">A transistor is a switch with no moving parts: a <b>small current into the base</b> lets a
        <b>much bigger current</b> flow from ${pnp ? 'the emitter to the collector' : 'the collector to the emitter'}.
        ${pnp ? 'A PNP turns on when its base is pulled <b>low</b>, so it switches the <b>+</b> side of a load.' : 'An NPN turns on when its base is pulled <b>high</b>, so it switches the <b>−</b> side of a load.'}
        Always put a <b>resistor</b> (about 1 kΩ) in series with the base. Legs, flat face towards you, left to right: <b>E, B, C</b>.</p>`;
    } else if (p.type === 'motor') {
      html += row('State', r.on ? (r.dir > 0 ? 'Spinning anticlockwise' : 'Spinning clockwise') : 'Stopped')
        + row('Current', fmtI(Math.abs(r.current ?? 0))) + row('Voltage', fmtV(Math.abs(r.voltage ?? 0)));
      html += `<p class="note">Current through a motor makes a magnetic field that pushes the rotor round. More current → faster.
        Swap the two leads and it spins the other way (directions are seen from above). A motor pulls a lot of current, so switch it with a
        <b>transistor</b> rather than straight from a logic chip.</p>`;
    } else if (p.type === 'servo') {
      html += row('Supply', fmtV(r.voltage ?? 0)) + row('Signal pin', fmtV(r.signal ?? 0))
        + row('Horn angle', r.powered ? `${Math.round(p.hornAngle ?? 0)}°` : 'no power');
      html += `<p class="note">A servo turns its horn to a position and holds it there. The three leads are
        <b>ground</b>, <b>+5 V</b> and <b>signal</b>. A real servo reads a pulse (PWM) on the signal pin;
        here the <b>voltage</b> on that pin stands in for the pulse width: 0 V → 0°, full supply → 180°.
        Try it with a potentiometer or a switch.</p>`;
    } else if (p.type === 'pot') {
      html += `<div class="label">Total resistance</div><div class="chips">${POT_VALUES.map(v =>
        `<button class="chip ${v === p.props.ohms ? 'sel' : ''}" data-potohms="${v}">${fmtOhms(v)}</button>`).join('')}</div>`;
      html += ohmsField(p.props.ohms);
      html += `<div class="label">Knob: <span data-turnlabel>${Math.round(p.props.turn * 100)}%</span></div><input type="range" min="0" max="100" value="${Math.round(p.props.turn * 100)}" data-turn class="range">`;
      html += row('End 1 → wiper', fmtOhms(Math.round(p.props.ohms * p.props.turn))) + row('Wiper → end 2', fmtOhms(Math.round(p.props.ohms * (1 - p.props.turn)))) + row('Wiper (from end 2)', fmtV(r.wiper ?? 0));
      html += `<p class="note">Drag the <b>Knob</b> slider above to turn it — the 3D knob follows the slider, it can't be dragged itself.
        Turning slides the middle (wiper) leg along a resistor, so it can split a voltage (a voltage divider) or work as a variable resistor.</p>`;
    } else if (p.type === 'pushbutton') {
      html += row('State', p.props.pressed ? 'Pressed (connected)' : 'Up (open)');
      html += `<p class="note">Hold the mouse down on the button to press it. Legs on the same side (1a/1b and 2a/2b) are always joined; pressing joins side 1 to side 2.</p>`;
    } else if (p.type === 'supply') {
      html += `<div class="label">Output voltage</div><div class="chips">${[...new Set([...SUPPLY_VOLTS, p.props.volts])].sort((a, b) => a - b).map(v =>
        `<button class="chip ${v === p.props.volts ? 'sel' : ''}" data-volts="${v}">${v} V</button>`).join('')}</div>`;
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('Current', fmtI(r.current ?? 0)) + row('Power', fmtW((r.voltage ?? 0) * (r.current ?? 0)));
      html += `<p class="note">A bench supply gives a steady voltage. Logic chips (74xx) need <b>5 V</b>. Red post is <b>+</b>, black post is <b>−</b>.${p.props.ideal ? ' This one is an <b>ideal</b> source from a diagram (no current limit).' : ''}</p>`;
    } else if (p.type === 'zener') {
      html += `<div class="label">Zener voltage</div><div class="chips">${[3.3, 5.1, 6.2, 9.1].map(v =>
        `<button class="chip ${v === p.props.volts ? 'sel' : ''}" data-zvolts="${v}">${v} V</button>`).join('')}</div>`;
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('State', r.zener ? 'Clamping (reverse breakdown)' : r.on ? 'Conducting forward' : 'Blocking');
      html += `<p class="note">Forward it behaves like a normal diode (0.7 V). Wired backwards it blocks until the voltage reaches its <b>zener voltage</b>, then holds the voltage there — that is how it makes a stable reference.</p>`;
    } else if (p.type === 'schottky') {
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('State', r.on ? 'Conducting' : 'Blocking');
      html += `<p class="note">A Schottky diode has a much smaller forward drop (<b>0.3 V</b>) than a normal diode, so it wastes less power. Same one-way valve rule.</p>`;
    } else if (p.type === 'fuse') {
      html += `<div class="label">Rating</div><div class="chips">${[0.1, 0.5, 1, 2].map(v =>
        `<button class="chip ${v === p.props.amps ? 'sel' : ''}" data-famps="${v}">${v} A</button>`).join('')}</div>`;
      html += row('State', p.blown ? 'Blown (open)' : 'Intact') + row('Current', fmtI(Math.abs(r.current ?? 0)));
      if (p.blown) html += `<div class="btns"><button data-act="repair" class="primary">Replace fuse</button></div>`;
      html += `<p class="note">A fuse is a thin wire that melts when the current passes its <b>rating</b>. It protects the rest of the circuit — once blown it is an open gap.</p>`;
    } else if (p.type === 'ldr') {
      html += `<div class="label">Light: <span data-sliderlabel="light">${p.props.light}%</span></div><input type="range" min="1" max="100" value="${p.props.light}" data-slider="light" data-unit="%" class="range">`;
      html += row('Resistance', fmtOhms(r.ohms ?? 0)) + row('Voltage across', fmtV(r.voltage ?? 0));
      html += `<p class="note">A photoresistor's resistance <b>falls</b> when more light hits it. Slide the light up to simulate shining a torch on it.</p>`;
    } else if (p.type === 'thermistor') {
      html += `<div class="label">Temperature: <span data-sliderlabel="temp">${p.props.temp} °C</span></div><input type="range" min="0" max="100" value="${p.props.temp}" data-slider="temp" data-unit=" °C" class="range">`;
      html += row('Resistance', fmtOhms(r.ohms ?? 0)) + row('Voltage across', fmtV(r.voltage ?? 0));
      html += `<p class="note">This is an <b>NTC</b> thermistor: as it warms up its resistance drops (10 kΩ at 25 °C).</p>`;
    } else if (p.type === 'ceramic') {
      html += `<div class="label">Capacitance</div><div class="chips">${[[0.01, '10 nF'], [0.1, '100 nF'], [1, '1 µF'], [10, '10 µF']].map(([v, l]) =>
        `<button class="chip ${v === p.props.uf ? 'sel' : ''}" data-cuf="${v}">${l}</button>`).join('')}</div>`;
      html += row('Voltage', fmtV(r.voltage ?? 0)) + row('Stored charge', `${((r.charge ?? 0) * 1e6).toFixed(2)} µC`);
      html += `<p class="note">A small ceramic capacitor. There is no + or − leg — it can go either way round. Like any capacitor it blocks steady DC.</p>`;
    } else if (p.type === 'inductor') {
      html += `<div class="label">Inductance</div><div class="chips">${[[1, '1 mH'], [10, '10 mH'], [100, '100 mH']].map(([v, l]) =>
        `<button class="chip ${v === p.props.mh ? 'sel' : ''}" data-mh="${v}">${l}</button>`).join('')}</div>`;
      html += row('Resistance', 'coil wire') + row('Current', fmtI(Math.abs(r.current ?? 0))) + row('Voltage across', fmtV(r.voltage ?? 0));
      html += `<p class="note">An inductor is a coil of wire. At steady DC it is just a small resistance — it only fights <b>changes</b> in current.</p>`;
    } else if (p.type === 'mosfet') {
      html += row('Gate voltage', `${fmtV(r.vgs ?? 0)} (threshold ${SPECS.mosfet.vth} V)`) + row('State', r.on ? 'Conducting (ON)' : 'Blocking (off)')
        + row('Drain current', fmtI(Math.abs(r.current ?? 0))) + row('Drain-source voltage', fmtV(r.voltage ?? 0));
      html += `<p class="note">An N-channel MOSFET is a <b>voltage</b>-controlled switch: when the gate is more than about <b>${SPECS.mosfet.vth} V</b> above the source, drain and source connect through a tiny resistance. Unlike a transistor it needs almost no gate current. Legs, flat face towards you, left to right: <b>G, D, S</b>.</p>`;
    } else if (p.type === 'crystal') {
      html += row('Type', 'Quartz crystal · 16 MHz') + row('Voltage across', fmtV(r.voltage ?? 0));
      html += `<p class="note">A quartz crystal is a mechanical resonator that makes clock signals. At steady DC it is an open circuit — it matters for the <b>timing</b> of a circuit, not for its DC levels.</p>`;
    } else if (p.type === 'regulator') {
      html += row('Input', fmtV(r.vin ?? 0)) + row('Output', fmtV(r.voltage ?? 0)) + row('State', r.regulated ? 'Regulated at 5 V' : 'Dropout (input too low)');
      html += `<p class="note">A <b>7805</b> linear regulator holds its output at <b>5 V</b> as long as the input is about 1.2 V higher. Legs, flat face towards you, left to right: <b>IN, GND, OUT</b>. The extra voltage turns into heat.</p>`;
    } else if (p.type === 'lm317') {
      html += `<div class="label">Output voltage</div><div class="chips">${[3.3, 5, 9, 12].map(v =>
        `<button class="chip ${v === (p.props.volts ?? 5) ? 'sel' : ''}" data-vset="${v}">${v} V</button>`).join('')}</div>`;
      html += row('Input', fmtV(r.vin ?? 0)) + row('Output', fmtV(r.voltage ?? 0)) + row('State', r.regulated ? 'Regulated' : 'Dropout (input too low)');
      html += `<p class="note">An <b>LM317</b> is an adjustable regulator: a resistor divider on its ADJ pin sets the output. Here the chips pick the set voltage; the output is measured from the <b>ADJ</b> pin. Legs: <b>IN, ADJ, OUT</b>.</p>`;
    } else if (p.type === 'lm358') {
      html += row('Supply', fmtV(r.voltage ?? 0)) + row('Power', r.powered ? 'On' : 'Off (needs 3 V+)');
      html += row('Amp 1 output', `${fmtV(r.out1 ?? 0)} (in+ − in− ${fmtV(r.diff1 ?? 0)})`) + row('Amp 2 output', `${fmtV(r.out2 ?? 0)} (in+ − in− ${fmtV(r.diff2 ?? 0)})`);
      html += `<p class="note">The <b>LM358</b> holds two operational amplifiers in one 8-pin chip. Each output moves to make its <b>+</b> and <b>−</b> inputs equal. Power: pin 8 = V+ (5 V), pin 4 = V− (ground). Pin order: 1 OUT1, 2 IN1−, 3 IN1+, 4 V−, 5 IN2+, 6 IN2−, 7 OUT2, 8 V+.</p>`;
    } else if (p.type === 'rgbled') {
      const ch = r.channels ?? {};
      html += row('Red', `${fmtI(Math.max(0, ch.r?.current ?? 0))}${ch.r?.on ? '' : ' · off'}`) + row('Green', `${fmtI(Math.max(0, ch.g?.current ?? 0))}${ch.g?.on ? '' : ' · off'}`) + row('Blue', `${fmtI(Math.max(0, ch.b?.current ?? 0))}${ch.b?.on ? '' : ' · off'}`);
      html += `<p class="note">An RGB LED is three LEDs in one dome sharing a <b>common cathode</b> (the <b>k</b> leg, −). Give each anode its own resistor — red drops about 1.8 V, green 2.2 V, blue 3.0 V. Mix the three to make any colour.</p>`;
    } else if (p.type === 'pir') {
      html += `<div class="label">Sensing</div><div class="chips"><button class="chip ${p.props.motion ? 'sel' : ''}" data-boolprop="motion">${p.props.motion ? 'Motion detected' : 'No motion'}</button></div>`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', `${r.voltage > 1.5 ? 'HIGH' : 'LOW'} · ${fmtV(r.voltage ?? 0)}`);
      html += `<p class="note">A <b>PIR</b> motion sensor watches infrared heat moving in front of its white dome. Its output pin goes <b>HIGH (3.3 V)</b> while it sees motion. Click the chip above to trigger it, then watch an LED or the Arduino pin respond.</p>`;
    } else if (p.type === 'ir') {
      html += `<div class="label">Sensing</div><div class="chips"><button class="chip ${p.props.obstacle ? 'sel' : ''}" data-boolprop="obstacle">${p.props.obstacle ? 'Obstacle close' : 'Path clear'}</button></div>`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', `${r.voltage < 1.5 ? 'LOW' : 'HIGH'} · ${fmtV(r.voltage ?? 0)}`);
      html += `<p class="note">The <b>IR obstacle sensor</b> shines infrared light and watches for its reflection. When something comes close, the output goes <b>LOW (0 V)</b>; otherwise it sits HIGH. That is why it is called active-low.</p>`;
    } else if (p.type === 'sound') {
      html += `<div class="label">Loudness: <span data-sliderlabel="level">${p.props.level}%</span></div><input type="range" min="0" max="100" value="${p.props.level}" data-slider="level" data-unit="%" class="range">`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', fmtV(r.voltage ?? 0));
      html += `<p class="note">A microphone on the board turns sound into a voltage. Its analog output follows the <b>loudness</b> — slide it up to simulate a clap or shout.</p>`;
    } else if (p.type === 'soil') {
      html += `<div class="label">Moisture: <span data-sliderlabel="moisture">${p.props.moisture}%</span></div><input type="range" min="0" max="100" value="${p.props.moisture}" data-slider="moisture" data-unit="%" class="range">`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', fmtV(r.voltage ?? 0));
      html += `<p class="note">The two metal prongs sit in the soil and measure how well it conducts. Damp soil lets more current through, so the analog output rises with <b>moisture</b>.</p>`;
    } else if (p.type === 'hall') {
      html += `<div class="label">Magnetic field</div><div class="chips"><button class="chip ${p.props.field ? 'sel' : ''}" data-boolprop="field">${p.props.field ? 'Magnet nearby' : 'No magnet'}</button></div>`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', `${r.voltage < 1.5 ? 'LOW' : 'HIGH'} · ${fmtV(r.voltage ?? 0)}`);
      html += `<p class="note">A <b>Hall effect sensor</b> switches when a magnet comes near. Its output is <b>LOW</b> with a magnet present and <b>HIGH</b> otherwise — just like the common A3144 module.</p>`;
    } else if (p.type === 'captouch') {
      html += `<div class="label">Touch pad</div><div class="chips"><button class="chip ${p.props.touched ? 'sel' : ''}" data-boolprop="touched">${p.props.touched ? 'Being touched' : 'Not touched'}</button></div>`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Output', `${r.voltage > 1.5 ? 'HIGH' : 'LOW'} · ${fmtV(r.voltage ?? 0)}`);
      html += `<p class="note">A <b>capacitive touch sensor</b> senses your finger on its pad (your body adds capacitance). Its output goes <b>HIGH (3.3 V)</b> while touched, so it can replace a pushbutton with no moving parts.</p>`;
    } else if (p.type === 'mq2') {
      html += `<div class="label">Gas level: <span data-sliderlabel="gas">${p.props.gas}%</span></div><input type="range" min="0" max="100" value="${p.props.gas}" data-slider="gas" data-unit="%" class="range">`;
      html += row('Supply', r.powered ? 'On' : 'Off (needs 3 V+)') + row('Analog out', fmtV(r.voltage ?? 0)) + row('Digital out', r.digital < 1.5 ? 'LOW · gas alarm' : 'HIGH · clear');
      html += `<p class="note">The <b>MQ-2</b> heats a tin-oxide layer that conducts better when smoke or gas is around. <b>AO</b> gives a voltage that rises with concentration; <b>DO</b> flips LOW once the gas crosses about 50 % (its threshold pot).</p>`;
    } else if (p.type === 'relay') {
      html += row('Input signal', r.on ? 'Energised' : 'Off') + row('Contact', r.on ? 'COM joined to NO' : 'COM joined to NC') + row('Contact current', fmtI(Math.abs(r.current ?? 0))) + row('Coil current', fmtI(Math.abs(r.coil ?? 0)));
      html += `<p class="note">A <b>relay module</b> lets a small signal switch a separate circuit. Drive <b>IN</b> above 2 V while powered from 5 V and the coil energises: the common contact (<b>COM</b>) snaps from <b>NC</b> (normally closed) to <b>NO</b> (normally open). The two sides are electrically isolated, so the relay can switch a different voltage.</p>`;
    } else if (isBoard(p.type)) {
      const modes = p.props.modes ?? {};
      const pwmMap = p.props.pwm ?? {};
      const pinChip = pin => {
        const m = modes[pin] ?? 'X';
        const duty = Number.isFinite(pwmMap[pin]) ? ` ${Math.round(pwmMap[pin] / 255 * 100)}%` : '';
        const hint = m === 'P' ? 'input with pull-up' : m === 'H' && duty ? `PWM output${duty}` : m === 'H' ? 'drives 5 V out' : m === 'L' ? 'pulls to ground' : 'input, floating';
        return `<button class="chip ${m === 'H' || m === 'P' ? 'sel' : ''}" data-apin="${pin}" title="${pin.toUpperCase()}: ${hint}">${pin.toUpperCase()}${m === 'X' ? '' : ` ${m}${duty}`}</button>`;
      };
      html += `<div class="label">Digital pins</div><div class="chips">${ARDUINO_LOGIC_PINS.slice(0, 14).map(pinChip).join('')}</div>`;
      html += `<div class="label">Analog pins</div><div class="chips">${ARDUINO_LOGIC_PINS.slice(14).map(pinChip).join('')}</div>`;
      html += row('5 V output', fmtV(r.voltage ?? 5)) + row('Board current', fmtI(r.current ?? 0));
      html += `<div class="btns"><button data-act="code" class="primary code-open-btn"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px"><path d="M5.5 4L2 8l3.5 4M10.5 4L14 8l-3.5 4M9 3l-2 10"/></svg> ${p.props.sketch ? 'Edit Arduino code' : 'Write Arduino code'}</button></div>`;
      html += `<p class="note">The board is USB-powered here: wire its <b>5 V</b>, <b>3.3 V</b> and <b>GND</b> pins to a load, then write a sketch. A pin set to <b>H</b> pushes 5 V out (through about 40 Ω), <b>L</b> pulls to ground, and <b>X</b> floats. Click a pin here to cycle it, or open the code editor to run a real setup() and loop().</p>`;
    } else if (isChip(p)) {
      const def = CHIPS[p.props.chip];
      if (p.type === 'ic14') {
        html += `<div class="label">Chip</div><div class="chips">${GATE_CHIPS.map(c =>
          `<button class="chip ${c === p.props.chip ? 'sel' : ''}" data-chip="${c}">${c} ${CHIPS[c].name}</button>`).join('')}</div>`;
      }
      html += row('Type', CHIP_TITLES[p.props.chip]) + row('Power (VCC–GND)', r.powered ? fmtV(r.voltage ?? 0) : `<span style="color:var(--danger)">${fmtV(r.voltage ?? 0)} · off</span>`);
      html += `<div class="label">Pins (H = high/1, L = low/0)</div><div class="pins">`;
      const half = def.pins / 2;
      const cell = n => {
        const lv = r.levels?.has(n) ? r.levels.get(n) : r.out?.has(n) ? r.out.get(n) : null;
        const state = !r.powered || lv == null ? '' : `<i class="${lv ? 'hi' : 'lo'}">${lv ? 'H' : 'L'}</i>`;
        return `<div title="${def.pinNames[n]}"><b>${n}</b> ${def.pinNames[n].replace(/ \(.*\)/, '')} ${state}</div>`;
      };
      for (let k = 1; k <= half; k++) html += cell(def.pins + 1 - k) + cell(k);
      html += `</div><p class="note">Pin 1 is next to the dot and the notch. ${def.openCollector ? 'Outputs are <b>active low</b>: an output pulls LOW to light its segment.' : 'Each gate has 2 inputs and 1 output (the NOT chip has 1 input).'} Unconnected inputs float HIGH.</p>`;
    } else if (p.type === 'sevenseg') {
      html += `<div class="label">Type</div><div class="chips">${['anode', 'cathode'].map(c =>
        `<button class="chip ${c === p.props.common ? 'sel' : ''}" data-common="${c}">Common ${c}</button>`).join('')}</div>`;
      html += `<div class="label">Color</div><div class="swatches">${Object.entries(LED_COLORS).map(([k, c]) =>
        `<div class="swatch ${k === p.props.color ? 'sel' : ''}" data-segcolor="${k}" title="${c.label}" style="background:${c.hex}"></div>`).join('')}</div>`;
      html += row('Showing', r.lit ? (r.char || '.') : '—') + row('Total current', fmtI(r.current ?? 0));
      html += row('Segments lit', SEGS.filter(s => r.segs?.[s] > 0).join(' ') || 'none');
      html += `<p class="note">Seven LEDs (a–g) in the shape of an 8. On a <b>common ${p.props.common}</b> display the common pin goes to ${p.props.common === 'anode' ? '+5 V and a segment lights when its pin is pulled LOW' : 'GND and a segment lights when its pin is driven HIGH'}. Every segment needs its own resistor.</p>`;
      if (p.burnt) html += `<div class="btns"><button data-act="repair" class="primary">Replace display</button></div>`;
    } else if (isExtraType(p.type) || isBreadboardType(p.type)) {
      html += isExtraType(p.type) ? extraInspector(p, r, row) : boardNote(p);
    }
    if (comments) { const n = comments.count(p.id); html += `<div class="btns"><button type="button" data-act="comment">${n ? `Comments (${n})` : 'Comment'}</button></div>`; }
    html += `<div class="btns"><button data-act="rotate"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg> Rotate</button><button data-act="flip"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M7 4v16M17 4v16"/><path d="M3 8l4-4 4 4M21 16l-4 4-4-4"/></svg> Flip</button><button data-act="delete" class="danger">Delete</button></div>`;
  } else {
    const w = wires.get(selected.id);
    if (!w) { select(null); return; }
    html += `<h3>Jumper Wire</h3>` + row('From', epLabel(w.a)) + row('To', epLabel(w.b)) + row('Current', fmtI(Math.abs(netResult?.current.get('w' + w.id) ?? 0))) + row('Joints', w.joints.length);
    html += `<div class="label">Wire color</div>${wireSwatches(w.color)}`;
    html += `<div class="btns"><button type="button" data-act="addjoint">+ Add joint</button><button type="button" data-act="clearjoints" ${w.joints.length ? '' : 'disabled'}>Clear joints</button><button type="button" data-act="delete" class="danger">Delete</button></div>`;
    html += `<p class="note">Pull a <b>teal point</b> up to lift the wire, or sideways to bend it around parts. Drag an <b>orange joint</b> to move it, or its <b>arrow</b> to raise and lower it. Right-click a joint to remove it. The wire stays connected wherever you route it.</p>`;
  }
  inspectorEl.innerHTML = html;
}

inspectorEl.addEventListener('click', e => {
  if (e.target.closest('[data-act="comment"]') && selected?.kind === 'part') { comments?.open(selected.id); return; }      // also for people who may only look
  if (readOnly) return;
  const t = e.target.closest('[data-act],[data-color],[data-newcolor],[data-led],[data-ohms],[data-volts],[data-chip],[data-common],[data-segcolor],[data-amps],[data-uf],[data-potohms],[data-apin],[data-dip],[data-zvolts],[data-famps],[data-cuf],[data-mh],[data-vset],[data-boolprop],[data-key],[data-rot],[data-enc],[data-s4common],[data-s4color],[data-mxcolor],[data-neocolor],[data-apin-dummy]');
  if (!t) return;
  if (!selected) {
    if (t.dataset.newcolor) {
      wireToolColor = t.dataset.newcolor;
      previewMat.color.set(wireToolColor);
      previewMat.emissive.set(wireToolColor);
      renderInspector();
    }
    if (t.dataset.act === 'cleargroup') select(null);
    if (t.dataset.act === 'deletegroup' && group.length) removeGroup();
    if (t.dataset.act === 'cancelwire') { cancelModes(); renderInspector(); }
    return;
  }
  if (selected.kind === 'wire') {
    const w = wires.get(selected.id);
    if (!w) return;
    if (t.dataset.color) { pushUndo(); w.color = t.dataset.color; w.mesh.material.color.set(w.color); w.mesh.material.emissive.set(w.color); renderInspector(); save(); }
    if (t.dataset.act === 'addjoint') {
      if (w.joints.length >= 48) { toast('That wire has as many joints as it can take.'); return; }
      pushUndo();
      const pts = wireRoutePoints(w);
      let best = 0, bestD = -1;
      for (let k = 0; k < pts.length - 1; k++) { const d = pts[k].distanceTo(pts[k + 1]); if (d > bestD) { bestD = d; best = k; } }
      const pos = w.curve.getPointAt((best + 0.5) / (pts.length - 1));
      const j = cleanJoint({ x: pos.x, y: Math.max(0.35, pos.y), z: pos.z });
      if (j) w.joints.splice(best, 0, j);
      buildWire(w); refreshWireHandles(); renderInspector(); save();
    }
    if (t.dataset.act === 'clearjoints') { if (w.joints.length) { pushUndo(); w.joints = []; buildWire(w); refreshWireHandles(); renderInspector(); save(); } }
    if (t.dataset.act === 'delete') { pushUndo(); removeWire(w); runSim(); }
    return;
  }
  const p = parts.get(selected.id);
  if (t.dataset.led) { pushUndo(); p.props.color = t.dataset.led; applyLedLook(p); runSim(); }
  if (t.dataset.ohms) { pushUndo(); p.props.ohms = +t.dataset.ohms; applyBands(p); runSim(); }
  if (t.dataset.act === 'toggle') toggleSwitch(p);
  if (t.dataset.dip !== undefined) toggleDip(p, +t.dataset.dip);
  if (t.dataset.act === 'rotate') { pushUndo(); rotatePart(p); runSim(); }
  if (t.dataset.act === 'flip') { pushUndo(); flipPart(p); runSim(); }
  if (t.dataset.act === 'delete') { pushUndo(); removePart(p); runSim(); }
  if (t.dataset.act === 'code') { codePanel?.open(p.id); return; }
  if (t.dataset.volts) { pushUndo(); p.props.volts = +t.dataset.volts; runSim(); }
  if (t.dataset.amps) { pushUndo(); p.props.amps = +t.dataset.amps; runSim(); }
  if (t.dataset.uf) { pushUndo(); p.props.uf = +t.dataset.uf; runSim(); }
  if (t.dataset.potohms) { pushUndo(); p.props.ohms = +t.dataset.potohms; runSim(); }
  if (t.dataset.chip) { pushUndo(); p.props.chip = t.dataset.chip; drawChipLabel(p); runSim(); }
  if (t.dataset.apin) { pushUndo(); cycleArduinoPin(p, t.dataset.apin); }
  if (t.dataset.zvolts) { pushUndo(); p.props.volts = +t.dataset.zvolts; renderInspector(); runSim(); }
  if (t.dataset.famps) { pushUndo(); p.props.amps = +t.dataset.famps; renderInspector(); runSim(); }
  if (t.dataset.cuf) { pushUndo(); p.props.uf = +t.dataset.cuf; renderInspector(); runSim(); }
  if (t.dataset.mh) { pushUndo(); p.props.mh = +t.dataset.mh; renderInspector(); runSim(); }
  if (t.dataset.vset) { pushUndo(); p.props.volts = +t.dataset.vset; renderInspector(); runSim(); }
  if (t.dataset.boolprop) { pushUndo(); p.props[t.dataset.boolprop] = !p.props[t.dataset.boolprop]; renderInspector(); runSim(); }
  if (t.dataset.key !== undefined) { pushUndo(); const k = +t.dataset.key; if (p.type === 'keypad44' && k >= 0 && k < 16) p.props.keys[k] = !p.props.keys[k]; renderInspector(); runSim(); }
  if (t.dataset.rot) { pushUndo(); p.props.position = +t.dataset.rot; renderInspector(); runSim(); }
  if (t.dataset.enc !== undefined) { pushUndo(); p.props.turn = +t.dataset.enc; renderInspector(); runSim(); }
  if (t.dataset.s4common) { pushUndo(); p.props.common = t.dataset.s4common; renderInspector(); runSim(); }
  if (t.dataset.s4color) { pushUndo(); p.props.color = t.dataset.s4color; renderInspector(); runSim(); }
  if (t.dataset.mxcolor) { pushUndo(); p.props.color = t.dataset.mxcolor; renderInspector(); runSim(); }
  if (t.dataset.neocolor) { pushUndo(); p.props.color = t.dataset.neocolor; renderInspector(); runSim(); }
  if (t.dataset.common) { pushUndo(); p.props.common = t.dataset.common; runSim(); }
  if (t.dataset.segcolor) { pushUndo(); p.props.color = t.dataset.segcolor; applySegLook(p); runSim(); }
  if (t.dataset.act === 'repair') { pushUndo(); p.burnt = false; p.blown = false; if (p.type === 'led') applyLedLook(p); else if (p.type === 'sevenseg') applySegLook(p); blip(520); runSim(); }
});
inspectorEl.addEventListener('input', e => {
  if (readOnly) return;
  if (e.target.matches('[data-textprop]') && selected?.kind === 'part') {
    const p = parts.get(selected.id);
    p.props[e.target.dataset.textprop] = e.target.value.slice(0, 80);
    runSim();
    return;
  }
  if (e.target.matches('[data-slider]') && selected?.kind === 'part') {
    const p = parts.get(selected.id);
    p.props[e.target.dataset.slider] = +e.target.value;
    holdInspector = true;
    runSim();
    holdInspector = false;
    const lbl = inspectorEl.querySelector(`[data-sliderlabel="${e.target.dataset.slider}"]`);
    if (lbl) lbl.textContent = `${e.target.value}${e.target.dataset.unit ?? ''}`;
    return;
  }
  if (!e.target.matches('[data-turn]') || selected?.kind !== 'part') return;
  const p = parts.get(selected.id);
  p.props.turn = +e.target.value / 100;
  holdInspector = true;
  runSim();
  holdInspector = false;
  const lbl = inspectorEl.querySelector('[data-turnlabel]');
  if (lbl) lbl.textContent = `${e.target.value}%`;
});
inspectorEl.addEventListener('change', e => {
  if (readOnly) return;
  if (e.target.matches('[data-textprop]')) { pushUndo(); runSim(); return; }
  if (e.target.matches('[data-turn],[data-slider]')) { renderInspector(); return; }
  if (!e.target.matches('[data-ohmsnum],[data-ohmsunit]') || selected?.kind !== 'part') return;
  const p = parts.get(selected.id);
  const typed = parseFloat(inspectorEl.querySelector('[data-ohmsnum]').value) * +inspectorEl.querySelector('[data-ohmsunit]').value;
  const ohms = Math.min(OHMS_MAX, Math.max(OHMS_MIN, typed));
  if (!isFinite(ohms) || ohms === p.props.ohms) { renderInspector(); return; }
  pushUndo();
  p.props.ohms = ohms;
  if (p.type === 'resistor') applyBands(p);
  runSim();
});
inspectorEl.addEventListener('pointerdown', e => { if (!readOnly && e.target.matches('[data-turn],[data-slider]')) pushUndo(); });

function dipLeverZ(p, k) { return p.leverBaseZ[k] + (p.props.on[k] ? -0.6 : 0); }   // ON = towards the back row
function dipName(p, k) { const n = p.props.names?.[k]; return n ? ` (${esc(String(n)).slice(0, 40)})` : ''; }
function toggleDip(p, k) {
  if (k < 0 || k >= p.props.on.length) return;
  pushUndo();
  p.props.on = p.props.on.map((v, i) => (i === k ? !v : v));
  blip(p.props.on[k] ? 320 : 260, 0.05, 'square', 0.04);
  runSim();
}
function toggleSwitch(p) {
  pushUndo();
  p.props.slide = p.props.slide === 'left' ? 'right' : 'left';
  blip(p.props.slide === 'left' ? 320 : 260, 0.05, 'square', 0.04);
  runSim();
}
function cycleRotary(p) {
  pushUndo();
  p.props.position = ((Math.round(p.props.position ?? 1)) % 4) + 1;
  blip(300 + p.props.position * 40, 0.05, 'square', 0.04);
  runSim();
}
const arduinoPinMode = (p, pin) => p.props.modes?.[pin] ?? 'X';
/** X (input) -> H (drives 5 V) -> L (pulls to ground) -> X */
function cycleArduinoPin(p, pin) {
  if (!ARDUINO_LOGIC_PINS.includes(pin)) return;
  const cur = arduinoPinMode(p, pin);
  const next = cur === 'X' ? 'H' : cur === 'H' ? 'L' : 'X';
  p.props.modes = { ...(p.props.modes ?? {}), [pin]: next };
  if (p.props.pwm && pin in p.props.pwm) { p.props.pwm = { ...p.props.pwm }; delete p.props.pwm[pin]; }
  blip(next === 'H' ? 760 : next === 'L' ? 420 : 300, 0.05, 'sine', 0.04);
  if (selected?.kind === 'part' && selected.id === p.id) renderInspector();
  save();
  runSim();
}

// =================================================================== palette
const listEl = palListEl;
// the "Important" view: the parts beginners reach for most; "All" shows the full catalogue
const IMPORTANT_TYPES = new Set([
  'arduino', 'breadboard', 'wire',
  'resistor', 'pot', 'capacitor', 'inductor',
  'led', 'rgbled', 'diode', 'zener', 'schottky',
  'ldr', 'thermistor', 'pir', 'hcsr04', 'sound', 'soil',
  'npn', 'pnp', 'mosfet',
  'timer555', 'ic14', 'ic16', 'lm358',
  'sevenseg', 'lcd1602', 'oled096',
  'switch', 'toggle', 'pushbutton', 'dipswitch', 'keypad44',
  'motor', 'servo', 'buzzer', 'relay', 'neopixel',
  'battery', 'supply', 'regulator', 'lm317',
]);
const SEARCH_HINTS = {
  resistor: 'ohm ohms resistance', pot: 'potentiometer variable resistor trimmer', capacitor: 'electrolytic cap',
  ceramic: 'capacitor disc', inductor: 'coil henry choke', transformer: 'coil ac', led: 'light lamp diode',
  rgbled: 'rgb colour color light', irled: 'infrared ir light', photodiode: 'light sensor diode',
  diode: 'rectifier 1n4001', zener: 'voltage reference clamp', schottky: 'fast diode', fuse: 'protection',
  ldr: 'photoresistor light sensor', thermistor: 'temperature heat sensor', pir: 'motion sensor hc-sr501',
  hcsr501: 'motion sensor pir', ir: 'obstacle infrared sensor', sound: 'microphone mic sensor', soil: 'moisture water sensor',
  hall: 'magnetic magnet sensor', mq2: 'gas smoke sensor', hcsr04: 'ultrasonic distance sensor',
  dht11: 'temperature humidity sensor', bmp280: 'pressure barometer sensor', ds18b20: 'temperature thermometer sensor',
  rotaryencoder: 'encoder knob', joystick: 'thumbstick analog', rfid: 'card reader rc522',
  npn: 'transistor 2n2222 switch', pnp: 'transistor 2n3906 switch', mosfet: 'transistor fet switch',
  ic14: 'logic chip gate 7400 7402 7404 7408 7432 7486 and or not xor nand nor',
  ic16: '74ls47 decoder bcd display chip', timer555: '555 timer chip oscillator',
  dff7474: 'flip flop chip memory 7474', adder7483: 'adder chip 7483 74ls283', l293d: 'motor driver chip h-bridge',
  l298n: 'motor driver h-bridge module', lm358: 'op-amp opamp amplifier chip', regulator: '7805 voltage regulator 5v',
  lm317: 'voltage regulator adjustable', sevenseg: '7 segment display digit led', seg4: '4 digit seven segment display',
  matrix8x8: 'led matrix display 8x8', lcd1602: 'lcd screen display 16x2 character', lcd2004: 'lcd screen display 20x4 character',
  oled096: 'oled screen display i2c', oled130: 'oled screen display i2c', tft24: 'tft screen display colour color',
  tft35: 'tft touch screen display colour', nokia5110: 'lcd screen display nokia', epaper: 'e-paper display screen',
  servo: 'motor sg90', motor: 'dc motor spin', stepper: 'motor step', bldc: 'brushless motor',
  vibmotor: 'vibration motor buzz', solenoid: 'coil electromagnet', buzzer: 'piezo beep sound speaker',
  abuzzer: 'active beep sound speaker', relay: 'switch coil', neopixel: 'led strip rgb addressable',
  switch: 'slide', toggle: 'lever switch', pushbutton: 'button tactile press', dipswitch: 'dip switch box',
  keypad44: 'keypad 4x4 matrix keys', rotary: 'rotary switch selector', captouch: 'touch sensor',
  arduino: 'uno board microcontroller', m2560: 'mega board microcontroller', nano: 'board microcontroller',
  leonardo: 'board microcontroller', esp32: 'wifi bluetooth board microcontroller', esp8266: 'nodemcu wifi board',
  pico: 'raspberry pi pico board rp2040', atmega328p: 'chip microcontroller', breadboard: 'prototyping board',
  miniboard: 'mini breadboard', halfboard: 'half breadboard', solderboard: 'solderable breadboard', perfboard: 'prototyping',
  protoboard: 'pcb prototype', bbps: 'power supply module', wire: 'jumper wire wire lead flexible colored colour bend bendable route joints', jumpers: 'jumper wire wires', battery: '9v power',
  aabattery: 'aa battery holder 3v power', usbpower: 'usb power supply 5v adapter', supply: 'power supply bench',
  barreljack: 'dc jack power socket', isource: 'current source',
};
const PAL_CARDS = [];
const PAL_SECTIONS = [];
for (const [groupName, groupTypes] of PART_GROUPS) {
  const section = document.createElement('div');
  section.className = 'part-section';
  const head = document.createElement('div');
  head.className = 'part-group';
  head.textContent = groupName;
  section.appendChild(head);
  listEl.appendChild(section);
  const secEntry = { el: section, cards: [], visible: false };
  for (const type of groupTypes) {
    const card = document.createElement('div');
    card.className = 'part-card';
    card.dataset.type = type;
    card.innerHTML = `<img src="assets/thumbs/${type}.png" alt="" loading="lazy"><div><div class="name">${INFO[type].name}</div><div class="spec">${INFO[type].spec}</div></div>`;
    const activate = () => {
      document.activeElement?.blur?.();       // or the search box keeps the keyboard and Esc never reaches the table
      if (type === 'wire') { if (wireTool) cancelModes(); else startWireTool(); return; }      // press it again to put the wire down
      if (view === '2d') { const c = schematic.center(); app.placeNew2d(type, c.x, c.y); return; }
      startPlacing(type);
    };
    card.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;       // a finger may only be scrolling the list: wait for the tap
      e.preventDefault();
      activate();
    });
    card.addEventListener('click', e => {
      if (e.pointerType !== 'touch') return;
      if (window.innerWidth <= 760) foldParts(true);      // the list covers the bench on a phone
      activate();
    });
    // reachable from the keyboard too: Tab to a part, Enter or Space picks it up
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      activate();
    });
    section.appendChild(card);
    const entry = { el: card, section: secEntry, type, hay: `${INFO[type].name} ${INFO[type].spec} ${type} ${groupName} ${SEARCH_HINTS[type] ?? ''}`.toLowerCase() };
    secEntry.cards.push(entry);
    PAL_CARDS.push(entry);
  }
  PAL_SECTIONS.push(secEntry);
}

let palScope = 'important';        // 'important' | 'all'
let palQuery = '';
const palSearchEl = document.getElementById('pal-search');
const palClearEl = document.getElementById('pal-clear');
const palEmptyEl = document.getElementById('pal-empty');
const palImportantBtn = document.getElementById('pal-important');
const palAllBtn = document.getElementById('pal-all');
function applyPalFilter(resetScroll = false) {
  const tokens = palQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const inScope = t => palScope === 'all' || IMPORTANT_TYPES.has(t);
  const hiddenOutside = new Set();
  let shown = 0;
  for (const s of PAL_SECTIONS) s.visible = false;
  for (const c of PAL_CARDS) {
    const textMatch = tokens.every(tok => c.hay.includes(tok));
    const visible = textMatch && inScope(c.type);
    c.el.style.display = visible ? '' : 'none';
    c.el.tabIndex = visible ? 0 : -1;
    if (visible) { shown++; c.section.visible = true; }
    if (textMatch && !inScope(c.type)) hiddenOutside.add(c.type);
  }
  for (const s of PAL_SECTIONS) s.el.style.display = s.visible ? '' : 'none';
  if (!shown) {
    palEmptyEl.style.display = '';
    if (tokens.length && palScope === 'important' && hiddenOutside.size) {
      const n = hiddenOutside.size;
      palEmptyEl.innerHTML = `No important parts match “${esc(palQuery.trim())}”. <button type="button" id="pal-search-all">Show ${n} match${n === 1 ? '' : 'es'} in All components</button>`;
      document.getElementById('pal-search-all').onclick = () => setPalScope('all');
    } else {
      palEmptyEl.textContent = tokens.length ? `No components match “${palQuery.trim()}”.` : 'No components here.';
    }
  } else {
    palEmptyEl.style.display = 'none';
    palEmptyEl.textContent = '';
  }
  palImportantBtn.classList.toggle('active', palScope === 'important');
  palAllBtn.classList.toggle('active', palScope === 'all');
  palImportantBtn.setAttribute('aria-selected', palScope === 'important' ? 'true' : 'false');
  palAllBtn.setAttribute('aria-selected', palScope === 'all' ? 'true' : 'false');
  if (resetScroll) palListEl.scrollTop = 0;
  syncPalBar();
}
function setPalScope(scope) {
  palScope = scope === 'all' ? 'all' : 'important';
  applyPalFilter(true);
}
palImportantBtn.addEventListener('click', () => setPalScope('important'));
palAllBtn.addEventListener('click', () => setPalScope('all'));
palSearchEl.addEventListener('input', () => {
  palQuery = palSearchEl.value;
  palClearEl.hidden = !palQuery;
  applyPalFilter(true);
});
palSearchEl.addEventListener('keydown', e => {
  if (e.key === 'Escape' && palQuery) {
    e.preventDefault();
    palSearchEl.value = '';
    palQuery = '';
    palClearEl.hidden = true;
    applyPalFilter(true);
  } else if (e.key === 'Enter') {
    const visible = PAL_CARDS.filter(c => c.el.style.display !== 'none');
    if (visible.length === 1) {
      e.preventDefault();
      if (visible[0].type === 'wire') { startWireTool(); return; }
      if (view === '2d') { const c = schematic.center(); app.placeNew2d(visible[0].type, c.x, c.y); return; }
      startPlacing(visible[0].type);
    }
  }
});
palClearEl.addEventListener('click', () => {
  palSearchEl.value = '';
  palQuery = '';
  palClearEl.hidden = true;
  applyPalFilter(true);
  palSearchEl.focus();
});
applyPalFilter(false);
function startPlacing(type) {
  if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return; }
  cancelModes();
  pushUndo();
  const g = cursorPoint() ?? controls.target.clone();
  placing = createPart(type);
  placePart(placing, g.x, g.z, false);
  placing.model.traverse(o => { if (o.isMesh) { o.material.transparent = true; o.material.opacity *= 0.55; o.userData.ghost = true; } });
  document.body.classList.add('placing');
  document.querySelector(`.part-card[data-type="${type}"]`).classList.add('active');
  refreshPickLists();
}
function startWireTool() {
  if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return; }
  if (view === '2d') { toast('Switch to the 3D or 2D breadboard view to draw a jumper wire.'); return; }
  cancelModes();
  wireTool = true;
  wiringJoints = [];
  previewMat.color.set(wireToolColor);
  previewMat.emissive.set(wireToolColor);
  select(null);
  document.body.classList.add('wiring');
  document.querySelector('.part-card[data-type="wire"]')?.classList.add('active');
  renderInspector();
}
function finishPlacing() {
  const p = placing = guideLand(placing, true);
  placing = null;
  const pos = worldPos(p);
  placePart(p, pos.x, pos.z, true);
  p.model.traverse(o => { if (o.isMesh && o.userData.ghost) { o.material.opacity /= 0.55; o.material.transparent = p.lensMats.includes(o.material); delete o.userData.ghost; } });
  if (p.type === 'led') applyLedLook(p);
  document.body.classList.remove('placing');
  document.querySelectorAll('.part-card.active').forEach(c => c.classList.remove('active'));
  refreshPickLists();
  select(guide ? null : { kind: 'part', id: p.id });
  blip(500, 0.06, 'triangle', 0.05);
  if (LEGGED.has(p.type) && !p.mount && boards().length) toast('Tip: drop parts onto the breadboard so their legs go into the holes.');
  runSim();
}
function cancelModes() {
  if (placing) {
    const p = placing;
    placing = null;
    removePart(p);
    undoStack.pop();
    document.body.classList.remove('placing');
    document.querySelectorAll('.part-card.active').forEach(c => c.classList.remove('active'));
  }
  wiringFrom = null;
  wiringJoints = [];
  preview.visible = false;
  document.body.classList.remove('wiring');
  if (wireTool) {
    wireTool = false;
    document.querySelector('.part-card[data-type="wire"]')?.classList.remove('active');
    previewMat.color.set(0x1e88e5);
    previewMat.emissive.set(0x1e88e5);
    renderInspector();
  }
}

// =================================================================== pointer interaction
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function aim(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
/** where the cursor touches the workspace: a breadboard top if over one, otherwise the table */
function cursorPoint(exclude) {
  const bh = ray.intersectObjects(boardMeshes.filter(m => m.userData.partId !== exclude), false)[0];
  if (bh) return bh.point.clone();
  return ray.ray.intersectPlane(new THREE.Plane(UP, 0), new THREE.Vector3());
}
function pick() {
  const cand = [];
  const ph = ray.intersectObjects(pinHits, false)[0];
  if (ph) cand.push({ kind: 'pin', d: ph.distance - 1.5, ref: ph.object.userData.pinRef, point: ph.point });
  const mh = ray.intersectObjects(partMeshes, false)[0];
  if (mh) cand.push({ kind: 'part', d: mh.distance, id: mh.object.userData.partId, obj: mh.object, point: mh.point });
  const wh = ray.intersectObjects(wireMeshes, false)[0];
  if (wh) cand.push({ kind: 'wire', d: wh.distance - 0.3, id: wh.object.userData.wireId, point: wh.point });
  const bh = ray.intersectObjects(boardMeshes, false)[0];
  if (bh) {
    const board = parts.get(bh.object.userData.partId);
    const h = holeNear(board, bh.point);
    cand.push(h ? { kind: 'hole', d: bh.distance, board: board.id, hole: h.key, point: bh.point }
      : { kind: 'part', d: bh.distance, id: board.id, obj: bh.object, point: bh.point });
  }
  cand.sort((a, b) => a.d - b.d);
  return cand[0] ?? null;
}
/** turn a click target into a wire endpoint (legs already in the breadboard become their hole) */
function endpointOf(hit) {
  if (!hit) return null;
  if (hit.kind === 'hole') return { kind: 'hole', board: hit.board, hole: hit.hole };
  if (hit.kind === 'pin') {
    const p = parts.get(hit.ref.part);
    if (p.mount) {
      const h = holeAtWorld(parts.get(p.mount), pinWorld(p, hit.ref.pin));
      if (h) return { kind: 'hole', board: p.mount, hole: h.key };
    }
    return { kind: 'pin', part: hit.ref.part, pin: hit.ref.pin };
  }
  return null;
}

function completeWire(a, b) {
  const joints = wiringJoints.slice();
  const usedTool = wireTool;
  wiringFrom = null;
  wiringJoints = [];
  preview.visible = false;
  document.body.classList.remove('wiring');            // also for a wire begun straight from a hole, without the tool
  if (wireTool) {
    wireTool = false;
    document.querySelector('.part-card[data-type="wire"]')?.classList.remove('active');
    previewMat.color.set(0x1e88e5);
    previewMat.emissive.set(0x1e88e5);
  }
  const w = addWire(a, b, { color: usedTool ? wireToolColor : undefined, joints });
  if (w) { blip(760, 0.06, 'sine', 0.05); }
  renderInspector();
}

function setJointTip(text, e) {
  tipEl.textContent = text;
  tipEl.style.left = `${e.clientX + 14}px`;
  tipEl.style.top = `${e.clientY + 14}px`;
  tipEl.classList.remove('hidden');
}
function removeJointAt(w, index) {
  if (!w || index < 0 || index >= w.joints.length) return;
  pushUndo();
  w.joints.splice(index, 1);
  buildWire(w);
  refreshWireHandles();
  renderInspector();
  save();
  blip(380, 0.05, 'sine', 0.035);
}
/** how much of a vertical line you can see from here: 1 from the side, 0 from straight above */
function viewTilt() { return Math.hypot(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]); }
function startJointPointer(hh, e) {
  const w = wires.get(hh.wireId);
  if (!w || !canEdit() || jointDrag) return;
  let index = hh.index;
  let inserted = false;
  if (hh.handle === 'mid') {
    if (w.joints.length >= 48) { toast('That wire has as many joints as it can take.'); return; }
    const mid = wireRouteMidpoints(w).find(m => m.index === hh.index);
    if (!mid) return;
    pushUndo();
    const j = cleanJoint({ x: mid.pos.x, y: Math.max(0.35, mid.pos.y), z: mid.pos.z });
    if (!j) { undoStack.pop(); return; }
    w.joints.splice(index, 0, j);
    inserted = true;
    buildWire(w);
    refreshWireHandles();
    renderInspector();
  }
  const j = w.joints[index];
  if (!j) return;
  const plane = new THREE.Plane(UP, -j.y);
  const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
  jointDrag = {
    wire: w, index, inserted, moved: false,
    startX: e.clientX, startY: e.clientY, vertical: !!e.shiftKey || hh.handle === 'lift', lift: hh.handle === 'lift',
    baseY: j.y, yStart: e.clientY, offset: hit ? new THREE.Vector3(j.x - hit.x, 0, j.z - hit.z) : new THREE.Vector3(),
  };
  controls.enabled = false;
  document.body.classList.add('joint-dragging');
  setJointTip(wireJointTip('joint', w, index), e);
  blip(680, 0.04, 'sine', 0.035);
}
function moveJointPointer(e) {
  const jd = jointDrag;
  const w = jd?.wire, j = w?.joints?.[jd.index];
  if (!j) return;
  if (!jd.moved && Math.hypot(e.clientX - jd.startX, e.clientY - jd.startY) < 3) return;
  if (!jd.moved) {
    jd.moved = true;
    if (!jd.inserted) pushUndo();
    // a new bend goes the way it is first pulled: up or down lifts it, sideways slides it over the board
    else if (view !== 'flat' && viewTilt() > 0.4 && Math.abs(e.clientY - jd.startY) > Math.abs(e.clientX - jd.startX)) jd.lift = jd.vertical = true;
  }
  const vertical = e.shiftKey || jd.lift;
  if (vertical !== jd.vertical) {
    jd.vertical = vertical;
    if (jd.vertical) { jd.baseY = j.y; jd.yStart = e.clientY; }
    else {
      const h = ray.ray.intersectPlane(new THREE.Plane(UP, -j.y), new THREE.Vector3());
      jd.offset.set(j.x - (h?.x ?? j.x), 0, j.z - (h?.z ?? j.z));
    }
  }
  if (jd.vertical) {
    const dist = camera.position.distanceTo(new THREE.Vector3(j.x, j.y, j.z));
    const upp = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, renderer.domElement.clientHeight) / Math.max(0.35, viewTilt());
    const c = cleanJoint({ x: j.x, y: jd.baseY - (e.clientY - jd.yStart) * upp, z: j.z });
    if (c) j.y = c.y;
  } else {
    const hit = ray.ray.intersectPlane(new THREE.Plane(UP, -j.y), new THREE.Vector3());
    if (hit) {
      const c = cleanJoint({ x: Math.round((hit.x + jd.offset.x) * 4) / 4, y: j.y, z: Math.round((hit.z + jd.offset.z) * 4) / 4 });
      if (c) { j.x = c.x; j.z = c.z; }
    }
  }
  buildWire(w);
  refreshWireHandles();
  setJointTip(`${wireJointTip('joint', w, jd.index)}${jd.vertical ? ' · lifting' : ''}`, e);
}
function finishJointPointer() {
  const jd = jointDrag;
  jointDrag = null;
  document.body.classList.remove('joint-dragging');
  controls.enabled = true;
  tipEl.classList.add('hidden');
  if (!jd) return;
  renderInspector();
  if (jd.moved || jd.inserted) save();
}

const el = renderer.domElement;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });      // no browser auto-scroll while the wheel is held
let rightPress = null;            // a right click puts down what you are holding or removes a wire's joint, a right drag only turns the view
let panning = false;              // the left button is sliding the view
/**
 * Keep the camera still while something is being pressed or dragged. With a finger the camera only
 * loses its one-finger turn: it still has to see the touch, or a second finger could not pinch.
 */
function holdCamera(e) { if (e.pointerType === 'touch') controls.touches.ONE = null; else controls.enabled = false; }
/** a left drag from here slides the view; with a modifier key OrbitControls would turn it instead */
function slideCamera(e) { if (e.pointerType !== 'touch' && !(e.shiftKey || e.ctrlKey || e.metaKey)) controls.mouseButtons.LEFT = THREE.MOUSE.PAN; }
function freeCamera() { controls.enabled = true; controls.touches.ONE = view === 'flat' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE; }
const extraFinger = e => e.pointerType === 'touch' && !e.isPrimary;
let touchPlacing = false;                          // a new part is under the finger and lands when it lifts
/** a second finger or a system gesture took over: whatever the first finger was doing is not a tap */
function dropPress() {
  dropArea();
  if (groupDrag) endGroupDrag();
  if (drag) { const p = drag.part, at = worldPos(p); drag = null; placePart(p, at.x, at.z, true); updateAllWires(); selHelper?.update(); runSim(); }
  if (press?.button) { press.button.props.pressed = false; runSim(); }
  press = null;
  panning = false;
  touchPlacing = false;
}
window.addEventListener('pointercancel', e => { if (jointDrag) finishJointPointer(); dropPress(); if (!extraFinger(e)) freeCamera(); });
el.addEventListener('pointerdown', e => {
  if (extraFinger(e)) { if (!jointDrag) dropPress(); return; }
  freeCamera();
  aim(e);
  const box = el.getBoundingClientRect();
  turnFromTop = e.pointerType !== 'touch' && e.clientY < box.top + box.height / 2;
  panning = false;
  // Alt with the left button turns the view too, for touchpads where a right drag is awkward
  const turning = e.altKey && e.button === 0 && e.pointerType !== 'touch';
  controls.mouseButtons.LEFT = turning ? controls.mouseButtons.MIDDLE : null;
  if (stage?.on) { if (!turning) slideCamera(e); stage.touch(); return; }      // the Animate screen moves the same way, with nothing to pick up
  rightPress = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
  if (turning) { press = null; return; }
  if (!simMode && !readOnly && view !== '2d') {
    const hh = handleHit();
    if (hh) {
      if (e.button === 2) {
        if (hh.handle !== 'mid') rightPress.joint = hh;
        return;
      }
      if (e.button === 0) { e.preventDefault(); startJointPointer(hh, e); return; }
    }
  }
  if (e.button !== 0) return;
  if (placing && e.pointerType === 'touch') {
    const g = cursorPoint();
    if (g) placePart(placing, g.x, g.z, false);
    touchPlacing = true;
    holdCamera(e);
    return;
  }
  if (placing) { finishPlacing(); controls.enabled = false; return; }
  const hit = pick();
  if (readOnly && !simMode) {                        // may look at anything, change nothing
    press = { hit, x: e.clientX, y: e.clientY, pan: e.pointerType !== 'touch' };
    if (e.pointerType !== 'touch') slideCamera(e); else if (hit) holdCamera(e);
    return;
  }
  if (simMode) {                                     // only switches, levers and buttons respond; a drag anywhere else moves the camera
    const p = hit?.kind === 'part' ? parts.get(hit.id) : hit?.kind === 'pin' ? parts.get(hit.ref.part) : null;
    const boardPin = hit?.kind === 'pin' && isBoard(p?.type);
    if (!p || !(SIM_CLICKABLE.has(p.type) || boardPin)) { slideCamera(e); panning = e.pointerType !== 'touch'; return; }
    press = { hit: boardPin ? hit : { ...hit, kind: 'part', id: p.id }, x: e.clientX, y: e.clientY, sim: true };
    holdCamera(e);
    if (p.type === 'pushbutton') { p.props.pressed = true; press.button = p; blip(300, 0.04, 'square', 0.04); runSim(); }
    return;
  }
  press = { hit, x: e.clientX, y: e.clientY };
  if (e.pointerType !== 'touch') {
    press.add = (e.shiftKey || e.ctrlKey || e.metaKey) && !wiringFrom && !wireTool;
    press.pan = !press.add && (!hit || (hit.kind === 'wire' && !inGroup('wire', hit.id)));       // nothing here to drag along
    if (press.pan) slideCamera(e); else holdCamera(e);
    return;
  }
  // on a phone the board fills the screen, so a finger on it turns the camera unless the board was picked first
  const boardId = hit?.kind === 'hole' ? hit.board : hit?.kind === 'part' && isBreadboardType(parts.get(hit.id)?.type) ? hit.id : null;
  press.look = e.pointerType === 'touch' && boardId != null && !(selected?.kind === 'part' && selected.id === boardId);
  if (hit && !press.look) holdCamera(e);
}, { capture: true });

window.addEventListener('pointermove', e => {
  if (stage?.on || extraFinger(e)) return;
  aim(e);
  if (jointDrag) { moveJointPointer(e); return; }
  if (press?.pan && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) { press = null; panning = true; }      // sliding the view, not clicking
  if (panning) { tipEl.classList.add('hidden'); hl.count = 0; return; }
  if (placing) {
    if (e.pointerType === 'touch' && !touchPlacing) return;
    const g = cursorPoint();
    if (g) placePart(placing, g.x, g.z, false);
    return;
  }
  if (simMode) { document.body.classList.toggle('hovering', (() => { const h = e.target === el && pick(); const p = h?.kind === 'part' ? parts.get(h.id) : h?.kind === 'pin' ? parts.get(h.ref.part) : null; return !!p && (SIM_CLICKABLE.has(p.type) || (isBoard(p.type) && h.kind === 'pin')); })()); return; }
  if (readOnly) { hover(e); return; }
  if (press?.look && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press = null;      // turning the camera, not tapping
  if (area) { drawArea(e); return; }
  if (groupDrag) { moveGroup(false); return; }
  if (press && e.pointerType !== 'touch' && !drag && !wiringFrom && !wireTool && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
    const h = press.hit, over = h && { kind: h.kind === 'wire' ? 'wire' : 'part', id: h.kind === 'pin' ? h.ref.part : h.kind === 'hole' ? h.board : h.id };
    if (press.add) {
      area = { x0: press.x, y0: press.y, add: true };
      el.setPointerCapture?.(e.pointerId);
      tipEl.classList.add('hidden');
      hl.count = 0;
      drawArea(e);
      return;
    }
    if (inGroup(over.kind, over.id)) {
      tipEl.classList.add('hidden');
      hl.count = 0;
      startGroupDrag(h.point);
      moveGroup(false);
      return;
    }
  }
  if (press && !press.look && !drag && !wiringFrom && press.hit && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === 'touch' ? 10 : 5)) {
    const h = press.hit;
    const target = h.kind === 'part' ? parts.get(h.id) : h.kind === 'pin' ? parts.get(h.ref.part) : h.kind === 'hole' ? parts.get(h.board) : null;
    if (target) {
      pushUndo();
      const pos = worldPos(target);
      if (target.group.parent !== scene) scene.attach(target.group);
      const off = pos.sub(h.point);
      off.y = 0;
      drag = { part: target, off };
      select({ kind: 'part', id: target.id });
      tipEl.classList.add('hidden');
      hl.count = 0;
    }
  }
  if (drag) {
    const p = isBreadboardType(drag.part.type)
      ? ray.ray.intersectPlane(new THREE.Plane(UP, -layout.topY), new THREE.Vector3())
      : cursorPoint(drag.part.id);
    if (p) {
      placePart(drag.part, p.x + drag.off.x, p.z + drag.off.z, false);
      updateAllWires();
      selHelper?.update();
    }
    return;
  }
  hover(e);
});

let hoverKind = null;           // what the mouse is over: 'pin' | 'hole' | 'part' | 'wire' | 'handle'
function hover(e) {
  hoverKind = null;
  if (e.target !== el) { tipEl.classList.add('hidden'); hl.count = 0; return; }
  if (!simMode && !readOnly && view !== '2d') {
    const hh = handleHit();
    if (hh) {
      hl.count = 0;
      const w = wires.get(hh.wireId);
      setJointTip(wireJointTip(hh.handle, w, hh.index), e);
      hoverKind = 'handle';
      document.body.classList.add('hovering');
      return;
    }
  }
  const hit = pick();
  const ep = endpointOf(hit);
  // highlight the hole and every hole wired to it inside the breadboard
  if (ep?.kind === 'hole') showHighlight(parts.get(ep.board), holeByKey.get(ep.hole));
  else hl.count = 0;
  document.body.classList.toggle('hovering', !!hit);
  hoverKind = hit?.kind ?? null;
  if (ep) {
    let text = epLabel(ep);
    if (ep.kind === 'hole') {
      const g = holeByKey.get(ep.hole).group;
      text += g.length <= 2 ? ' · whole rail is connected' : ` · connected to ${g.slice(1).replace(/(top|bot)/, '')}${g.endsWith('bot') ? 'a–e' : 'f–j'}`;
      if (hit.kind === 'pin') { const hp = parts.get(hit.ref.part); text = `${partTitle(hp)}: ${pinLabel(hp, hit.ref.pin)} → hole ${text}`; }
    }
    const pv = probeVolts(ep);
    if (pv != null && Math.abs(pv) > 0.005) text += ` · ${fmtV(pv)}`;
    tipEl.textContent = text;
    tipEl.style.left = `${e.clientX + 14}px`;
    tipEl.style.top = `${e.clientY + 14}px`;
    tipEl.classList.remove('hidden');
  } else tipEl.classList.add('hidden');
  if (wiringFrom) {
    const target = ep && !sameEp(ep, wiringFrom) ? epWorld(ep) : (hit?.point ?? ray.ray.intersectPlane(new THREE.Plane(UP, 0), new THREE.Vector3()));
    updatePreview(target);
  }
}

window.addEventListener('pointerup', e => {
  if (stage?.on || extraFinger(e)) return;
  if (panning) { panning = false; freeCamera(); return; }
  aim(e);
  if (jointDrag) { finishJointPointer(); press = null; return; }
  if (rightPress && Math.hypot(e.clientX - rightPress.x, e.clientY - rightPress.y) < 6) {
    if (rightPress.joint) removeJointAt(wires.get(rightPress.joint.wireId), rightPress.joint.index);
    else if (wiringFrom || placing || wireTool) { cancelModes(); renderInspector(); }
  }
  rightPress = null;
  if (area || groupDrag) {
    if (area) finishArea(); else endGroupDrag();
    press = null;
    freeCamera();
    return;
  }
  if (touchPlacing) { touchPlacing = false; if (placing) finishPlacing(); freeCamera(); return; }
  if (drag) {
    const dropped = drag.part;
    drag = null;
    const p = guideLand(dropped, false), pos = worldPos(p);
    if (p !== dropped) { refreshPickLists(); select(null); }
    placePart(p, pos.x, pos.z, true);
    updateAllWires();
    selHelper?.update();
    runSim();
  } else if (press?.sim) {
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6;   // a drag is not a click
    const p = moved ? null : parts.get(press.hit.id);
    if (p?.type === 'switch' || p?.type === 'toggle') toggleSwitch(p);
    if (p?.type === 'rotary') cycleRotary(p);
    if (isDip(p?.type) && press.hit.point) toggleDip(p, Math.round(p.group.worldToLocal(press.hit.point.clone()).x + (p.props.on.length - 1) / 2));
    if (!moved && press.hit.kind === 'pin') {
      const ap = parts.get(press.hit.ref?.part);
      if (isBoard(ap?.type)) { pushUndo(); cycleArduinoPin(ap, press.hit.ref.pin); }
    }
  } else if (press?.add) {
    const h = press.hit;
    if (h) toggleInSelection({ kind: h.kind === 'wire' ? 'wire' : 'part', id: h.kind === 'pin' ? h.ref.part : h.kind === 'hole' ? h.board : h.id });
  } else if (press) {
    click(press.hit);
  }
  if (press?.button) { press.button.props.pressed = false; blip(240, 0.04, 'square', 0.03); runSim(); }
  press = null;
  freeCamera();
  if (e.pointerType === 'touch') { tipEl.classList.add('hidden'); hl.count = 0; }      // a finger has no hover
});

function click(hit) {
  if (readOnly) {
    if (hit?.kind === 'part' || hit?.kind === 'wire') select({ kind: hit.kind, id: hit.id }); else select(null);
    return;
  }
  const ep = guideAim() ?? endpointOf(hit);
  if (wiringFrom) {
    if (ep) {
      if (sameEp(ep, wiringFrom)) { toast('That is the same point. Pick a different endpoint, or press Esc to cancel.'); return; }
      completeWire(wiringFrom, ep);
    } else if (wireTool) {
      if (wiringJoints.length >= 48) { toast('That wire has as many joints as it can take.'); return; }
      let j = null;
      if (hit?.point && hit.kind !== 'hole') {       // clicking over a part or wire lifts the joint above it
        const h = hit.point;
        j = cleanJoint({ x: h.x, y: Math.max(h.y + 0.65, 0.85), z: h.z });
      } else {
        const g = cursorPoint();
        if (g) j = cleanJoint({ x: g.x, y: Math.max(g.y + 0.85, 0.85), z: g.z });
      }
      if (j) { wiringJoints.push(j); blip(520, 0.03, 'sine', 0.03); }
    } else { wiringFrom = null; wiringJoints = []; preview.visible = false; document.body.classList.remove('wiring'); }
    return;
  }
  if (ep) {
    wiringFrom = ep;
    wiringJoints = [];
    document.body.classList.add('wiring');
    blip(600, 0.04, 'sine', 0.04);
    return;
  }
  if (wireTool && hit) cancelModes();
  if (!hit) {
    if (wireTool) return;                 // keep the tool armed while choosing a color
    select(null);
    return;
  }
  if (hit.kind === 'part') {
    select({ kind: 'part', id: hit.id });       // switches only flip once Simulate is on
  } else if (hit.kind === 'wire') select({ kind: 'wire', id: hit.id });
}

// ---- the mouse pointer always says what a click or a drag will do here
let zoomCursor = 0;
function showCursor(e) {
  if (e.pointerType === 'touch') return;
  const held = e.target === el || el.hasPointerCapture?.(e.pointerId) ? e.buttons : 0;
  let c = 'default';                                                // empty bench: drag to slide the view
  if (stage?.on) c = held & 6 || (held & 1 && e.altKey) ? 'grabbing' : held & 1 ? 'move' : 'default';
  else if (drag || jointDrag || groupDrag) c = 'grabbing';
  else if (placing) c = 'copy';
  else if ((held & 6) || ((held & 1) && controls.mouseButtons.LEFT === THREE.MOUSE.ROTATE)) c = view === 'flat' ? 'move' : 'grabbing';      // right button or the wheel: turn the view
  else if ((held & 1) && panning) c = 'move';                       // left button: slide the view
  else if (area) c = 'crosshair';
  else if (wireTool || wiringFrom) c = 'crosshair';
  else if (simMode) c = document.body.classList.contains('hovering') ? 'pointer' : 'default';
  else if (guideAim()) c = 'crosshair';
  else if (hoverKind === 'handle') c = 'move';
  else if (hoverKind === 'pin' || hoverKind === 'hole') c = readOnly ? 'help' : 'crosshair';      // a wire starts here
  else if (hoverKind) c = 'pointer';                                // click to pick it, drag to move it
  if (el.style.cursor !== c) el.style.cursor = c;
}
for (const type of ['pointermove', 'pointerdown', 'pointerup']) window.addEventListener(type, showCursor);
window.addEventListener('keyup', () => { if (!wireTool && !wiringFrom && !placing && /crosshair|copy/.test(el.style.cursor)) el.style.cursor = 'default'; });
el.addEventListener('wheel', e => {
  el.style.cursor = e.deltaY < 0 ? 'zoom-in' : 'zoom-out';
  clearTimeout(zoomCursor);
  zoomCursor = setTimeout(() => { el.style.cursor = 'default'; }, 260);
}, { passive: true });

document.getElementById('wire-done').onclick = () => { cancelModes(); renderInspector(); };
// Esc always puts down what you are holding, wherever the keyboard happens to be (dialogs keep their own Esc)
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !(wireTool || wiringFrom || placing) || document.querySelector('.modal')) return;
  e.preventDefault();
  e.stopPropagation();
  cancelModes();
  renderInspector();
}, true);
window.addEventListener('keydown', e => {
  if (stage?.on) { if (e.key === 'Escape') stage.close(); return; }       // nothing can be edited from the Animate screen
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (!dlg.classList.contains('hidden') && e.key !== 'Escape') return;
  const k = e.key.toLowerCase();
  if (simMode) { if (k === 'escape') setSimMode(false); return; }   // no editing while simulating
  if (readOnly) { if (k === 'escape') { closeDiagram(); cancelModes(); select(null); } return; }
  if (k === 'escape') { dropArea(); if (!groupDrag) press = null; closeDiagram(); cancelModes(); select(null); }
  if (e.ctrlKey || e.metaKey) {
    if (k === 'a' && view !== '2d' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      cancelModes();
      selectMany([...[...parts.keys()].map(id => ({ kind: 'part', id })), ...[...wires.keys()].map(id => ({ kind: 'wire', id }))]);
      return;
    }
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
  }
  if (k === 'r') {
    if (view === '2d') schematic.rotateSelected();
    else if (placing) { placing.rot = nextTurn(placing.rot); const pos = worldPos(placing); placePart(placing, pos.x, pos.z, false); }
    else if (selected?.kind === 'part') { pushUndo(); rotatePart(parts.get(selected.id)); runSim(); }
  }
  if (k === 'f') {
    if (view === '2d') { schematic.rotateSelected(); schematic.rotateSelected(); }
    else if (selected?.kind === 'part') { pushUndo(); flipPart(parts.get(selected.id)); runSim(); }
  }
  if ((k === 'r' || k === 'f') && group.length && view !== '2d') toast('Pick one part to turn or flip it.');
  if ((k === 'delete' || k === 'backspace') && group.length && !groupDrag) { removeGroup(); return; }
  if ((k === 'delete' || k === 'backspace') && selected) {
    pushUndo();
    if (selected.kind === 'part') removePart(parts.get(selected.id));
    else removeWire(wires.get(selected.id));
    runSim();
  }
  if (k === ' ' && selected?.kind === 'part' && ['switch', 'toggle'].includes(parts.get(selected.id).type)) { e.preventDefault(); toggleSwitch(parts.get(selected.id)); }
});

// ---- W A S D move the view and Q E turn it, for as long as they are held. They go by where the keys sit, not what is printed on them.
const LOOK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
const lookHeld = new Set();
const typing = t => t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type));
window.addEventListener('keydown', e => {
  if (!LOOK_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || !dlg.classList.contains('hidden') || document.querySelector('.modal')) return;
  lookHeld.add(e.code);
});
window.addEventListener('keyup', e => { lookHeld.delete(e.code); if (e.key === 'Meta' || e.key === 'Control') lookHeld.clear(); });
window.addEventListener('blur', () => lookHeld.clear());
document.addEventListener('focusin', e => { if (typing(e.target)) lookHeld.clear(); });
const lookSpeed = { x: 0, z: 0, turn: 0 };
function lookTick(dt) {
  const on = c => (lookHeld.has(c) ? 1 : 0), ease = 1 - Math.exp(-dt * 14);
  const want = { x: on('KeyD') - on('KeyA'), z: on('KeyS') - on('KeyW'), turn: on('KeyQ') - on('KeyE') };
  const far = Math.hypot(want.x, want.z);
  if (far > 1) { want.x /= far; want.z /= far; }                       // two keys at once are not faster than one
  for (const k in want) { lookSpeed[k] += (want[k] - lookSpeed[k]) * ease; if (Math.abs(lookSpeed[k]) < 0.004) lookSpeed[k] = 0; }
  if (!lookSpeed.x && !lookSpeed.z && !lookSpeed.turn) return;
  if (view === '2d') { schematic.slide(-lookSpeed.x * dt * 700, -lookSpeed.z * dt * 700); return; }
  camTween = null;
  if (stage?.on) stage.touch();
  const arm = camera.position.clone().sub(controls.target);
  if (lookSpeed.turn && view !== 'flat') {
    arm.applyAxisAngle(UP, lookSpeed.turn * dt * 1.6);
    camera.position.copy(controls.target).add(arm);
  }
  // the same share of the screen each second however far out the view is
  const pace = arm.length() * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.3 * dt;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0).setY(0).normalize(), back = new THREE.Vector3().crossVectors(right, UP);
  const step = right.multiplyScalar(lookSpeed.x * pace).add(back.multiplyScalar(lookSpeed.z * pace));
  camera.position.add(step);
  controls.target.add(step);
}

// =================================================================== save / load / undo
function serialize() {
  const list = [...parts.values()].filter(p => p !== placing);
  return {
    version: 3,
    parts: list.map(p => {
      const pos = worldPos(p);
      return {
        id: p.id, type: p.type, x: +pos.x.toFixed(3), z: +pos.z.toFixed(3), rot: p.rot, props: p.props, burnt: p.burnt,
        ...(p.sch ? { sch: { x: p.sch.x, y: p.sch.y, r: p.sch.r } } : {}),
      };
    }),
    wires: [...wires.values()].map(w => ({
      id: w.id, a: w.a, b: w.b, color: w.color,
      ...(w.joints?.length ? { joints: w.joints.map(j => ({ x: +j.x.toFixed(3), y: +j.y.toFixed(3), z: +j.z.toFixed(3) })) } : {}),
    })),
  };
}
function clearAll() {
  cancelModes();
  for (const w of [...wires.values()]) removeWire(w);
  for (const p of [...parts.values()]) removePart(p);
  select(null);
}
/** version 2 layouts were made for the old 30-column breadboard: move every part to the same
 *  column number on the 60-column board (hole x is now column - 30.5 instead of column - 15.5),
 *  and space extra breadboards out so the wider boards don't overlap */
function migrateState(state) {
  if ((state.version ?? 2) >= 3) return state;
  const OLD_HALF_W = 16, OLD_HALF_D = 10.5, SHIFT = -15, SCALE = 65 / 35;
  const boards = (state.parts ?? []).filter(p => p.type === 'breadboard');
  const parts = (state.parts ?? []).map(p => {
    if (p.type === 'breadboard') return { ...p, x: +(p.x * SCALE).toFixed(3) };
    const b = boards.find(bb => Math.abs(p.x - bb.x) <= OLD_HALF_W && Math.abs(p.z - bb.z) <= OLD_HALF_D);
    return { ...p, x: +((b ? b.x * SCALE + (p.x - b.x) : p.x) + SHIFT).toFixed(3) };
  });
  return { ...state, version: 3, parts };
}
function loadState(state) {
  state = migrateState(state);
  clearAll();
  nextId = 1;
  const list = (state.parts ?? []).filter(p => templates[p.type]);
  // breadboards first so parts can plug into them
  list.sort((a, b) => (isBreadboardType(a.type) ? 0 : 1) - (isBreadboardType(b.type) ? 0 : 1));
  for (const s of list) {
    const p = createPart(s.type, s);
    placePart(p, s.x, s.z, true, AS_SAVED);
  }
  for (const w of state.wires ?? []) {
    const ok = ep => (ep.kind === 'hole' ? parts.has(ep.board) && holeByKey.has(ep.hole) : parts.get(ep.part)?.pins[ep.pin]);
    if (ok(w.a) && ok(w.b)) createWire(w.a, w.b, w);
  }
  refreshPickLists();
  runSim();
}
/** the table space a list of { type, x, z } takes up, whichever way the parts are turned */
function footprintOf(list) {
  const f = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const p of list) {
    const b = templates[p.type].box, a = (p.rot ?? 0) * Math.PI / 2, cos = Math.cos(a), sin = Math.sin(a);
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) {
      const wx = p.x + x * cos + z * sin, wz = p.z - x * sin + z * cos;
      f.minX = Math.min(f.minX, wx); f.maxX = Math.max(f.maxX, wx);
      f.minZ = Math.min(f.minZ, wz); f.maxZ = Math.max(f.maxZ, wz);
    }
  }
  return f;
}
/**
 * Bring another circuit in beside the one on the table. Nothing already there moves or changes:
 * the new parts get their own ids and go into free space in front of it. One undo takes it all out again.
 */
function addCircuit(raw) {
  const state = migrateState(raw);
  const list = (state.parts ?? []).filter(p => templates[p.type]);
  if (!list.length) return null;
  list.sort((a, b) => (isBreadboardType(a.type) ? 0 : 1) - (isBreadboardType(b.type) ? 0 : 1));
  cancelModes();
  const here = [...parts.values()].map(p => { const at = worldPos(p); return { type: p.type, x: at.x, z: at.z, rot: p.rot }; });
  let dx = 0, dz = 0;
  if (here.length) {
    const a = footprintOf(here), b = footprintOf(list);
    dx = Math.round((a.minX + a.maxX - b.minX - b.maxX) / 2);
    dz = Math.ceil(a.maxZ - b.minZ) + 6;
  }
  pushUndo();
  const ids = new Map();
  for (const s of list) {
    const p = createPart(s.type, { rot: s.rot, props: JSON.parse(JSON.stringify(s.props ?? {})), burnt: s.burnt });
    ids.set(s.id, p.id);
    placePart(p, s.x + dx, s.z + dz, true, AS_SAVED);
  }
  const moved = ep => (ep.kind === 'hole' ? { ...ep, board: ids.get(ep.board) } : { ...ep, part: ids.get(ep.part) });
  const ok = ep => (ep.kind === 'hole' ? parts.has(ep.board) && holeByKey.has(ep.hole) : parts.get(ep.part)?.pins[ep.pin]);
  for (const w of state.wires ?? []) {
    const a = moved(w.a), b = moved(w.b);
    if (ok(a) && ok(b)) createWire(a, b, { color: w.color, joints: (w.joints ?? []).map(j => ({ x: j.x + dx, y: j.y, z: j.z + dz })) });
  }
  refreshPickLists();
  runSim();
  frameAll();
  return ids;
}
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  if (EMBED_ANY) {
    // The homepage preview is a disposable copy of the example circuit: never
    // overwrite the visitor's editor draft, but still notify the parent page.
    for (const fn of changeHooks) fn();
    return;
  }
  saveTimer = setTimeout(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize())), 300);
  for (const fn of changeHooks) fn();
}
function pushUndo() {
  undoStack.push(JSON.stringify(serialize()));
  if (undoStack.length > 80) undoStack.shift();
  redoStack.length = 0;                                   // a new edit ends the redo history
}
function undo() {
  cancelModes();
  const s = undoStack.pop();
  if (!s) { toast('Nothing to undo'); return; }
  redoStack.push(JSON.stringify(serialize()));
  loadState(JSON.parse(s));
}
function redo() {
  cancelModes();
  const s = redoStack.pop();
  if (!s) { toast('Nothing to redo'); return; }
  undoStack.push(JSON.stringify(serialize()));
  loadState(JSON.parse(s));
}

// Example: 9V battery → slide switch → 330 Ω resistor → red LED, all on a breadboard
const EXAMPLE = {
  version: 3,
  parts: [
    { id: 1, type: 'breadboard', x: 0, z: 0, rot: 0 },
    { id: 2, type: 'battery', x: -42, z: -4, rot: 0 },
    { id: 3, type: 'switch', x: -24.5, z: -2.5, rot: 0, props: { slide: 'left' } },
    { id: 4, type: 'resistor', x: -22.5, z: -3.5, rot: 0, props: { ohms: 330 } },
    { id: 5, type: 'led', x: -20, z: -1.5, rot: 2, props: { color: 'red' } },
  ],
  wires: [
    { id: 10, a: { kind: 'pin', part: 2, pin: 'pos' }, b: { kind: 'hole', board: 1, hole: 'Fp1' }, color: '#e53935' },
    { id: 11, a: { kind: 'pin', part: 2, pin: 'neg' }, b: { kind: 'hole', board: 1, hole: 'Fn2' }, color: '#222222' },
    { id: 12, a: { kind: 'hole', board: 1, hole: 'Fp5' }, b: { kind: 'hole', board: 1, hole: 'j5' }, color: '#e53935' },
    { id: 13, a: { kind: 'hole', board: 1, hole: 'j11' }, b: { kind: 'hole', board: 1, hole: 'Fn11' }, color: '#222222' },
  ],
};

// =================================================================== toolbar
const toggleBtn = (id, on) => document.getElementById(id).classList.toggle('on', on);
const editOnly = fn => (...args) => { if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return; } return fn(...args); };
document.getElementById('btn-example').onclick = editOnly(() => { pushUndo(); loadState(EXAMPLE); toast('Example loaded: battery → switch → resistor → LED. Click the switch to turn it off.', 'good'); });

document.getElementById('btn-undo').onclick = editOnly(undo);
document.getElementById('btn-redo').onclick = editOnly(redo);
// ---- tidy wires: every wire again in straight runs, around the parts. The connections stay exactly the same
function boxOnBench(part) {
  const b = templates[part.type].box, v = new THREE.Vector3(), out = { x1: Infinity, x2: -Infinity, z1: Infinity, z2: -Infinity, top: -Infinity };
  part.group.updateWorldMatrix(true, false);
  for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) {
    v.set(x, b.max.y, z).applyMatrix4(part.group.matrixWorld);
    out.x1 = Math.min(out.x1, v.x); out.x2 = Math.max(out.x2, v.x); out.z1 = Math.min(out.z1, v.z); out.z2 = Math.max(out.z2, v.z); out.top = Math.max(out.top, v.y);
  }
  return out;
}
function tidyAllWires() {
  cancelModes();
  if (!wires.size) { toast('There are no wires to tidy yet.'); return; }
  const live = [...parts.values()].filter(p => p !== placing);
  const legs = [];
  for (const p of live) if (p.mount) for (const n of Object.keys(p.pins)) { const h = holeAtWorld(parts.get(p.mount), pinWorld(p, n)); if (h) legs.push(`${p.mount}|${h.key}`); }
  const strip = ep => `${ep.board}|${holeByKey.get(ep.hole).group}`;
  const spot = (board, h) => { const p = holeWorld(board, h); return { x: p.x, y: p.y, z: p.z, key: `${board.id}|${h.key}`, hole: h.key }; };
  const end = (ep, stay) => {
    if (ep.kind === 'pin') { const p = pinWorld(parts.get(ep.part), ep.pin); return { spots: [{ x: p.x, y: p.y, z: p.z, part: ep.part }], now: 0 }; }
    const board = parts.get(ep.board), mine = holeByKey.get(ep.hole);
    const list = stay ? [mine] : holesForBoard(board).filter(h => h.group === mine.group);
    return { spots: list.map(h => spot(board, h)), now: list.indexOf(mine) };
  };
  const plan = tidyWires({
    topY: layout.topY, legs,
    boards: live.filter(p => isBreadboardType(p.type)).map(boxOnBench),
    parts: live.filter(p => !isBreadboardType(p.type)).map(p => ({ id: p.id, onBoard: p.mount != null, ...boxOnBench(p) })),
    wires: [...wires.values()].map(w => {
      const loop = w.a.kind === 'hole' && w.b.kind === 'hole' && strip(w.a) === strip(w.b);      // both ends in one strip: leave them be
      return { id: w.id, a: end(w.a, loop), b: end(w.b, loop) };
    }),
  });
  const moved = [];
  for (const w of wires.values()) {
    const r = plan.get(w.id);
    if (!r) continue;
    const at = (ep, k) => (ep.kind === 'pin' ? ep : { kind: 'hole', board: ep.board, hole: k.hole });
    const next = { a: at(w.a, r.a), b: at(w.b, r.b), joints: cleanJoints(r.joints) };
    if (!sameEp(next.a, w.a) || !sameEp(next.b, w.b) || JSON.stringify(next.joints) !== JSON.stringify(cleanJoints(w.joints))) moved.push([w, next]);
  }
  if (!moved.length) { toast('Your wires are already tidy.', 'good'); return; }
  pushUndo();
  select(null);
  for (const [w, next] of moved) Object.assign(w, next);
  updateAllWires();
  runSim();
  toast('Wires tidied. The connections are the same. Undo brings the old ones back.', 'good');
}
document.getElementById('btn-tidy').onclick = editOnly(tidyAllWires);
document.getElementById('btn-clear').onclick = editOnly(() => { if (!parts.size) return; pushUndo(); clearAll(); runSim(); toast('Workplane cleared. Ctrl+Z to undo.'); });
const SIM_CLICKABLE = new Set(['switch', 'toggle', 'rotary', 'dipswitch', 'dipswitch8', 'pushbutton']);
let flowBeforeSim = true;
function setSimMode(on) {
  if (on === simMode) return;
  if (on) { cancelModes(); closeDiagram(); select(null); flowBeforeSim = showFlow; showFlow = false; tipEl.classList.add('hidden'); hl.count = 0; }
  else showFlow = flowBeforeSim;
  simMode = on;
  document.body.classList.toggle('sim', on);
  const simBtn = document.getElementById('btn-sim');
  simBtn.querySelector('svg').outerHTML = on ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="10" height="10" rx="1"/></svg>' : '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2l10 6-10 6V2z"/></svg>';
  simBtn.setAttribute('aria-label', on ? 'Stop simulation' : 'Simulate');
  toggleBtn('btn-flow', showFlow);
  runSim();                                        // redraws the status line and the supply screens
  schematic?.render();
  toast(on ? 'Simulation mode: readings are hidden. Click the switches and watch what happens. Esc to stop.' : 'Back to building.', 'good');
}
document.getElementById('btn-sim').onclick = () => setSimMode(!simMode);
document.getElementById('btn-flow').onclick = () => { showFlow = !showFlow; toggleBtn('btn-flow', showFlow); };
document.getElementById('btn-meters').onclick = () => toggleBtn('btn-meters', !document.body.classList.toggle('hide-meters'));
document.getElementById('btn-night').onclick = () => { night = !night; toggleBtn('btn-night', night); };
toggleBtn('btn-grid', showGrid);
document.getElementById('btn-grid').onclick = () => {
  showGrid = !showGrid;
  toggleBtn('btn-grid', showGrid);
  localStorage.setItem(GRID_KEY, showGrid ? '1' : '0');
  ground.material.map.dispose();
  ground.material.map = workplaneTexture();
};
const DARK_KEY = 'circuitforge3d.dark';
let dark = localStorage.getItem(DARK_KEY) === '1';
function applyDark() {
  document.body.classList.toggle('dark', dark);
  toggleBtn('btn-dark', dark);
  night = dark;                                          // a dark interface goes with a dimmed room
  toggleBtn('btn-night', night);
  localStorage.setItem(DARK_KEY, dark ? '1' : '0');
}
document.getElementById('btn-dark').onclick = () => { dark = !dark; applyDark(); schematic?.render(); };
applyDark();

// Theme selector
const THEME_KEY = 'circuitforge3d.theme';
const themeSelect = document.getElementById('theme-select');
const savedTheme = localStorage.getItem(THEME_KEY) || '';
if (savedTheme) {
  document.body.classList.add(`theme-${savedTheme}`);
  themeSelect.value = savedTheme;
}
themeSelect.addEventListener('change', () => {
  // Remove all theme classes
  document.body.classList.remove('theme-cyberpunk', 'theme-ocean', 'theme-forest', 'theme-sunset');
  const theme = themeSelect.value;
  if (theme) {
    document.body.classList.add(`theme-${theme}`);
    localStorage.setItem(THEME_KEY, theme);
  } else {
    localStorage.removeItem(THEME_KEY);
  }
  schematic?.render();
});

document.getElementById('btn-view').onclick = () => {
  if (view === '2d') { schematic.fit(); return; }
  if (view === 'flat') { camTween = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to: topPose() }; return; }
  camTween = { t: 0, from: camera.position.clone(), fromT: controls.target.clone() };
};
document.getElementById('btn-export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(serialize(), null, 2)], { type: 'application/json' }));
  a.download = 'my-circuit.json';
  a.click();
  URL.revokeObjectURL(a.href);
};
const fileInput = document.getElementById('file-input');
document.getElementById('btn-import').onclick = editOnly(() => fileInput.click());
fileInput.onchange = async () => {
  const f = fileInput.files[0];
  fileInput.value = '';
  if (!f || !canEdit()) return;
  const res = await readCircuitFile(f, app.validationCtx());
  if (!res.ok) { toast(res.error, 'warn'); return; }
  pushUndo();
  loadState(res.state);
  toast(res.dropped.length ? `Opened ${esc(f.name)}, but ${res.dropped.length} item${res.dropped.length === 1 ? '' : 's'} in it could not be read and were left out.` : `Opened ${esc(f.name)}`, res.dropped.length ? '' : 'good');
};

// =================================================================== build a circuit from a diagram
/** point the camera at everything on the workplane */
function frameAll() {
  if (view === 'flat') { camTween = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to: topPose() }; return; }
  const box = new THREE.Box3();
  for (const p of parts.values()) box.expandByObject(p.group);
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  const room = window.innerWidth / Math.max(320, window.innerWidth - codeInset() - partsInset());   // step back when the panels take space
  const k = Math.max(1, (box.max.x - box.min.x) / 52, (box.max.z - box.min.z) / 30) * Math.min(room, 2.2) * Math.max(1, 1.25 * window.innerHeight / window.innerWidth);      // an upright phone sees far less from side to side
  const tx = c.x;            // fitView keeps this clear of the panels
  const to = { target: new THREE.Vector3(tx, 3, c.z), pos: new THREE.Vector3(tx + 3 * k, 47 * k, c.z + 60 * k) };
  camTween = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to };
}

/** after building: check every net in the diagram really is one connected node, and no two nets touch */
function verifyBuild(result) {
  const { find, union, epKey } = connectivity([...parts.values()]);
  for (const w of wires.values()) union(epKey(w.a), epKey(w.b));
  for (const p of parts.values()) {            // legs joined inside a part count as one point
    if (p.type === 'sevenseg') union(`P${p.id}:com`, `P${p.id}:com2`);
    if (p.type === 'pushbutton') { union(`P${p.id}:1a`, `P${p.id}:1b`); union(`P${p.id}:2a`, `P${p.id}:2b`); }
  }
  const owner = new Map(), problems = [];
  for (const net of result.nets) {
    const roots = new Set(net.refs.map(r => find(`P${r.part}:${r.pin}`)));
    if (roots.size > 1) problems.push(`${net.name} is not fully connected`);
    for (const root of roots) {
      if (owner.has(root) && owner.get(root) !== net.name) problems.push(`${net.name} touches ${owner.get(root)}`);
      owner.set(root, net.name);
    }
  }
  return problems;
}

function buildFromNetlist(netlist, from) {
  if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return null; }
  const result = autobuild(netlist, layout);
  if (!result.summary.parts) { toast('No parts I could build were found in that diagram.', 'warn', 7000); return null; }
  const beside = parts.size > 0;
  const ids = addCircuit(result.state);             // whatever is already on the table stays as it is
  select(null);
  const problems = verifyBuild({ ...result, nets: result.nets.map(n => ({ ...n, refs: n.refs.map(r => ({ ...r, part: ids.get(r.part) })) })) });
  const ins = result.inputs.map(i => i.name).join(', ');
  toast(`<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" style="vertical-align:-2px;color:var(--ok)"><path d="M6.5 12.5L2 8l1.4-1.4 3.1 3.1L12.6 3.6 14 5z"/></svg> <b>Built ${netlist.title ? `“${esc(netlist.title)}”` : 'the circuit'}</b> from ${esc(from)}: ${result.summary.parts} parts, ${result.summary.wires} wires` +
    `${result.summary.boards > 1 ? ` on ${result.summary.boards} breadboards` : ''}.` +
    (ins ? (result.inputs.some(i => i.index !== undefined)
      ? `<br>The inputs <b>${ins}</b> are on the switch box: click a lever (ON = 1, off = 0).`
      : `<br>The input <b>${ins}</b> is a slide switch: click it to change it between 0 and 1.`) : ''), 'good', 9000);
  const notes = [...(netlist.unsupported ?? []).map(u => `Not built: ${u}`), ...result.warnings];
  if (netlist.notes) notes.unshift(netlist.notes);
  if (notes.length) setTimeout(() => toast(notes.slice(0, 6).map(n => `• ${n}`).join('<br>'), '', 10000), 400);
  if (beside) toast('It is beside what you already had. Undo takes it out again.', '', 7000);
  if (problems.length) toast(`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:-2px"><path d="M12 2L1 21h22L12 2zm0 4l7.53 13H4.47L12 6zm-1 6v4h2v-4h-2zm0 6v2h2v-2h-2z"/></svg> Wiring check: ${problems.slice(0, 4).join('; ')}`, 'warn', 10000);
  else console.info('[diagram] wiring check passed: every net is connected and no nets touch.');
  return { result, problems };
}

const dlg = document.getElementById('diagram-dialog');
const dlgImg = document.getElementById('diagram-preview');
const dlgDrop = document.getElementById('diagram-drop');
const dlgStatus = document.getElementById('diagram-status');
const dlgReader = document.getElementById('diagram-reader');
const dlgFile = document.getElementById('diagram-file');
const dlgBuild = document.getElementById('diagram-build');
let diagramImage = null;   // { data (base64), media_type }
let readerInfo = null;     // { backend: 'script' | 'local' | 'claude' | 'none', model, ... }

async function loadReaderInfo() {
  dlgReader.className = 'dreader';
  dlgReader.textContent = 'Checking the diagram reader…';
  try { readerInfo = await (await fetch('api/reader')).json(); } catch { readerInfo = null; }
  if (!readerInfo) {
    dlgReader.textContent = 'The diagram reader can\'t be reached right now.';
    dlgReader.className = 'dreader bad';
  } else if (readerInfo.backend === 'script') {
    dlgReader.textContent = readerInfo.script?.letters === false
      ? 'Built-in image reader — no AI, no tokens. Tip: pip install pillow so short labels like 4A are read.'
      : 'Built-in image reader — no AI, no tokens';
    dlgReader.className = 'dreader good';
  } else if (readerInfo.backend === 'local') {
    dlgReader.textContent = `Local reader: ${readerInfo.model} — runs on this PC, no tokens`;
    dlgReader.className = 'dreader good';
  } else if (readerInfo.backend === 'claude') {
    dlgReader.textContent = `Claude reader: ${readerInfo.model} — uses API credits`;
    dlgReader.className = 'dreader';
  } else {
    dlgReader.textContent = `The built-in reader isn't ready (${readerInfo.script ? readerInfo.script.note : 'unknown'}). Install it with: pip install opencv-python-headless — or try the sample.`;
    dlgReader.className = 'dreader bad';
  }
}

function openDiagram() { cancelModes(); dlg.classList.remove('hidden'); dlgStatus.textContent = ''; dlgStatus.className = 'dstatus'; loadReaderInfo(); }
function closeDiagram() { if (!dlg.classList.contains('busy')) dlg.classList.add('hidden'); }

const dlgScan = document.getElementById('diagram-scan');
const dlgCamera = document.getElementById('diagram-camera');
let photo = null;          // a camera picture waiting to be squared up: { canvas, picker }

function showDiagramStatus(text, kind = '') { dlgStatus.textContent = text; dlgStatus.className = `dstatus ${kind}`; }
/** forget the last picture so the next one starts clean */
function clearDiagram() {
  diagramImage = photo = null;
  dlgScan.replaceChildren();
  dlg.classList.remove('scanning');
  dlgImg.removeAttribute('src');
  dlgDrop.classList.remove('has-image');
  dlgBuild.disabled = true;
}
function loadDiagramFile(file) {
  if (!file) return;
  clearDiagram();
  if (/\.(brd|xml)$/i.test(file.name)) {            // a Tinkercad "Download for Eagle (.brd)" export
    file.text().then(text => {
      diagramImage = { brd: text };
      dlgBuild.disabled = false;
      showDiagramStatus(`${file.name} · Tinkercad / Eagle board file, ready to build`);
    });
    return;
  }
  if (!file.type.startsWith('image/')) { showDiagramStatus('That isn\'t an image or a .brd file.', 'bad'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const photographed = looksLikePhoto(toCanvas(img, 400));
    const canvas = toCanvas(img, photographed ? 2400 : 1568);      // keep detail: framing throws part of a photo away
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (photographed) {
      photo = { canvas, picker: cornerPicker(dlgScan, dataUrl, findPage(canvas)) };
      dlg.classList.add('scanning');
      showDiagramStatus('Drag the corners so they frame just the circuit.');
    } else {
      diagramImage = { data: dataUrl.split(',')[1], media_type: 'image/jpeg' };
      dlgImg.src = dataUrl;
      dlgDrop.classList.add('has-image');
      showDiagramStatus(`${file.name || 'Pasted image'} · ${canvas.width}×${canvas.height}`);
    }
    dlgBuild.disabled = false;
    URL.revokeObjectURL(url);
  };
  img.onerror = () => { URL.revokeObjectURL(url); showDiagramStatus('Couldn\'t read that image.', 'bad'); };
  img.src = url;
}

async function sendDiagram() {
  if (!diagramImage && !photo) return;
  dlg.classList.add('busy');
  dlgBuild.disabled = true;
  dlgStatus.innerHTML = diagramImage?.brd ? '<span class="spinner small"></span> Reading the Tinkercad file…' : readerInfo?.backend === 'script'
    ? '<span class="spinner small"></span> Reading the diagram… (a few seconds)'
    : readerInfo?.backend === 'local'
      ? '<span class="spinner small"></span> The local model is reading the diagram… (this can take a minute or two)'
      : '<span class="spinner small"></span> Reading the diagram… (this can take up to a minute)';
  dlgStatus.className = 'dstatus';
  try {
    let send = diagramImage;
    if (photo) {
      await new Promise(done => setTimeout(done, 30));      // let the spinner appear first
      send = { data: scan(photo.canvas, photo.picker.corners()).toDataURL('image/jpeg', 0.92).split(',')[1], media_type: 'image/jpeg' };
    }
    const resp = await fetch('api/diagram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(send) });
    let body;
    try { body = await resp.json(); } catch { body = { error: resp.status === 404 || resp.status === 501 ? 'The diagram reader isn\'t running here. If this is your own copy, start it with start.bat.' : `Server error ${resp.status}` }; }
    if (!resp.ok || body.error) throw new Error(body.error || `Server error ${resp.status}`);
    dlg.classList.remove('busy');
    dlg.classList.add('hidden');
    buildFromNetlist(body.netlist, send.brd ? 'your Tinkercad file' : photo ? 'your photo' : 'your diagram');
    clearDiagram();
  } catch (err) {
    dlgStatus.textContent = err.message === 'Failed to fetch' ? 'Couldn\'t reach the diagram reader. Check your connection and try again.' : err.message;
    dlgStatus.className = 'dstatus bad';
  } finally {
    dlg.classList.remove('busy');
    dlgBuild.disabled = !diagramImage && !photo;
  }
}

document.getElementById('btn-diagram').onclick = openDiagram;
document.getElementById('diagram-close').onclick = closeDiagram;
dlg.addEventListener('pointerdown', e => { if (e.target === dlg) closeDiagram(); });
document.getElementById('diagram-pick').onclick = () => dlgFile.click();
dlgDrop.onclick = () => (matchMedia('(pointer: coarse)').matches ? dlgCamera : dlgFile).click();
document.getElementById('diagram-shoot').onclick = () => dlgCamera.click();
dlgCamera.onchange = () => { loadDiagramFile(dlgCamera.files[0]); dlgCamera.value = ''; };
dlgFile.onchange = () => { loadDiagramFile(dlgFile.files[0]); dlgFile.value = ''; };
dlgDrop.addEventListener('dragover', e => { e.preventDefault(); dlgDrop.classList.add('over'); });
dlgDrop.addEventListener('dragleave', () => dlgDrop.classList.remove('over'));
dlgDrop.addEventListener('drop', e => { e.preventDefault(); dlgDrop.classList.remove('over'); loadDiagramFile(e.dataTransfer.files[0]); });
window.addEventListener('paste', e => {
  if (dlg.classList.contains('hidden')) return;
  const item = [...e.clipboardData.items].find(i => i.type.startsWith('image/'));
  if (item) loadDiagramFile(item.getAsFile());
});
dlgBuild.onclick = sendDiagram;
document.getElementById('diagram-sample').onclick = () => {
  dlg.classList.add('hidden');
  buildFromNetlist(SAMPLE_7SEG, 'the sample diagram');
};

// =================================================================== the Animate screen
let viewBefore = '3d';
stage = createAnimate({
  parts, wires, camera, controls, canvas: renderer.domElement, toast,
  render: () => composer.render(),
  isBoard: isBreadboardType,
  title: () => document.getElementById('doc-title')?.value,
  before() {
    if (simMode) setSimMode(false);
    cancelModes(); closeDiagram(); closeSettings(); select(null);
    tipEl.classList.add('hidden'); hl.count = 0;
    guideMarks.visible = false;
    viewBefore = view;
    if (view !== '3d') app.setView('3d');
    camTween = null;
  },
  after() {
    guideMarks.visible = true;
    controls.mouseButtons.LEFT = null;
    el.style.cursor = 'default';
    if (viewBefore !== view) app.setView(viewBefore);
  },
});

// =================================================================== animation loop
let camTween = null;
const clock = new THREE.Clock();
let smokeTimer = 0;
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  fitView(false, dt);
  document.body.classList.toggle('bench-empty', !parts.size);
  const L = night && !stage?.on ? LIGHT_NIGHT : LIGHT_DAY;
  for (const k in lightNow) lightNow[k] += (L[k] - lightNow[k]) * Math.min(1, dt * 4);
  hemi.intensity = lightNow.hemi;
  sun.intensity = lightNow.sun;
  workLamp.intensity = lightNow.lamp;
  rimLamp.intensity = lightNow.rim;
  scene.environmentIntensity = lightNow.env;
  scene.background.lerpColors(BG_DAY, BG_NIGHT, lightNow.bg);
  if (view === 'flat') scene.background.lerpColors(FLAT_BG_DAY, FLAT_BG_NIGHT, lightNow.bg);
  // in the flat view the table is toned down so the pale part drawings read clearly
  if (view === 'flat') ground.material.color.setScalar(lightNow.bg > 0.5 ? 0.38 : EMBED_ANY ? 0.58 : 0.85);
  else ground.material.color.setScalar(1 - 0.75 * lightNow.bg);
  ground.visible = !stage?.on;
  stageFloor.visible = !!stage?.on;
  if (stage?.on) scene.background.copy(STAGE_COLOR);
  bloom.strength = view === 'flat' ? 0 : 0.15 + 0.55 * lightNow.bg;
  bloom.threshold = 1.6 - 0.75 * lightNow.bg;

  smokeTimer += dt;
  const puff = smokeTimer > 0.35;
  if (puff) smokeTimer = 0;
  for (const p of parts.values()) {
    const r = stage?.falling ? null : p.reading;      // no light and no motion until every piece has landed
    if (p.type === 'led') {
      const target = !p.burnt && r?.on ? Math.min(1.5, r.current / SPECS.led.iFull) : 0;
      p.brightness += (target - p.brightness) * Math.min(1, dt * 12);
      for (const m of p.lensMats) m.emissiveIntensity = p.brightness * 2.2;
      p.light.intensity = p.brightness * 14;
    } else if (isDip(p.type) && p.levers) {
      p.levers.forEach((o, k) => { o.position.z += (dipLeverZ(p, k) - o.position.z) * Math.min(1, dt * 16); });
    } else if (p.type === 'switch') {
      const tx = p.sliderBaseX + (p.props.slide === 'left' ? -0.42 : 0.42);
      p.slider.position.x += (tx - p.slider.position.x) * Math.min(1, dt * 16);
    } else if (p.type === 'resistor') {
      p.heat += ((r?.hot ? 1 : 0) - p.heat) * Math.min(1, dt * 1.5);
      p.bodyMat.emissive?.setRGB(1, 0.25, 0.02);
      p.bodyMat.emissiveIntensity = p.heat * (0.6 + 0.3 * Math.sin(time * 6));
      if (r?.hot && puff) smoke(p.group.localToWorld(new THREE.Vector3(0, 1.8, 0)), 1);
    } else if (p.type === 'sevenseg') {
      for (const s of SEGS) {
        const target = !p.burnt && r?.segs ? Math.min(1.4, (r.segs[s] ?? 0) / SPECS.led.iFull * 1.6) : 0;
        p.segGlow[s] += (target - p.segGlow[s]) * Math.min(1, dt * 14);
        if (p.segMats[s]) p.segMats[s].emissiveIntensity = p.segGlow[s] * 2.4;
      }
    } else if (p.type === 'pushbutton' && p.plunger) {
      const ty = p.plungerBaseY - (p.props.pressed ? 0.35 : 0);
      p.plunger.position.y += (ty - p.plunger.position.y) * Math.min(1, dt * 20);
    } else if (p.type === 'pot' && p.knob) {
      const ty = (0.5 - p.props.turn) * Math.PI * 1.5;
      p.knob.rotation.y += (ty - p.knob.rotation.y) * Math.min(1, dt * 12);
    } else if (p.type === 'motor' && p.rotor) {
      const target = Math.max(-1, Math.min(1, (r?.current ?? 0) / SPECS.motor.iFull)) * SPECS.motor.maxSpeed;
      p.spin += (target - p.spin) * Math.min(1, dt * 3);      // it takes a moment to spin up and coast down
      p.rotor.rotation.y += p.spin * dt;
    } else if (p.type === 'servo' && p.horn) {
      if (r?.target != null) {
        const before = p.hornAngle;
        p.hornAngle += (r.target - p.hornAngle) * Math.min(1, dt * 10);
        if (Math.abs(p.hornAngle - before) > 0.01) updateMeter(p);   // the reading follows the horn while it turns
      }
      p.horn.rotation.y = THREE.MathUtils.degToRad(p.hornAngle);
    } else if (SOURCES.has(p.type) && r?.shorted && puff) {
      smoke(p.group.localToWorld(new THREE.Vector3(0, 20, 0)), 1);
    }
  }

  if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt * 1.6);
    const e = 1 - Math.pow(1 - camTween.t, 3);
    camera.position.lerpVectors(camTween.from, camTween.to?.pos ?? HOME.pos, e);
    controls.target.lerpVectors(camTween.fromT, camTween.to?.target ?? HOME.target, e);
    if (camTween.t >= 1) camTween = null;
  }

  if (!stage?.falling) simClock?.tick(dt);
  updateFlow(time);
  updateFx(dt);
  stage?.tick(dt);
  lookTick(dt);
  controls.update();
  guideTick();
  sizeWireHandles();
  composer.render();
  stage?.drawn();
  peers?.tick(dt, view, !!stage?.on);
  comments?.tick();
  labelRenderer.render(scene, camera);
  placeRotateBtn();
  requestAnimationFrame(animate);
}

// =================================================================== accounts, saving, sharing and the 2D view
let readOnly = false;                 // true for people who may look and simulate, but not change the circuit
let view = '3d';                      // '3d' breadboard, 'flat' top-down 2D, '2d' schematic
let booted = false;                   // false until the saved circuit has been loaded
let geom = null;                      // pin and hole positions, shared with the 2D schematic
const changeHooks = new Set(), selectionHooks = new Set(), viewHooks = new Set();
let session = null, shell = null, schematic = null, codePanel = null;
let savedView3d = null, flatPose = false;

// The flat view shows the same parts from straight above, through a long lens so tall parts do not lean
const LENS_3D = { fov: camera.fov, near: camera.near, far: camera.far, min: controls.minDistance, max: controls.maxDistance };
const LENS_FLAT = { fov: 6, near: 20, far: 12000, min: 60, max: 9000 };
function setLens(l) {
  Object.assign(camera, { fov: l.fov, near: l.near, far: l.far });
  controls.minDistance = l.min; controls.maxDistance = l.max;
  camera.updateProjectionMatrix();
}
/** where the camera stands for the flat, top-down 2D breadboard view */
function topPose() {
  const box = new THREE.Box3();
  for (const p of parts.values()) box.expandByObject(p.group);
  for (const w of wires.values()) box.expandByObject(w.mesh);
  if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(-18, 3, 0), new THREE.Vector3(70, 8, 34));
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  // fit it into the part of the window that the top bar and the side panels leave free; fitView handles left and right
  const H = window.innerHeight, bar = topbar.offsetHeight, wide = Math.max(200, window.innerWidth - codeInset() - partsInset());
  const half = Math.max(s.z * H / (H - bar), s.x * H / wide, 16) / 2 * 1.2;
  const dist = Math.min(LENS_FLAT.max, half / Math.tan(THREE.MathUtils.degToRad(LENS_FLAT.fov / 2)));
  const z = c.z - half * bar / H;
  return { target: new THREE.Vector3(c.x, 0, z), pos: new THREE.Vector3(c.x, dist, z + 0.02) };
}

const VIEW_ONLY = 'You have view-only access to this circuit.';
const canEdit = () => !readOnly;

function addWire(a, b, opts = {}) {
  if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return null; }
  if (sameEp(a, b)) return null;
  if ([...wires.values()].some(w => (sameEp(w.a, a) && sameEp(w.b, b)) || (sameEp(w.a, b) && sameEp(w.b, a)))) {
    toast('Those two points are already connected by a wire.');
    return null;
  }
  pushUndo();
  const w = createWire(a, b, opts);
  select(guide ? null : { kind: 'wire', id: w.id });
  runSim();
  return w;
}

/** the same endpoint rule the 3D view uses: a leg sitting in a breadboard hole counts as that hole */
function endpointFor(ep) {
  if (!ep) return null;
  if (ep.kind === 'hole') return parts.has(ep.board) && holeByKey.has(ep.hole) ? { kind: 'hole', board: ep.board, hole: ep.hole } : null;
  const p = parts.get(ep.part);
  if (!p?.pins[ep.pin]) return null;
  if (p.mount) {
    const h = holeAtWorld(parts.get(p.mount), pinWorld(p, ep.pin));
    if (h) return { kind: 'hole', board: p.mount, hole: h.key };
  }
  return { kind: 'pin', part: p.id, pin: ep.pin };
}

const app = {
  parts, wires, serialize, loadState, runSim, select, toast,
  frameAll() { frameAll(); },
  getSelection: () => selected,
  getSelectionAll: () => selection().map(g => ({ ...g })),
  getView: () => view,
  isReadOnly: () => readOnly,
  isSimulating: () => simMode,
  /** work a switch or button from the schematic while simulating; a pin says which lever of a switch box */
  operate(id, pin, down = true) {
    const p = parts.get(id);
    if (!simMode || !p) return;
    if (p.type === 'pushbutton') { p.props.pressed = down; runSim(); schematic.render(); return; }
    if (!down) return;
    if (p.type === 'switch' || p.type === 'toggle') toggleSwitch(p);
    else if (p.type === 'rotary') cycleRotary(p);
    else if (isDip(p.type)) { const n = DIP_LEVERS[p.type]; if (pin) toggleDip(p, (+pin <= n ? +pin : 2 * n + 1 - +pin) - 1); else { toast('Click one of its pins to flip that switch.'); return; } }
    else return;
    schematic.render();
  },
  isBusy: () => !!(placing || wiringFrom || stage?.on || drag || groupDrag || press || rotating) || (schematic?.busy ?? false),
  setReadOnly(on) {
    readOnly = !!on;
    if (readOnly) cancelModes();
    document.body.classList.toggle('readonly', readOnly);
    const titleEl = document.getElementById('doc-title');
    if (titleEl) titleEl.readOnly = readOnly;
  },
  validationCtx: () => ({ types: new Set(TYPES), holeKeys: new Set(holeByKey.keys()), pinNames: (type, pin) => !!geom?.pins[type]?.[pin] }),
  endpointFor, addWire,
  placeNew(type, x, z) {
    if (!canEdit() || !TYPES.includes(type)) return null;
    cancelModes();
    pushUndo();
    const p = createPart(type);
    placePart(p, x, z, true);
    refreshPickLists();
    select({ kind: 'part', id: p.id });
    runSim();
    return p.id;
  },
  /** which board every part is plugged into, so the diagram can follow the strips */
  mounts() {
    const out = {};
    for (const p of parts.values()) if (p.mount != null) out[p.id] = p.mount;
    return out;
  },
  /** drop a new part on the diagram: it lands on the workbench and appears where the sheet was clicked */
  placeNew2d(type, sx, sy) {
    if (!canEdit() || !TYPES.includes(type)) return null;
    cancelModes();
    pushUndo();
    const p = createPart(type);
    const t = controls.target, n = parts.size;
    placePart(p, t.x + ((n % 5) - 2) * 3, t.z + ((n % 3) - 1) * 3, true);
    p.sch = { x: sx, y: sy, r: 0 };
    refreshPickLists();
    select({ kind: 'part', id: p.id });
    runSim();
    save();
    return p.id;
  },
  beginSchematicDrag() { if (canEdit()) pushUndo(); },
  setSchematic(id, pos) {
    const p = parts.get(id);
    if (!p || !canEdit()) return;
    p.sch = { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), r: ((Math.round(pos.r ?? 0) % 4) + 4) % 4 };
  },
  commitSchematic() { save(); },
  movePart(id, x, z, commit = true) {
    const p = parts.get(id);
    if (!p || !canEdit()) return;
    if (commit) placePart(p, x, z, true);
    else {
      // while it is being dragged in the 2D view it follows the cursor; commitPart snaps it into the holes again
      if (p.group.parent !== scene) scene.attach(p.group);
      p.mount = null;
      if (p.type === 'breadboard') setPose(p, Math.round(x), 0, Math.round(z));
      else setPose(p, snap(x), restY(p, snap(x), snap(z)), snap(z));
    }
    updateAllWires();
    selHelper?.update();
  },
  commitPart(id) {
    const p = parts.get(id);
    if (!p) return;
    const pos = worldPos(p);
    placePart(p, pos.x, pos.z, true);
    updateAllWires();
    selHelper?.update();
    runSim();
  },
  readings() {
    const out = {};
    for (const p of parts.values()) if (p.reading) out[p.id] = p.reading;
    return out;
  },
  /** last solved voltage on a board header pin, relative to the board GND */
  pinVoltage(id, pin) { return parts.get(id)?.pinVoltages?.[pin] ?? 0; },
  saveNow() { save(); },
  addCircuit(state) {
    if (!canEdit()) { toast(VIEW_ONLY, 'warn'); return 0; }
    return addCircuit(state)?.size ?? 0;
  },
  /** add a fresh Arduino board on the worktable and return its id (used by the code panel) */
  addBoardForCode(type = 'arduino') {
    if (!canEdit() || !isBoard(type)) return null;
    cancelModes();
    pushUndo();
    const p = createPart(type);
    const t = controls.target, n = parts.size;
    placePart(p, t.x - 10 + ((n % 4) - 1.5) * 6, t.z + 12 + (n % 3) * 3, true);
    p.props.sketch = '';
    refreshPickLists();
    select({ kind: 'part', id: p.id });
    runSim();
    frameAll();
    return p.id;
  },
  openCode(id) { codePanel?.open(id); },
  runCode() { return codePanel?.runSketch(); },
  runningBoard() { return codePanel?.runningId ?? null; },
  cursorMoved(pos) { session?.setCursor(pos, pos ? doingNow() : ''); },
  setView(v) {
    if (v === view) return;
    if (group.length) select(null);
    view = v;
    cancelModes();
    document.body.classList.toggle('view2d', v === '2d');
    document.body.classList.toggle('flat', v === 'flat');
    schematic.setVisible(v === '2d');
    camTween = null;                                 // a camera move still under way belongs to the view being left
    sun.shadow.intensity = v === 'flat' ? 0 : 1;     // long slanted shadows would only confuse a flat drawing
    if (v === 'flat') {
      if (!flatPose) { savedView3d = { pos: camera.position.clone(), target: controls.target.clone() }; flatPose = true; }
      controls.enableRotate = false;
      controls.mouseButtons = { ...MOUSE_FLAT };
      setLens(LENS_FLAT);
      const to = topPose();
      camera.position.copy(to.pos);
      controls.target.copy(to.target);
      controls.update();
    } else if (flatPose) {
      flatPose = false;
      controls.enableRotate = true;
      controls.mouseButtons = { ...MOUSE_3D };
      setLens(LENS_3D);
      const to = savedView3d ?? { pos: HOME.pos.clone(), target: HOME.target.clone() };
      camera.position.copy(to.pos);
      controls.target.copy(to.target);
      controls.update();
    }
    freeCamera();
    refreshWireHandles();
    for (const fn of viewHooks) fn(v);
    session?.setView(v);
  },
  importFile() { document.getElementById('file-input').click(); },
  signOut() { return shell.signOut(); },
  stopCameraTween() { camTween = null; },
  onChange(fn) { changeHooks.add(fn); return () => changeHooks.delete(fn); },
  onSelection(fn) { selectionHooks.add(fn); return () => selectionHooks.delete(fn); },
  onView(fn) { viewHooks.add(fn); fn(view); },
};

// the side panels sit under the top bar, which wraps onto more rows in a narrow window
const topbarEl = document.getElementById('topbar');
const syncTopbar = () => document.documentElement.style.setProperty('--topbar-h', `${topbarEl.offsetHeight}px`);
new ResizeObserver(syncTopbar).observe(topbarEl);
window.addEventListener('resize', syncTopbar);
syncTopbar();

session = createSession(app);
shell = createShell(app, session);
schematic = createSchematicView(app, host);
codePanel = createCodePanel(app, { isBoard, onToast: toast });
document.getElementById('btn-code').addEventListener('click', () => codePanel.toggle());
app.onChange(() => { session.touch(); schematic.render(); });
app.onSelection(sel => { session.setSelection(sel ? { kind: sel.kind, id: sel.id } : null, selection().map(g => ({ kind: g.kind, id: g.id }))); schematic.render(); });
app.onView(v => schematic.setOthers(session.others));

// ---- the other people in a shared circuit
peers = createPeers({ scene, parts, wires, host, sheetPoint: p => schematic.toScreen(p) });
session.onPeers(list => { peers.set(list); schematic.setOthers(list); });
if (!EMBED_ANY) comments = createComments(app, session, {
  scene, camera, parts, titleOf: partTitle, refresh: () => renderInspector(),
  topOf(p) { const v = worldPos(p).clone(); return v.setY(v.y + templates[p.type].box.max.y + (SOURCES.has(p.type) ? 1.5 : 1.2)); },
});
function doingNow() {
  if (placing) return 'placing a part';
  if (wiringFrom) return 'adding a wire';
  if (drag || groupDrag) return 'moving parts';
  return simMode ? 'simulating' : '';
}
let pointerSent = 0;
el.addEventListener('pointermove', e => {
  if (!session.others.length || view === '2d' || stage?.on || performance.now() - pointerSent < 120) return;
  pointerSent = performance.now();
  aim(e);
  const at = cursorPoint();
  const r = v => Math.round(v * 100) / 100;
  app.cursorMoved(at && at.length() < 390 ? { v: '3d', x: r(at.x), y: r(at.y), z: r(at.z) } : null);
});
el.addEventListener('pointerleave', () => app.cursorMoved(null));
window.addEventListener('online', () => session.retryNow());
window.addEventListener('pagehide', () => session.flush());
// readings and the status pill are written by the simulator, so repaint them in the new language
// a language switch repaints readings, but never before boot: an early runSim
// would save an empty board over the draft that is about to be restored
window.addEventListener('circuitforge:lang', () => { if (booted) runSim(); });

// handy for testing from the browser console
window.circuitforge = { tutorialState: () => guide, parts, wires, runSim, loadState, serialize, buildFromNetlist, verifyBuild, select, camera, controls, SAMPLE_7SEG, TUTORIALS, frameAll, app, session, codePanel, setSimMode, get peers() { return peers; }, get comments() { return comments; },
  hero: { summary: heroSummary, toggle: heroToggleSwitch, setSim: heroSetSim, resetView: frameHeroView, reset: resetHeroCircuit },
  gallery: { snapshot: snapshotGalleryState } };

/* ---------------------------------------------------------------- homepage hero embed */
// app.html?embed=hero is a chrome-free view of the example circuit used inside the
// landing page. It never reads or writes the visitor's regular editor draft.
function heroSummary() {
  const list = [...parts.values()];
  const sw = list.find(p => p.type === 'switch');
  const led = list.find(p => p.type === 'led');
  const res = list.find(p => p.type === 'resistor');
  const bat = list.find(p => p.type === 'battery');
  const current = Math.abs(led?.reading?.current ?? 0);
  return {
    mode: simMode ? 'sim' : 'edit',
    closed: sw ? sw.props.slide === 'left' : false,
    ledOn: !!led?.reading?.on && current > 1e-6,
    current,
    ledVoltage: led?.reading?.on ? Math.abs(led.reading.voltage ?? 0) : 0,
    resistorPower: Math.abs(res?.reading?.power ?? 0),
    resistorVoltage: Math.abs(res?.reading?.voltage ?? 0),
    batteryVoltage: Math.abs(bat?.reading?.voltage ?? 0),
  };
}

function heroToggleSwitch() {
  const sw = [...parts.values()].find(p => p.type === 'switch');
  if (sw) toggleSwitch(sw);
  return heroSummary();
}

function heroSetSim(on) {
  setSimMode(!!on);
  if (EMBED_MODE) {
    showFlow = true;
    runSim();
  }
  return heroSummary();
}

function frameHeroView() {
  if (!EMBED_MODE) return;
  const aspect = Math.max(.5, window.innerWidth / Math.max(1, window.innerHeight));
  // The hero frame is 16:9 on wide screens and 4:3 on phones. Pull the camera
  // back proportionally when the frame is narrower so the whole loop fits.
  const pull = Math.max(1, (16 / 9) / aspect);
  const tx = -17.5, ty = 3, tz = 0;
  camera.position.set(tx + 7.5 * pull, ty + 51 * pull, tz + 82.5 * pull);
  controls.target.set(tx, ty, tz);
  // OrbitControls keeps residual damping after an orbit or pan. Clear it so a
  // "Reset view" click lands on exactly this pose instead of drifting on.
  controls._sphericalDelta?.set(0, 0, 0);
  controls._panOffset?.set(0, 0, 0);
  controls._scale = 1;
  controls.update();
}

function resetHeroCircuit() {
  loadState(EXAMPLE);
  if (simMode) heroSetSim(true);
  ensureHeroSwitchTag();
  frameHeroView();
  return heroSummary();
}

function ensureHeroSwitchTag() {
  if (!EMBED_MODE) return;
  document.querySelectorAll('.hero-switch-tag').forEach(el => el.remove());
  const sw = [...parts.values()].find(p => p.type === 'switch');
  if (!sw) return;
  const tag = document.createElement('div');
  tag.className = 'hero-switch-tag';
  tag.setAttribute('aria-hidden', 'true');
  tag.textContent = window.matchMedia('(pointer: coarse)').matches ? 'S1 · tap to toggle' : 'S1 · click to toggle';
  const obj = new CSS2DObject(tag);
  obj.position.copy(sw.meter.position);
  obj.position.y += 1.3;
  sw.group.add(obj);
}

function enterHeroEmbed() {
  document.body.classList.add('embed-hero');
  heroSetSim(true);
  ensureHeroSwitchTag();
  frameHeroView();
  window.parent.postMessage({ source: 'circuitforge-embed', type: 'ready', summary: heroSummary() }, location.origin);
  document.documentElement.dataset.heroReady = '1';
}

/* ---------------------------------------------------------------- gallery 3D snapshots */
// app.html?embed=snapshot is a blank, chrome-free renderer used by gallery.html.
// The gallery feeds it one published circuit at a time and receives a small WebP
// data URL; nothing here ever touches the visitor's saved editor draft.
let snapshotQueue = Promise.resolve('');
function enterSnapshotMode() {
  document.body.classList.add('embed-snapshot');
  document.documentElement.dataset.snapshotReady = '1';
}

function snapshotGalleryState(state) {
  if (!SNAPSHOT_MODE) return Promise.resolve('');
  snapshotQueue = snapshotQueue.then(async () => {
    if (simMode) setSimMode(false);
    cancelModes();
    camTween = null;
    select(null);
    loadState(state);
    select(null);
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const p of parts.values()) box.expandByObject(p.group);
    for (const w of wires.values()) if (w.mesh) box.expandByObject(w.mesh);
    if (box.isEmpty()) return '';
    const center = box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(0.09, 0.65, 0.76).normalize();
    const corners = [];
    for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    const probe = new THREE.Vector3();
    const fits = dist => {
      camera.position.copy(center).addScaledVector(dir, dist);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      for (const corner of corners) {
        probe.copy(corner).project(camera);
        if (Math.abs(probe.x) > .92 || Math.abs(probe.y) > .92) return false;
      }
      return true;
    };
    let lo = 1, hi = Math.max(40, box.getSize(new THREE.Vector3()).length() * 2);
    while (!fits(hi) && hi < 900) hi *= 1.6;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid; else lo = mid;
    }
    camera.position.copy(center).addScaledVector(dir, hi);
    controls.target.copy(center);
    controls._sphericalDelta?.set(0, 0, 0);
    controls._panOffset?.set(0, 0, 0);
    controls._scale = 1;
    controls.update();
    // Snap the animated parts to their settled look synchronously. This iframe is
    // hidden, so we must not depend on requestAnimationFrame being scheduled.
    const time = clock.elapsedTime;
    hemi.intensity = LIGHT_DAY.hemi;
    sun.intensity = LIGHT_DAY.sun;
    scene.environmentIntensity = LIGHT_DAY.env;
    // a plain pale backdrop, floor and all, so the picture sits quietly on its card
    scene.background.copy(SNAPSHOT_COLOR);
    ground.visible = false;
    stageFloor.visible = true;
    bloom.strength = .15;
    bloom.threshold = 1.6;
    for (const p of parts.values()) {
      const r = p.reading;
      if (p.type === 'led') {
        const target = !p.burnt && r?.on ? Math.min(1.5, r.current / SPECS.led.iFull) : 0;
        p.brightness = target;
        for (const m of p.lensMats) m.emissiveIntensity = target * 2.2;
        if (p.light) p.light.intensity = target * 14;
      } else if (p.type === 'sevenseg') {
        for (const s of SEGS) {
          const target = !p.burnt && r?.segs ? Math.min(1.4, (r.segs[s] ?? 0) / SPECS.led.iFull * 1.6) : 0;
          p.segGlow[s] = target;
          if (p.segMats[s]) p.segMats[s].emissiveIntensity = target * 2.4;
        }
      } else if (p.type === 'switch') {
        p.slider.position.x = p.sliderBaseX + (p.props.slide === 'left' ? -0.42 : 0.42);
      } else if (isDip(p.type) && p.levers) {
        p.levers.forEach((o, k) => { o.position.z = dipLeverZ(p, k); });
      } else if (p.type === 'pushbutton' && p.plunger) {
        p.plunger.position.y = p.plungerBaseY - (p.props.pressed ? 0.35 : 0);
      } else if (p.type === 'pot' && p.knob) {
        p.knob.rotation.y = (0.5 - p.props.turn) * Math.PI * 1.5;
      } else if (p.type === 'resistor') {
        p.heat = r?.hot ? 1 : 0;
        p.bodyMat.emissiveIntensity = p.heat * (0.6 + 0.3 * Math.sin(time * 6));
      }
    }
    updateFlow(time, true);
    composer.render();
    return renderer.domElement.toDataURL('image/webp', 0.82);
  }).catch(err => {
    console.error('Gallery 3D snapshot failed', err);
    return '';
  });
  return snapshotQueue;
}


// =================================================================== guided tutorials
// One action per step. The guide marks the exact spot on the bench, watches what the
// reader builds, and ticks the step off when it is right. The words are in tutorial-text.js.
let guide = null;
let guideEls = null;
const GUIDE_TWINS = {                  // legs that work the same either way round, so nobody is told off for using the other one
  resistor: { p1: 'p2', p2: 'p1' }, ldr: { p1: 'p2', p2: 'p1' }, pushbutton: { '1a': '2a', '2a': '1a', '1b': '2b', '2b': '1b' },
};
const GUIDE_555 = { 1: 'pin 1 (GND)', 2: 'pin 2 (TRIGGER)', 3: 'pin 3 (OUTPUT)', 4: 'pin 4 (RESET)', 8: 'pin 8 (VCC)' };
const GUIDE_PIN = {
  battery: { pos: '+ post', neg: '− post' }, supply: { pos: '+ post (red)', neg: '− post (black)' },
  resistor: { p1: 'left leg', p2: 'right leg' }, ldr: { p1: 'left leg', p2: 'right leg' },
  led: { anode: '+ leg (anode)', cathode: '− leg (cathode)' }, buzzer: { pos: '+ leg', neg: '− leg' },
  switch: { left: 'left leg', common: 'middle leg', right: 'right leg' }, pot: { end1: 'end 1', wiper: 'middle leg (wiper)', end2: 'end 2' },
  diode: { anode: 'anode (no band)', cathode: 'cathode (silver band)' }, npn: { e: 'emitter', b: 'base', c: 'collector' },
  pushbutton: { '1a': 'left side', '1b': 'left side', '2a': 'right side', '2b': 'right side' },
  motor: { pos: 'terminal A', neg: 'terminal B' }, timer555: GUIDE_555,
};
const cloneProps = p => JSON.parse(JSON.stringify(p ?? {}));
const guidePartName = t => (t.type === 'resistor' ? `${fmtOhms(t.props.ohms)} resistor` : t.type === 'led' ? `${t.props.color ?? 'red'} LED`
  : { battery: '9 V battery', supply: 'power supply', breadboard: 'breadboard', switch: 'slide switch', pushbutton: 'button', buzzer: 'buzzer', pot: 'potentiometer',
    diode: 'diode', npn: 'transistor', ldr: 'LDR (light sensor)', motor: 'motor', timer555: '555 chip', arduino: 'Arduino Uno', dipswitch: 'switch box',
    ic14: '7408 chip', ic16: '74LS47 chip', sevenseg: '7-segment display' }[t.type] ?? INFO[t.type].name);
const capital = s => s[0].toUpperCase() + s.slice(1);

/** which points are joined: breadboard strips, plugged-in legs, a button's own legs, and wires */
function guideNets() {
  const net = connectivity([...parts.values()].filter(p => p !== placing));
  for (const p of parts.values()) {
    if (p.type !== 'pushbutton') continue;
    net.union(`P${p.id}:1a`, `P${p.id}:1b`);
    net.union(`P${p.id}:2a`, `P${p.id}:2b`);
  }
  for (const w of wires.values()) net.union(net.epKey(w.a), net.epKey(w.b));
  return net;
}

/** build the finished circuit once, read everything off it, and turn it into steps */
function planGuide(tut) {
  const raw = tut.netlist ? autobuild(tut.netlist, layout).state : tut.state();
  if (!raw?.parts?.length) return null;
  loadState(raw);
  const space = new THREE.Box3();
  for (const p of parts.values()) space.expandByObject(p.group);
  const text = TUTORIAL_TEXT[tut.id] ?? {}, net = guideNets();
  const targets = [...parts.values()].map(p => {
    const at = worldPos(p);
    return { id: p.id, type: p.type, x: at.x, z: at.z, rot: p.rot, props: cloneProps(p.props), board: p.mount };
  });
  const used = new Set(), members = new Map();
  for (const p of parts.values()) {
    for (const pin of Object.keys(p.pins)) {
      const root = net.find(`P${p.id}:${pin}`);
      used.add(root);
      if (!members.has(root)) members.set(root, []);
      members.get(root).push({ id: p.id, type: p.type, pin, label: pinLabel(p, pin) });
    }
  }
  const byId = new Map(targets.map(t => [t.id, t]));
  const source = targets.find(t => SOURCES.has(t.type));
  const steps = [{ kind: 'intro', title: tut.title, why: text.goal ?? tut.about }];

  const order = [...targets].sort((a, b) => (isBreadboardType(b.type) ? 1 : 0) - (isBreadboardType(a.type) ? 1 : 0));
  for (const t of order) {
    const last = steps[steps.length - 1];
    if (tut.netlist && last.kind === 'place' && last.items[0].type === t.type && last.items[0].props.ohms === t.props.ohms) { last.items.push(t); continue; }
    steps.push({ kind: 'place', items: [t], why: text.parts?.[t.id] ?? (t.type === 'resistor' ? text.resistors?.[t.props.ohms] : text.types?.[t.type]) ?? '' });
  }
  for (const st of steps) {
    if (st.kind !== 'place') continue;
    const n = st.items.length, name = guidePartName(st.items[0]);
    st.title = n === 1 ? `Place the ${name}` : `Place the ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] ?? n} ${name}s`;
  }

  for (const w of raw.wires ?? []) {
    const root = net.find(net.epKey(w.a)), last = steps[steps.length - 1], own = text.wires?.[w.id];
    if (!own && last.kind === 'wire' && last.root === root && last.items.length < 4) { last.items.push(w); continue; }
    const st = { kind: 'wire', items: [w], root, title: own?.[0], why: own?.[1] };
    if (!own) {
      const group = members.get(root) ?? [];
      const plus = source && group.some(m => m.id === source.id && m.pin === 'pos'), minus = source && group.some(m => m.id === source.id && m.pin === 'neg');
      if (plus) { st.title = 'Power wires (+)'; st.why = 'Red wires carry + from the supply to every part that needs power.'; }
      else if (minus) { st.title = 'Ground wires (−)'; st.why = 'Black wires are ground. They take the current back to the supply.'; }
      else {
        const names = [...new Set(group.map(m => `${guidePartName(byId.get(m.id))} ${/^\d+$/.test(m.pin) ? `pin ${m.pin}` : m.type === 'sevenseg' ? `bar ${m.pin}` : ''}`.trim()))];
        st.title = `Join the ${names[0]} to the ${names[1] ?? names[0]}`;
        st.why = names.length > 2 ? `This also reaches: ${names.slice(2).join(', ')}.` : 'A signal travels along this wire.';
      }
    }
    steps.push(st);
  }
  // a net that takes several steps gets numbered, so two steps never look the same
  const seen = new Map();
  for (const st of steps) if (st.kind === 'wire') seen.set(st.title, [...(seen.get(st.title) ?? []), st]);
  for (const list of seen.values()) if (list.length > 1) list.forEach((st, i) => { st.title += `, part ${i + 1} of ${list.length}`; });
  for (const t of text.tests ?? []) steps.push({ kind: 'test', title: t.t, ...t });
  return { tut, steps, space, targets, byId, net, used, map: new Map(), flips: new Set(), index: 0, live: null, wrong: [], tests: new Set() };
}

/** the reader's own part standing in for a part of the finished circuit */
function guidePart(id) {
  const t = guide.byId.get(id), known = parts.get(guide.map.get(id));
  if (known && known !== placing && known.type === t.type) return known;
  guide.map.delete(id);
  const taken = new Set(guide.map.values());
  for (const p of parts.values()) {
    if (p === placing || p.type !== t.type || taken.has(p.id)) continue;
    if ((t.props.ohms ?? 0) !== (p.props.ohms ?? 0) || t.props.color !== p.props.color || !guideFits(t, p)) continue;
    guide.map.set(id, p.id);
    return p;
  }
  return null;
}
/** where a part belongs, following the breadboard if the reader moved it */
function guideSpot(t) {
  const board = t.board ? guidePart(t.board) : null;
  if (!board) return { x: t.x, z: t.z };
  const home = guide.byId.get(t.board), at = worldPos(board);
  return { x: t.x + at.x - home.x, z: t.z + at.z - home.z };
}
function guideFits(t, p) {
  if (!t.board) return true;                                  // loose parts work anywhere on the table
  const spot = guideSpot(t), at = worldPos(p);
  return Math.hypot(at.x - spot.x, at.z - spot.z) < 0.6 && (p.rot === t.rot || (t.type in GUIDE_TWINS && (p.rot - t.rot) % 2 === 0));
}
const guidePlaced = t => { const p = guidePart(t.id); return !!p && guideFits(t, p); };
const guideTwin = (id, pin) => (guide.flips.has(id) ? GUIDE_TWINS[guide.byId.get(id).type]?.[pin] ?? pin : pin);
/** a point of the finished circuit -> the same point on the reader's bench */
function guideMine(ep) {
  const p = guidePart(ep.kind === 'hole' ? ep.board : ep.part);
  if (!p) return null;
  return ep.kind === 'hole' ? { kind: 'hole', board: p.id, hole: ep.hole } : { kind: 'pin', part: p.id, pin: guideTwin(ep.part, ep.pin) };
}
/** a point on the reader's bench -> what it is joined to in the finished circuit */
function guideRoot(ep) {
  const mine = ep.kind === 'hole' ? ep.board : ep.part;
  for (const [id, own] of guide.map) {
    if (own !== mine) continue;
    const root = guide.net.find(guide.net.epKey(ep.kind === 'hole' ? { ...ep, board: id } : { ...ep, part: id, pin: guideTwin(id, ep.pin) }));
    return guide.used.has(root) ? root : null;
  }
  return null;
}
const guideWrong = () => [...wires.values()].filter(w => { const a = guideRoot(w.a), b = guideRoot(w.b); return a && b && a !== b; });
function guideJoined(a, b) { return !!a && !!b && guide.live.find(guide.live.epKey(a)) === guide.live.find(guide.live.epKey(b)); }
const guideWired = w => guideJoined(guideMine(w.a), guideMine(w.b));
function guideTested(st) {
  if (guide.tests.has(st)) return true;
  const type = t => [...parts.values()].find(p => p.type === t);
  const joined = (a, b) => guideJoined(...[a, b].map(([id, pin]) => { const p = guidePart(id); return p && { kind: 'pin', part: p.id, pin }; }));
  const ok = st.run ? simMode : st.ok ? (!st.sim || simMode) && !!st.ok(guidePart, type, joined) : false;
  if (ok) guide.tests.add(st);                                // letting go of a button does not undo the step
  return ok;
}
const guideItemDone = (st, item) => (st.kind === 'place' ? guidePlaced(item) : guideWired(item));

/** a part put down on (or near) its outline settles exactly into place, already set up the way the circuit needs it */
function guideLand(part, fresh) {
  const st = guide?.steps[guide.index];
  if (!st || st.kind !== 'place') return part;
  const t = st.items.find(i => i.type === part.type && !guidePlaced(i));
  if (!t) return part;
  const spot = guideSpot(t), at = worldPos(part), off = Math.hypot(at.x - spot.x, at.z - spot.z);
  if (!isBreadboardType(t.type) && off > (fresh ? 12 : 4)) {
    if (t.board || !fresh) return part;                       // on a breadboard only the right holes will do
    spot.x = at.x; spot.z = at.z;                             // a loose part may stand wherever the reader likes
  }
  removePart(part);
  const p = createPart(t.type, { rot: t.rot, props: cloneProps(t.props) });
  placePart(p, spot.x, spot.z, true, AS_SAVED);
  guide.map.set(t.id, p.id);
  return p;
}

/** "Do it for me": finish this step, and anything skipped before it */
function guideDo() {
  const st = guide.steps[guide.index];
  cancelModes();
  if (st.kind === 'test') { if (st.run) setSimMode(true); return; }
  pushUndo();
  for (const s of guide.steps.slice(0, guide.index + 1)) {
    if (s.kind === 'place') {
      for (const t of s.items) {
        if (guidePlaced(t)) continue;
        const taken = new Set(guide.map.values());
        const stray = guidePart(t.id) ?? [...parts.values()].find(p => p.type === t.type && !taken.has(p.id));
        if (stray) removePart(stray);
        const p = createPart(t.type, { rot: t.rot, props: cloneProps(t.props) }), spot = guideSpot(t);
        placePart(p, spot.x, spot.z, true, AS_SAVED);
        guide.map.set(t.id, p.id);
      }
    } else if (s.kind === 'wire') {
      for (const w of guideWrong()) removeWire(w);
      for (const w of s.items) {
        guide.live = guideNets();
        const a = guideMine(w.a), b = guideMine(w.b);
        if (a && b && !guideWired(w)) createWire(a, b, { color: w.color });
      }
    }
  }
  select(null);
  refreshPickLists();
  runSim();
}

// ---- marks on the bench: an outline where the part goes, or the two points to join
const guideMarks = new THREE.Group();
scene.add(guideMarks);
const guideGhostMat = new THREE.MeshBasicMaterial({ color: 0xffc928, transparent: true, opacity: 0.5, depthWrite: false });
function guideTag(at, text, cls = '') {
  const div = document.createElement('div');
  div.className = `guide-mark ${cls}`;
  div.innerHTML = `<i></i><b>${text}</b>`;
  const obj = new CSS2DObject(div);
  obj.position.copy(at);
  guideMarks.add(obj);
  return div;
}
/** chip legs are tiny: a click on or close to a marker counts as a click on the point it marks */
function guideAim() {
  if (!guide?.ends || simMode) return null;
  let best = null, near = 24;
  for (const e of guide.ends) {
    const v = epWorld(e.ep).project(camera), d = Math.hypot((v.x - ndc.x) * window.innerWidth, (v.y - ndc.y) * el.clientHeight) / 2;
    if (d < near) { near = d; best = e.ep; }
  }
  return best && endpointFor(best);
}
function drawGuideMarks(item) {
  for (const o of [...guideMarks.children]) { o.element?.remove(); guideMarks.remove(o); }
  guide && (guide.ends = null);
  document.querySelectorAll('.part-card.guide-pick').forEach(c => c.classList.remove('guide-pick'));
  const st = guide?.steps[guide.index];
  if (!item || simMode || view === '2d') return;
  if (st.kind === 'place') {
    const spot = guideSpot(item), ghost = templates[item.type].scene.clone(true);
    ghost.traverse(o => { if (o.isMesh) o.material = guideGhostMat; });
    ghost.position.set(spot.x, item.board ? layout.topY : 0, spot.z);
    ghost.rotation.y = item.rot * Math.PI / 2;
    guideMarks.add(ghost);
    const top = new THREE.Box3().setFromObject(ghost);
    guideTag(new THREE.Vector3((top.min.x + top.max.x) / 2, top.max.y, (top.min.z + top.max.z) / 2), 'Goes here', 'spot');
    const entry = PAL_CARDS.find(c => c.type === item.type);
    if (entry.el.style.display === 'none') { palSearchEl.value = ''; palQuery = ''; palClearEl.hidden = true; setPalScope(IMPORTANT_TYPES.has(item.type) ? 'important' : 'all'); }
    entry.el.classList.add('guide-pick');
    if (guide.shown !== item) entry.el.scrollIntoView({ block: 'center' });
  } else if (st.kind === 'wire') {
    const a = guideMine(item.a), b = guideMine(item.b);
    if (!a || !b) return;
    guide.ends = [a, b].map((ep, i) => ({ ep, el: guideTag(epWorld(ep), i + 1) }));
  }
  if (guide.shown !== item) guide.look = true;
  guide.shown = item;
}
/** once a wire has been started, point at the end that is left (runs every frame, so it only acts on a change) */
function guideTick() {
  if (!guide) return;
  guideKeepInView();
  if (guide.from === wiringFrom) return;
  guide.from = wiringFrom;
  if (!guide.ends) return;
  const roots = wiringFrom && guide.ends.map(e => guide.live.find(guide.live.epKey(e.ep)));
  const at = wiringFrom ? roots.indexOf(guide.live.find(guide.live.epKey(wiringFrom))) : -1;
  guide.ends.forEach((e, i) => e.el.classList.toggle('hit', i === at));
  document.body.classList.toggle('guide-lost', !!wiringFrom && at < 0);
  if (!wiringFrom) setGuideStatus('');
  else if (at < 0) setGuideStatus('That is a different point. Press Stop wiring, then click marker 1.', 'bad');
  else setGuideStatus(`Good. Now click marker ${at ? 1 : 2}.`);
}
function setGuideStatus(text, kind = '') { guideEls.status.textContent = text; guideEls.status.className = `guide-status ${kind}`; }
/** the part of the window that is not under the top bar, the parts list or the guide card */
function guideRoom() {
  const top = topbar.offsetHeight, card = guideEls.wrap.getBoundingClientRect();
  return { left: partsInset(), right: window.innerWidth - codeInset(), top, bottom: card.top, card };
}
/** aim the camera so that a box on the bench fills the room above the guide card */
function guideAimCamera(box, least) {
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), room = guideRoom();
  const high = Math.max(0.25, (room.bottom - room.top) / window.innerHeight), wide = (room.right - room.left) / window.innerWidth * camera.aspect;
  const d = Math.max(least, size.x * 2.1 / wide, (size.z * 0.75 + size.y) * 2.1 / high);
  const up = (0.5 - (room.top + room.bottom) / 2 / window.innerHeight) * 0.69 * d / 0.68;       // slide the bench up from behind the card
  const target = new THREE.Vector3(c.x, 2, c.z + up);
  camTween = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to: { target, pos: new THREE.Vector3(target.x, 2 + d * 0.68, target.z + d * 0.73) } };
}
function guideLook() {
  const st = guide.steps[guide.index], item = guide.shown, box = new THREE.Box3();
  if (guide.ends) for (const e of guide.ends) box.expandByPoint(epWorld(e.ep));
  else if (st.kind === 'place' && item) { const s = guideSpot(item); box.expandByPoint(new THREE.Vector3(s.x - 6, 0, s.z)); box.expandByPoint(new THREE.Vector3(s.x + 6, 6, s.z)); }
  if (box.isEmpty()) guideOverview(); else guideAimCamera(box, 30);
}
const guideOverview = () => guideAimCamera(guide.space, 60);
/** if a mark is hidden or two marks sit on top of each other, bring them into view without being asked */
function guideKeepInView() {
  if (!guide.look || camTween || press || drag || placing) return;
  guide.look = false;
  const st = guide.steps[guide.index], item = guide.shown;
  if (!item || view !== '3d') return;
  const spot = st.kind === 'place' && guideSpot(item), room = guideRoom();
  const at = (guide.ends ? guide.ends.map(e => epWorld(e.ep)) : spot ? [new THREE.Vector3(spot.x, item.board ? layout.topY : 0, spot.z)] : [])
    .map(p => { p.project(camera); return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight }; });
  const hidden = p => p.x < room.left + 24 || p.x > room.right - 24 || p.y < room.top + 40 || p.y > window.innerHeight - 30
    || (p.y > room.bottom - 16 && p.x > room.card.left - 16 && p.x < room.card.right + 16);
  if (at.some(hidden)) { if (guide.ends) guideLook(); else guideOverview(); }
  else if (at.length === 2 && Math.hypot(at[0].x - at[1].x, at[0].y - at[1].y) < 34) guideLook();
}

function ensureGuideEls() {
  if (guideEls) return guideEls;
  const wrap = document.createElement('section');
  wrap.id = 'guide';
  wrap.className = 'hidden';
  wrap.setAttribute('aria-label', 'Guided build');
  wrap.innerHTML = '<div class="guide-head"><span class="guide-count"></span>'
    + '<button type="button" class="guide-x" title="Close the guide" aria-label="Close the guide">'
    + '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>'
    + '<div class="guide-bar"><i></i></div>'
    + '<div class="guide-text" aria-live="polite"></div><p class="guide-status"></p>'
    + '<div class="guide-btns"><button type="button" class="guide-pickup">Pick it up</button>'
    + '<button type="button" class="guide-do">Do it for me</button><button type="button" class="guide-look">Zoom in</button>'
    + '<span class="guide-sp"></span>'
    + '<button type="button" class="guide-back">Back</button>'
    + '<button type="button" class="guide-next">Next</button></div>';
  document.body.append(wrap);
  const q = sel => wrap.querySelector(sel);
  guideEls = { wrap, count: q('.guide-count'), bar: q('.guide-bar i'), text: q('.guide-text'), status: q('.guide-status'), pickup: q('.guide-pickup'), do: q('.guide-do'), look: q('.guide-look'), back: q('.guide-back'), next: q('.guide-next'), x: q('.guide-x') };
  guideEls.back.onclick = () => { if (guide.index > 0) { cancelModes(); guide.index--; showGuideStep(); } };
  guideEls.next.onclick = guideNext;
  guideEls.do.onclick = guideDo;
  guideEls.look.onclick = guideLook;
  guideEls.pickup.onclick = () => { const st = guide.steps[guide.index], t = st.items.find(i => !guideItemDone(st, i)); if (t) { foldParts(true); startPlacing(t.type); } };
  guideEls.x.onclick = endGuide;
  return guideEls;
}

function guideEpName(ep) {
  if (ep.kind === 'hole') {
    const rail = /^([NF])([pn])(\d+)$/.exec(ep.hole);
    const which = guide.targets.filter(t => isBreadboardType(t.type)), n = which.length > 1 ? (ep.board === which[0].id ? ', back breadboard' : ', front breadboard') : '';
    if (rail) return `${rail[2] === 'p' ? '+' : '−'} rail at the ${rail[1] === 'N' ? 'front' : 'back'}, column ${rail[3]}${n}`;
    return `Hole ${ep.hole}${n}`;
  }
  const t = guide.byId.get(ep.part);
  const pin = GUIDE_PIN[t.type]?.[ep.pin] ?? (ep.pin === 'gnd' ? 'GND pin' : /^[da]\d+$/.test(ep.pin) ? `pin ${ep.pin.toUpperCase()}` : `pin ${ep.pin}`);
  return `${capital(guidePartName(t))}: ${pin}`;
}

function showGuideStep() {
  if (!guide) return;
  guide.shown = null;
  ensureGuideEls().wrap.classList.remove('hidden');
  guideEls.text.scrollTop = 0;
  refreshGuide();
}

/** redraw the step from what is on the bench right now; runs after every change */
function refreshGuide() {
  if (!guide || !guideEls || placing) return;
  const st = guide.steps[guide.index], els = guideEls, small = window.innerWidth <= 760;
  guide.live = guideNets();
  for (const t of guide.targets) guidePart(t.id);
  guide.wrong = guideWrong();
  for (const t of guide.targets) {                            // used the other leg of a resistor? then that is the leg it is
    if (!guide.wrong.length) break;
    if (!(t.type in GUIDE_TWINS) || t.board) continue;
    const flip = () => (guide.flips.has(t.id) ? guide.flips.delete(t.id) : guide.flips.add(t.id));
    flip();
    const next = guideWrong();
    if (next.length < guide.wrong.length) guide.wrong = next; else flip();
  }
  const items = st.items ?? [], left = items.filter(i => !guideItemDone(st, i)), item = left[0];
  const done = st.kind === 'intro' ? true : st.kind === 'test' ? guideTested(st) : !left.length;
  const many = items.length > 1 && item ? `<span class="guide-of">${items.length - left.length + 1} of ${items.length}</span>` : '';
  let body = '', note = '', bad = false;
  if (st.kind === 'intro') {
    const count = new Map();
    for (const t of guide.targets) { const n = guidePartName(t); count.set(n, { n: (count.get(n)?.n ?? 0) + 1, type: t.type }); }
    body = `<p>${st.why}</p><ul class="guide-parts">${[...count].map(([n, c]) => `<li><img src="assets/thumbs/${c.type}.png" alt="">${c.n > 1 ? `${c.n} × ` : ''}${esc(capital(n))}</li>`).join('')}</ul>`;
  } else if (st.kind === 'place') {
    if (item) {
      const name = INFO[item.type].name;
      body = `<p class="guide-act">${small ? 'Press <b>Pick it up</b>, then touch the yellow outline.' : `Click <b>${esc(name)}</b> in the parts list, then click the yellow outline on the bench.`} ${many}</p>`;
      const set = item.type === 'resistor' && item.props.ohms !== 330 ? fmtOhms(item.props.ohms) : item.type === 'led' && item.props.color !== 'red' ? item.props.color : '';
      if (set) note = `It is set to ${set} for you when it lands.`;
      const taken = new Set(guide.map.values());
      if ([...parts.values()].some(p => p.type === item.type && !taken.has(p.id))) { note = 'Not in the right holes yet. Drag it onto the yellow outline.'; bad = true; }
    }
    body += `<p class="guide-why">${st.why}</p>`;
  } else if (st.kind === 'wire') {
    if (item) {
      body = `<p class="guide-act">${small ? 'Tap' : 'Click'} marker 1, then marker 2. ${many}</p>`
        + `<ol class="guide-ends"><li>${esc(guideEpName(item.a))}</li><li>${esc(guideEpName(item.b))}</li></ol>`;
      if (!guideMine(item.a) || !guideMine(item.b)) { note = 'A part from an earlier step is missing. “Do it for me” adds it.'; bad = true; }
    }
    body += `<p class="guide-why">${st.why}</p>`;
    if (guide.wrong.length) { note = `One wire is in the wrong place. ${small ? 'Tap' : 'Click'} the red-ringed wire and press Delete, or press Undo.`; bad = true; }
  } else {
    body = `<p class="guide-act">${st.do}</p><p class="guide-why"><b>What you should see:</b> ${st.see}</p>`;
    if (st.sim && !st.run && !simMode && !done) { note = 'Press Simulate first.'; bad = true; }
  }
  if (view === '2d' && (st.kind === 'place' || st.kind === 'wire') && !done) { note = 'Switch back to the 3D view in the gear menu to see the markers.'; bad = true; }
  const last = guide.index === guide.steps.length - 1;
  els.count.textContent = st.kind === 'intro' ? 'Guided build' : `${guide.tut.title} · Step ${guide.index} of ${guide.steps.length - 1}`;
  els.bar.style.width = `${(guide.index / (guide.steps.length - 1)) * 100}%`;
  const html = `<h2>${esc(st.title)}</h2>${body}`;
  if (els.text.dataset.html !== html) { els.text.innerHTML = html; els.text.dataset.html = html; }
  const tick = done && st.kind !== 'intro' && !(st.kind === 'test' && !st.ok && !st.run);
  setGuideStatus(bad ? note : tick ? (last ? 'Done. You finished the build.' : 'Done. Press Next.') : note, bad ? 'bad' : tick ? 'ok' : '');
  const ready = done || (st.kind === 'test' && !st.ok && !st.run);
  els.next.textContent = st.kind === 'intro' ? 'Start' : last ? 'Finish' : ready ? 'Next' : 'Skip';
  els.next.classList.toggle('primary', ready);
  els.back.disabled = guide.index === 0;
  els.back.hidden = guide.index === 0;
  els.do.hidden = done || (st.kind === 'test' && !st.run);
  els.look.hidden = done || !(st.kind === 'place' || st.kind === 'wire') || view !== '3d' || (small && st.kind === 'place');
  els.pickup.hidden = !(small && st.kind === 'place' && item); els.pickup.classList.toggle('primary', true);
  guide.from = undefined;
  drawGuideMarks(item);
  if (guide.wrong.length && st.kind === 'wire') { const c = guide.wrong[0].curve ?? null, w = guide.wrong[0]; const p = c ? c.getPoint(0.5) : epWorld(w.a).lerp(epWorld(w.b), 0.5); guideTag(p, '×', 'wrong'); }
  if (wiringFrom) guideTick(); else guide.from = null;
}

function guideNext() {
  if (!guide) return;
  if (guide.index === guide.steps.length - 1) { endGuide(); toast('The circuit is yours now. Change anything you like.', 'good'); return; }
  cancelModes();
  guide.index++;
  const st = guide.steps[guide.index];
  if ((st.kind === 'place' || st.kind === 'wire') && simMode) setSimMode(false);
  if (st.kind === 'test') { if (guide.steps[guide.index - 1].kind !== 'test') { select(null); guideOverview(); } }
  showGuideStep();
}

function endGuide() {
  if (!guide) return;
  guide = null;
  drawGuideMarks(null);
  guideEls?.wrap.classList.add('hidden');
}

function startTutorialGuide(tut) {
  // the tutorial is a fresh, empty draft: the reader builds it following the steps
  session?.leave?.().catch(() => {});
  session?.rename?.(tut.title).catch(() => {});
  cancelModes();
  if (view !== '3d') app.setView('3d');
  const plan = planGuide(tut);
  loadState({ version: 3, parts: [], wires: [] });
  if (!plan) { toast('That tutorial could not be built.', 'warn'); return; }
  guide = plan;
  undoStack = [];
  redoStack = [];
  select(null);
  if (window.innerWidth <= 760) foldParts(true);
  showGuideStep();
  guideOverview();
}
changeHooks.add(refreshGuide);
viewHooks.add(refreshGuide);


// =================================================================== boot
/** where every pin and every breadboard hole is, for the 2D schematic and for checking files */
function geometry() {
  const pins = {}, boxes = {};
  for (const type of TYPES) {
    const t = templates[type];
    t.scene.updateMatrixWorld(true);
    pins[type] = {};
    t.scene.traverse(o => {
      if (!o.userData.pin) return;
      const p = o.getWorldPosition(new THREE.Vector3());
      pins[type][o.userData.pin] = { x: p.x, z: p.z };
    });
    boxes[type] = { minX: t.box.min.x, maxX: t.box.max.x, minZ: t.box.min.z, maxZ: t.box.max.z };
  }
  return { pins, boxes, holes: new Map(layout.holes.map(h => [h.key, { x: h.x, z: h.z, group: h.group }])) };
}

const loadingEl = document.getElementById('loading');
const loadProgress = share => {
  loadingEl.style.setProperty('--p', (share * 100).toFixed(1));
  document.getElementById('load-pct').textContent = `${Math.round(share * 100)}%`;
};
/** a part that fails to arrive gets one more try before the editor gives up */
const loadPart = (loader, url) => loader.loadAsync(url).catch(() => new Promise(r => setTimeout(r, 600)).then(() => loader.loadAsync(url)));
/** uncover the bench only once a frame of it has really been drawn */
async function revealBench() {
  await Promise.race([
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise(r => setTimeout(r, 1500)),
  ]);
  loadingEl.classList.add('lit', 'done');
}

/** make a chip or small board match the hole spacing, and give a board the legs that go into the holes */
function fitToHoles(type, scene) {
  const [sx, sz] = HOLE_FIT[type];
  scene.scale.set(sx, 1, sz);
  legBelow[type] = LEG_LENGTH;
  if (!isBoard(type)) return;
  scene.updateMatrixWorld(true);
  const legs = [], top = 1;                                      // hidden inside the board
  scene.traverse(o => {
    if (!o.userData.pin) return;
    const at = o.getWorldPosition(new THREE.Vector3());
    legs.push(new THREE.BoxGeometry(0.2 / sx, top + LEG_LENGTH, 0.2 / sz).translate(at.x / sx, (top - LEG_LENGTH) / 2, at.z / sz));
  });
  scene.add(new THREE.Mesh(mergeGeometries(legs), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.35 })));
}

async function boot() {
  const meta = await (await fetch('assets/models/parts.json')).json();
  layout = meta.breadboard;
  legBelow = meta.legBelow;
  for (const h of layout.holes) {
    holeByKey.set(h.key, h);
    holeByCoord.set(coordKey(h.x, h.z), h);
    if (!holesByGroup.has(h.group)) holesByGroup.set(h.group, []);
    holesByGroup.get(h.group).push(h);
  }
  const loader = new GLTFLoader();
  let arrived = 0;
  await Promise.all(TYPES.map(async type => {
    const gltf = await loadPart(loader, `assets/models/${type}.glb`);
    loadProgress(++arrived / TYPES.length);
    if (type === 'battery') gltf.scene.scale.setScalar(2 / 3);
    if (HOLE_FIT[type]) fitToHoles(type, gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    templates[type] = { scene: gltf.scene, box: new THREE.Box3().setFromObject(gltf.scene) };
  }));
  let state = null;
  if (!EMBED_ANY) try { state = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* ignore */ }
  geom = geometry();
  initGeom(geom);
  loadState(EMBED_ANY ? EXAMPLE : (state?.parts?.length ? state : EXAMPLE));
  undoStack = [];
  redoStack = [];
  // ?tutorial=<id> from the landing page opens that guided project,
  // ?new=1 ("Start building") opens an empty bench instead of the last circuit
  const params = new URLSearchParams(location.search);
  let openedTutorial = false;
  const freshStart = !EMBED_ANY && params.has('new');
  const tut = EMBED_ANY ? null : TUTORIALS.find(t => t.id === params.get('tutorial'));
  if (tut) {
    openedTutorial = true;
    startTutorialGuide(tut);
    history.replaceState(null, '', location.pathname);
  } else if (freshStart) {
    loadState({ version: 3, parts: [], wires: [] });
    session?.leave?.().catch(() => {});
    history.replaceState(null, '', location.pathname);
  }
  booted = true;
  // a plain draft reopened from this browser keeps the name it was given
  if (!openedTutorial && !freshStart && !EMBED_ANY && !params.has('c') && state?.parts?.length) session.adoptDraftTitle?.();
  animate();
  syncTopbar();
  if (EMBED_MODE) enterHeroEmbed();
  else if (SNAPSHOT_MODE) enterSnapshotMode();
  else {
    // a linked circuit replaces the last one, so keep the cover on until it is there (5 s at most)
    const linked = !openedTutorial && !freshStart && (params.has('c') || params.has('example'));
    const opened = shell.startAuth().then(async () => {
    // a tutorial link or an empty start must win over the circuit that was open last time
    if (openedTutorial || freshStart) return;
    if (await shell.openExampleLink?.()) return;
    if (!(await shell.openShareLink())) await session.restore();
    });
    if (linked) await Promise.race([opened.catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
  }
  revealBench();
}
boot().catch(err => {
  console.error(err);
  loadingEl.classList.add('failed');
  const msg = document.querySelector('#loading .load-msg');
  if (location.protocol === 'file:') {
    msg.innerHTML = `Couldn't load the 3D parts.<br><small>Run <b>start.bat</b> (it starts a local web server) instead of opening index.html directly.</small>`;
    return;
  }
  msg.innerHTML = `Couldn't load the 3D parts.<small>Check your internet connection, then try again. Your saved circuits are safe.</small><button type="button">Try again</button>`;
  msg.querySelector('button').onclick = () => location.reload();
});
document.getElementById('empty-example').onclick = () => { document.getElementById('btn-example').click(); frameAll(); };
// on a phone the parts list would cover the bench, so it starts folded
if (window.innerWidth <= 760) {
  document.body.classList.add('palette-closed');
  document.getElementById('palette-tab').setAttribute('aria-expanded', 'false');
}
