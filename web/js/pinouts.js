// What every pin of every part is for, shown on the Parts page under "Pinout".
// Each pin is [id in the simulator, name, what it does], in the order the legs sit on the part.
// Keep it in step with the pins of the 3D models: tools/check_pinouts.mjs compares the two.

const V5 = 'Power in. Connect it to 5 V.';
const V33 = 'Power in. Connect it to 3.3 V. A real one can be damaged by 5 V.';
const V35 = 'Power in. It works from 3.3 V or 5 V.';
const GND = 'Ground, 0 V. Join it to the − side of your supply and to the GND of your board.';
const SDA = 'I²C data. Messages travel both ways on it. On an Arduino Uno it goes to A4.';
const SCL = 'I²C clock. The board ticks it to time each bit of data. On an Arduino Uno it goes to A5.';
const NODATA = 'Data line. In this editor the screen only needs power, so it can stay empty.';
const NOCLOCK = 'Clock line. In this editor the screen only needs power, so it can stay empty.';
const MOSI = 'SPI data from the board to the module.';
const MISO = 'SPI data from the module back to the board.';
const SCK = 'SPI clock. The board ticks it to time each bit of data.';
const EITHER = 'One end. Both legs are the same, so it works either way round.';
const EITHER2 = 'The other end. Current goes in at one leg and out at the other.';

const pin = (id, name, text) => [id, name, text];
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

const POWER = [
  pin('3v3', '3V3', 'Gives 3.3 V, for sensors and modules that cannot take 5 V.'),
  pin('5v', '5V', 'Gives 5 V to the rest of your circuit. Wire it to the + rail.'),
  pin('gnd', 'GND', 'Ground, 0 V. Every part in the circuit has to share it. Wire it to the − rail.'),
  pin('vin', 'VIN', 'Power in from a battery, 7 to 12 V on a real board. Here the board runs from USB, so it can stay empty.'),
];
const PLAIN_A = i => pin(`a${i}`, `A${i}`, `Analog input ${i}. analogRead turns its voltage into a number from 0 to 1023.`);
const PLAIN_D = i => pin(`d${i}`, `D${i}`, `Digital pin ${i}. Set it HIGH or LOW, or read a button with it.`);
const SPECIAL = {
  a4: 'Analog input 4. Also SDA, the data line for I²C screens and sensors.',
  a5: 'Analog input 5. Also SCL, the clock line for I²C screens and sensors.',
  d0: 'Digital pin 0. Also RX, which receives serial data from the computer. Leave it free if you use the Serial monitor.',
  d1: 'Digital pin 1. Also TX, which sends serial data to the computer. Leave it free if you use the Serial monitor.',
  d2: 'Digital pin 2. It can also interrupt the sketch the moment its level changes.',
  d3: 'Digital pin 3. It can fade with analogWrite (PWM), and can interrupt the sketch.',
  d5: 'Digital pin 5. It can fade with analogWrite (PWM).',
  d6: 'Digital pin 6. It can fade with analogWrite (PWM).',
  d9: 'Digital pin 9. It can fade with analogWrite (PWM).',
  d10: 'Digital pin 10. It can fade with analogWrite (PWM). Also SS, which picks an SPI module.',
  d11: 'Digital pin 11. It can fade with analogWrite (PWM). Also MOSI, SPI data out.',
  d12: 'Digital pin 12. Also MISO, SPI data in.',
  d13: 'Digital pin 13. Also SCK, the SPI clock, and the small LED on the board itself.',
};
const board = (special = {}) => {
  const a = range(6, i => PLAIN_A(i - 1)), d = range(14, i => PLAIN_D(i - 1));
  return [...POWER, ...a, ...d].map(([id, name, text]) => [id, name, special[id] ?? text]);
};
const LEONARDO = {
  d0: 'Digital pin 0. Also RX, which receives serial data from another device.',
  d1: 'Digital pin 1. Also TX, which sends serial data to another device.',
  d2: 'Digital pin 2. On a real Leonardo it is also SDA, the I²C data line.',
  d3: 'Digital pin 3. It can fade with analogWrite (PWM). On a real Leonardo it is also SCL, the I²C clock.',
  d5: SPECIAL.d5, d6: SPECIAL.d6, d9: SPECIAL.d9,
  d10: 'Digital pin 10. It can fade with analogWrite (PWM).',
  d11: 'Digital pin 11. It can fade with analogWrite (PWM).',
  d13: 'Digital pin 13. It can fade with analogWrite (PWM). Also the small LED on the board itself.',
};
const MEGA = {
  d0: SPECIAL.d0, d1: SPECIAL.d1, d2: 'Digital pin 2. It can fade with analogWrite (PWM), and can interrupt the sketch.', d3: SPECIAL.d3,
  ...Object.fromEntries([4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => [`d${i}`, `Digital pin ${i}. It can fade with analogWrite (PWM).`])),
  d13: LEONARDO.d13,
};

const sensor = out => [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('out', 'OUT', out)];
/** the output sits between the two power pins */
const between = (v, name, out) => [pin('vcc', 'VCC', v), pin('out', name, out), pin('gnd', 'GND', GND)];
const screen = (v, sda, scl) => [pin('vcc', 'VCC', v), pin('gnd', 'GND', GND), pin('sda', 'SDA', sda), pin('scl', 'SCL', scl)];
const twoEnds = () => [pin('p1', '1', EITHER), pin('p2', '2', EITHER2)];
const coil = (a, b) => [pin('pos', '+', a), pin('neg', '−', b)];
const diode = [pin('anode', 'Anode +', 'Current goes in here.'), pin('cathode', 'Cathode −', 'Current comes out here. The band on the body marks this end.')];
const dip = n => range(2 * n, i => {
  const lever = i <= n ? i : 2 * n + 1 - i;
  return pin(String(i), `S${lever}`, i <= n ? `Front end of switch ${lever}. With the lever ON it joins pin ${2 * n + 1 - i} behind it.` : `Back end of switch ${lever}. With the lever ON it joins pin ${lever} in front of it.`);
});
const segment = (s, where) => pin(s, s.toUpperCase(), `Segment ${s.toUpperCase()}, ${where}. Give it its own resistor.`);
const SEG_AT = { a: 'the bar at the top', b: 'the upper bar on the right', c: 'the lower bar on the right', d: 'the bar at the bottom', e: 'the lower bar on the left', f: 'the upper bar on the left', g: 'the bar in the middle' };
const DOT = 'DP, the decimal point. Give it its own resistor.';
const COM = 'The common pin, shared by all the segments. Join it to − for common cathode, or to + for common anode.';
const COM2 = 'The same common pin again. It is joined to the other COM inside, so you only need one.';

const GATE_IN = 'Input on the 7400, 7408, 7432 and 7486.';
const GATE_OUT = 'Output on the 7400, 7408, 7432 and 7486.';

export const PINOUT = {
  // development boards
  arduino: board(SPECIAL), nano: board(SPECIAL), leonardo: board(LEONARDO), m2560: board(MEGA),
  esp32: board(), esp8266: board(), pico: board(),
  atmega328p: [
    pin('1', 'RESET', 'Restarts the chip when it is pulled LOW. Hold it HIGH with a 10 kΩ resistor to 5 V.'),
    pin('2', 'PD0', 'Digital pin 0 of an Uno. Also RX, serial data in.'),
    pin('3', 'PD1', 'Digital pin 1 of an Uno. Also TX, serial data out.'),
    pin('4', 'PD2', 'Digital pin 2 of an Uno. It can interrupt the sketch.'),
    pin('5', 'PD3', 'Digital pin 3 of an Uno. PWM, and it can interrupt the sketch.'),
    pin('6', 'PD4', 'Digital pin 4 of an Uno.'),
    pin('7', 'VCC', 'Power in, 5 V.'),
    pin('8', 'GND', 'Ground, 0 V.'),
    pin('9', 'XTAL1', 'One leg of the 16 MHz crystal goes here.'),
    pin('10', 'XTAL2', 'The other leg of the 16 MHz crystal goes here.'),
    pin('11', 'PD5', 'Digital pin 5 of an Uno, with PWM.'),
    pin('12', 'PD6', 'Digital pin 6 of an Uno, with PWM.'),
    pin('13', 'PD7', 'Digital pin 7 of an Uno.'),
    pin('14', 'PB0', 'Digital pin 8 of an Uno.'),
    pin('15', 'PB1', 'Digital pin 9 of an Uno, with PWM.'),
    pin('16', 'PB2', 'Digital pin 10 of an Uno, with PWM. Also SS for SPI.'),
    pin('17', 'PB3', 'Digital pin 11 of an Uno, with PWM. Also MOSI, SPI data out.'),
    pin('18', 'PB4', 'Digital pin 12 of an Uno. Also MISO, SPI data in.'),
    pin('19', 'PB5', 'Digital pin 13 of an Uno. Also SCK, the SPI clock.'),
    pin('20', 'AVCC', 'Power for the analog inputs. Join it to 5 V, even if you do not use them.'),
    pin('21', 'AREF', 'The voltage analogRead counts as full scale. Leave it empty to use 5 V.'),
    pin('22', 'GND', 'Ground, 0 V. Joined to pin 8 inside.'),
    pin('23', 'PC0', 'Analog input A0 of an Uno.'),
    pin('24', 'PC1', 'Analog input A1 of an Uno.'),
    pin('25', 'PC2', 'Analog input A2 of an Uno.'),
    pin('26', 'PC3', 'Analog input A3 of an Uno.'),
    pin('27', 'PC4', 'Analog input A4 of an Uno. Also SDA, I²C data.'),
    pin('28', 'PC5', 'Analog input A5 of an Uno. Also SCL, the I²C clock.'),
  ],

  // breadboards and wires: these have holes and ends instead of pins
  breadboard: [
    pin('+', '+', 'The long red rail. All its holes are joined, so it carries power along the board. There is one on each side, and the two are not joined.'),
    pin('−', '−', 'The long blue rail. All its holes are joined, and it carries ground along the board. There is one on each side, and the two are not joined.'),
    pin('a–e', 'a–e', 'The five holes of one column on the near half. They are joined to each other and to nothing else.'),
    pin('f–j', 'f–j', 'The five holes of one column on the far half. The middle gap keeps them apart from a–e.'),
  ],
  bbps: [pin('gnd', 'GND', 'Ground, 0 V, shared by both outputs. Wire it to the − rail.'), pin('3v3', '3V3', 'Gives 3.3 V.'), pin('5v', '5V', 'Gives 5 V, for logic chips.')],
  wire: [pin('1', '1', 'One end. Push it into any hole, or join it to any pin.'), pin('2', '2', 'The other end. Whatever it touches is now joined to the first end.')],

  // passives
  resistor: twoEnds(), ceramic: twoEnds(), inductor: twoEnds(), fuse: twoEnds(), ldr: twoEnds(), thermistor: twoEnds(),
  crystal: [pin('p1', '1', 'Goes to one clock pin of the chip. Both legs are the same.'), pin('p2', '2', 'Goes to the other clock pin of the chip.')],
  pot: [
    pin('end1', 'End 1', 'One end of the track inside. Usually goes to +.'),
    pin('wiper', 'Wiper', 'The middle leg. It slides along the track as you turn the knob, so its voltage moves between the two ends.'),
    pin('end2', 'End 2', 'The other end of the track. Usually goes to −.'),
  ],
  capacitor: [pin('neg', '−', 'The shorter leg, on the side with the stripe. It goes towards −.'), pin('pos', '+', 'The longer leg. It goes towards +. A real one can burst if it is connected backwards.')],
  transformer: [
    pin('pri1', 'PRI 1', 'One end of the primary coil, where power goes in.'),
    pin('pri2', 'PRI 2', 'The other end of the primary coil.'),
    pin('sec1', 'SEC 1', 'One end of the secondary coil, where power comes out.'),
    pin('sec2', 'SEC 2', 'The other end of the secondary coil.'),
  ],

  // diodes, LEDs and fuses
  led: [pin('cathode', 'Cathode −', 'The shorter leg, on the flat side of the rim. Current comes out here, so it goes to −.'), pin('anode', 'Anode +', 'The longer leg. Current goes in here, through a resistor.')],
  irled: [pin('cathode', 'Cathode −', 'The shorter leg, on the flat side of the rim. Current comes out here, so it goes to −.'), pin('anode', 'Anode +', 'The longer leg. Current goes in here, through a resistor.')],
  photodiode: [pin('cathode', 'Cathode −', 'The shorter leg. To measure light it goes to +, because this part is used backwards.'), pin('anode', 'Anode +', 'The longer leg. It goes through a resistor to −. The voltage where they meet rises with the light.')],
  rgbled: [
    pin('g', 'G', 'Anode of the green LED. Give it its own resistor.'),
    pin('k', 'K', 'The common cathode, shared by all three colours. It is the longest leg and goes to −.'),
    pin('r', 'R', 'Anode of the red LED. Give it its own resistor.'),
    pin('b', 'B', 'Anode of the blue LED. Give it its own resistor.'),
  ],
  diode, schottky: diode,
  zener: [pin('anode', 'Anode +', 'Goes to − when you use it to hold a voltage steady.'), pin('cathode', 'Cathode −', 'The end with the band. It goes to + through a resistor, and the steady voltage appears here.')],

  // sensors
  pir: between(V5, 'OUT', 'Goes HIGH while something warm is moving, and LOW when all is still.'),
  hcsr501: between(V5, 'OUT', 'Goes HIGH, to 3.3 V, while it sees someone move.'),
  ir: sensor('Goes LOW when something is close, and stays HIGH when nothing is there.'),
  sound: sensor('A voltage that rises as the sound gets louder. Read it on an analog pin.'),
  soil: sensor('A voltage that rises as the soil gets wetter. Read it on an analog pin. Many real modules do the opposite: high when dry, low when wet.'),
  hall: sensor('Goes LOW when a magnet is near, and stays HIGH when there is none.'),
  dht11: between(V35, 'DATA', 'Sends the temperature and humidity on one wire. A bare sensor needs a 10 kΩ resistor from here to VCC. Most modules have it on the board.'),
  ds18b20: [pin('gnd', 'GND', GND), pin('out', 'DQ', 'Sends the temperature on one wire. A real one needs a 4.7 kΩ resistor from here to VDD.'), pin('vcc', 'VDD', V5)],
  mq2: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('do', 'DO', 'Digital output. Goes LOW when there is too much gas.'), pin('ao', 'AO', 'Analog output. Its voltage rises with the amount of gas.')],
  hcsr04: [pin('vcc', 'VCC', V5), pin('trig', 'TRIG', 'Trigger. Make it HIGH for 10 microseconds to send out a click of sound.'), pin('echo', 'ECHO', 'Stays HIGH for as long as the sound takes to come back. Time it with pulseIn.'), pin('gnd', 'GND', GND)],
  bmp280: screen(V33, SDA, SCL),
  rotaryencoder: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('clk', 'CLK', 'The first of two pulse outputs. It changes at every click of the knob.'),
    pin('dt', 'DT', 'The second pulse output. If it changes after CLK the knob turned one way, and if before, the other.'),
    pin('sw', 'SW', 'The push button in the knob. LOW while it is pressed.'),
  ],
  joystick: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('vrx', 'VRX', 'Left and right, as a voltage. Read it on an analog pin. It rests in the middle.'),
    pin('vry', 'VRY', 'Up and down, as a voltage. Read it on an analog pin. It rests in the middle.'),
    pin('sw', 'SW', 'The button under the stick. LOW while it is pressed.'),
  ],
  rfid: [
    pin('vcc', '3.3V', V33), pin('gnd', 'GND', GND),
    pin('sda', 'SDA', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('sck', 'SCK', SCK), pin('mosi', 'MOSI', MOSI), pin('miso', 'MISO', MISO),
    pin('irq', 'IRQ', 'Interrupt, LOW when active. In this editor it goes LOW when a card is close. A real one does that only after a sketch sets it up over SPI.'),
    pin('rst', 'RST', 'Reset. HIGH to run, LOW to switch the reader off.'),
  ],

  // transistors
  npn: [
    pin('e', 'Emitter', 'Current leaves here. It usually goes to −.'),
    pin('b', 'Base', 'The control leg. A small current in here, through about 1 kΩ, turns the transistor on.'),
    pin('c', 'Collector', 'The big current comes in here, from the − side of the motor or lamp.'),
  ],
  pnp: [
    pin('e', 'Emitter', 'Current comes in here. It usually goes to +.'),
    pin('b', 'Base', 'The control leg. Pull it towards − through about 1 kΩ to turn the transistor on.'),
    pin('c', 'Collector', 'The big current leaves here, to the + side of the motor or lamp.'),
  ],
  mosfet: [
    pin('s', 'Source', 'Current leaves here. It goes to −.'),
    pin('g', 'Gate', 'The control leg. A voltage above the source turns it on, and it takes almost no current. Here 2 V is enough. A real 2N7000 needs about 4.5 V, and many big ones need 10 V.'),
    pin('d', 'Drain', 'The big current comes in here, from the − side of the motor or lamp.'),
  ],

  // chips
  timer555: [
    pin('1', 'GND', 'Ground, 0 V.'),
    pin('2', 'TRIG', 'Trigger. When it falls below a third of the supply, the output goes HIGH.'),
    pin('3', 'OUT', 'The output. It drives an LED through a resistor.'),
    pin('4', 'RESET', 'Forces the output LOW when it is LOW. Join it to + when you do not need it.'),
    pin('5', 'CTRL', 'Control voltage, which shifts the switching levels. Usually left empty, or given a 10 nF capacitor to −.'),
    pin('6', 'THRES', 'Threshold. When it rises above two thirds of the supply, the output goes LOW.'),
    pin('7', 'DISCH', 'Discharge. It empties the timing capacitor to − while the output is LOW.'),
    pin('8', 'VCC', 'Power in, 5 V.'),
  ],
  ic14: [
    pin('1', '1', `${GATE_IN} Output on the 7402. Input on the 7404.`),
    pin('2', '2', `${GATE_IN} Input on the 7402. Output on the 7404.`),
    pin('3', '3', `${GATE_OUT} Input on the 7402. Input on the 7404.`),
    pin('4', '4', `${GATE_IN} Output on the 7402. Output on the 7404.`),
    pin('5', '5', `${GATE_IN} Input on the 7402. Input on the 7404.`),
    pin('6', '6', `${GATE_OUT} Input on the 7402. Output on the 7404.`),
    pin('7', 'GND', 'Ground, 0 V. The same on every one of these chips.'),
    pin('8', '8', `${GATE_OUT} Input on the 7402. Output on the 7404.`),
    pin('9', '9', `${GATE_IN} Input on the 7402. Input on the 7404.`),
    pin('10', '10', `${GATE_IN} Output on the 7402. Output on the 7404.`),
    pin('11', '11', `${GATE_OUT} Input on the 7402. Input on the 7404.`),
    pin('12', '12', `${GATE_IN} Input on the 7402. Output on the 7404.`),
    pin('13', '13', `${GATE_IN} Output on the 7402. Input on the 7404.`),
    pin('14', 'VCC', 'Power in, 5 V. The same on every one of these chips.'),
  ],
  ic16: [
    pin('1', 'B', 'Number input worth 2.'),
    pin('2', 'C', 'Number input worth 4.'),
    pin('3', 'LT', 'Lamp test. LOW lights every segment. Leave it HIGH.'),
    pin('4', 'BI/RBO', 'Blanking. LOW turns every segment off. Leave it HIGH.'),
    pin('5', 'RBI', 'LOW hides a zero, for the empty places in front of a number. Leave it HIGH.'),
    pin('6', 'D', 'Number input worth 8.'),
    pin('7', 'A', 'Number input worth 1.'),
    pin('8', 'GND', 'Ground, 0 V.'),
    ...['e', 'd', 'c', 'b', 'a', 'g', 'f'].map((s, i) => pin(String(9 + i), s, `Output for segment ${s.toUpperCase()}. It goes LOW to light it. Use a resistor.`)),
    pin('16', 'VCC', 'Power in, 5 V.'),
  ],
  dff7474: [
    pin('1', '1CLR', 'Clear for bit 1. LOW sets Q to 0. Leave it HIGH.'),
    pin('2', '1D', 'Data for bit 1: the value to remember.'),
    pin('3', '1CLK', 'Clock for bit 1. The moment it goes from LOW to HIGH, D is stored.'),
    pin('4', '1PRE', 'Preset for bit 1. LOW sets Q to 1. Leave it HIGH.'),
    pin('5', '1Q', 'Bit 1, as it was stored.'),
    pin('6', '1Q̄', 'Bit 1 turned round: LOW when Q is HIGH.'),
    pin('7', 'GND', 'Ground, 0 V.'),
    pin('8', '2Q̄', 'Bit 2 turned round: LOW when Q is HIGH.'),
    pin('9', '2Q', 'Bit 2, as it was stored.'),
    pin('10', '2PRE', 'Preset for bit 2. LOW sets Q to 1. Leave it HIGH.'),
    pin('11', '2CLK', 'Clock for bit 2. The moment it goes from LOW to HIGH, D is stored.'),
    pin('12', '2D', 'Data for bit 2: the value to remember.'),
    pin('13', '2CLR', 'Clear for bit 2. LOW sets Q to 0. Leave it HIGH.'),
    pin('14', 'VCC', 'Power in, 5 V.'),
  ],
  adder7483: [
    pin('1', 'S2', 'Answer bit worth 2.'), pin('2', 'B2', 'Second number, bit worth 2.'), pin('3', 'A2', 'First number, bit worth 2.'),
    pin('4', 'S1', 'Answer bit worth 1.'), pin('5', 'A1', 'First number, bit worth 1.'), pin('6', 'B1', 'Second number, bit worth 1.'),
    pin('7', 'C0', 'Carry in from another adder. Join it to GND if there is none.'), pin('8', 'GND', 'Ground, 0 V.'),
    pin('9', 'C4', 'Carry out, worth 16. HIGH when the answer is over 15.'), pin('10', 'S4', 'Answer bit worth 8.'),
    pin('11', 'B4', 'Second number, bit worth 8.'), pin('12', 'A4', 'First number, bit worth 8.'), pin('13', 'S3', 'Answer bit worth 4.'),
    pin('14', 'A3', 'First number, bit worth 4.'), pin('15', 'B3', 'Second number, bit worth 4.'), pin('16', 'VCC', 'Power in, 5 V.'),
  ],
  l293d: [
    pin('1', '1,2EN', 'Turns outputs 1 and 2 on when HIGH. Use PWM here to set the speed of motor 1.'),
    pin('2', '1A', 'Input 1. Output 1 copies it.'), pin('3', '1Y', 'Output 1, to one lead of motor 1.'),
    pin('4', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'), pin('5', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'),
    pin('6', '2Y', 'Output 2, to the other lead of motor 1.'), pin('7', '2A', 'Input 2. Output 2 copies it.'),
    pin('8', 'VCC2', 'Power for the motors. It can be higher than 5 V.'),
    pin('9', '3,4EN', 'Turns outputs 3 and 4 on when HIGH. Use PWM here to set the speed of motor 2.'),
    pin('10', '3A', 'Input 3. Output 3 copies it.'), pin('11', '3Y', 'Output 3, to one lead of motor 2.'),
    pin('12', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'), pin('13', 'GND', 'Ground, 0 V. The four GND pins also carry heat away.'),
    pin('14', '4Y', 'Output 4, to the other lead of motor 2.'), pin('15', '4A', 'Input 4. Output 4 copies it.'),
    pin('16', 'VCC1', 'Power for the chip itself, 5 V.'),
  ],
  lm358: [
    pin('1', 'OUT1', 'Output of amplifier 1.'),
    pin('2', 'IN1−', 'Inverting input of amplifier 1. When it is the higher one, the output falls.'),
    pin('3', 'IN1+', 'Non-inverting input of amplifier 1. When it is the higher one, the output rises.'),
    pin('4', 'V−', 'Ground, 0 V.'),
    pin('5', 'IN2+', 'Non-inverting input of amplifier 2. When it is the higher one, the output rises.'),
    pin('6', 'IN2−', 'Inverting input of amplifier 2. When it is the higher one, the output falls.'),
    pin('7', 'OUT2', 'Output of amplifier 2.'),
    pin('8', 'V+', 'Power in, for both amplifiers.'),
  ],

  // displays
  sevenseg: [
    segment('e', SEG_AT.e), segment('d', SEG_AT.d), pin('com', 'COM', COM), segment('c', SEG_AT.c), pin('dp', 'DP', DOT),
    segment('b', SEG_AT.b), segment('a', SEG_AT.a), pin('com2', 'COM', COM2), segment('f', SEG_AT.f), segment('g', SEG_AT.g),
  ],
  seg4: [
    ...range(4, i => pin(`d${i}`, `D${i}`, `Turns on digit ${i}, counting from the left. Pull it LOW to light that digit.`)),
    ...Object.keys(SEG_AT).map(s => segment(s, SEG_AT[s])), pin('dp', 'DP', DOT),
  ],
  matrix8x8: [
    ...range(8, i => pin(`r${i}`, `R${i}`, `Row ${i}. Drive it HIGH, through a resistor, to choose this row.`)),
    ...range(8, i => pin(`c${i}`, `C${i}`, `Column ${i}. Pull it LOW to light the dot where it meets a HIGH row.`)),
  ],
  lcd1602: screen(V5, SDA, SCL), lcd2004: screen(V5, SDA, SCL), oled096: screen(V35, SDA, SCL), oled130: screen(V35, SDA, SCL),
  tft24: screen(V35, NODATA, NOCLOCK), tft35: screen(V35, NODATA, NOCLOCK), nokia5110: screen(V33, NODATA, NOCLOCK), epaper: screen(V33, NODATA, NOCLOCK),

  // switches and inputs
  switch: [
    pin('left', 'Left', 'Joined to the middle leg when the switch is slid to the left.'),
    pin('common', 'Common', 'The middle leg. It is always joined to one of the two outer legs.'),
    pin('right', 'Right', 'Joined to the middle leg when the switch is slid to the right.'),
  ],
  toggle: [
    pin('left', 'Left', 'Joined to the middle leg when the lever is on the left contact.'),
    pin('common', 'Common', 'The middle leg. It is always joined to one of the two outer legs.'),
    pin('right', 'Right', 'Joined to the middle leg when the lever is on the right contact.'),
  ],
  rotary: [
    pin('1', '1', 'Joined to COM in position 1.'), pin('2', '2', 'Joined to COM in position 2.'),
    pin('common', 'COM', 'The common pin. The knob joins it to one of the four others.'),
    pin('3', '3', 'Joined to COM in position 3.'), pin('4', '4', 'Joined to COM in position 4.'),
  ],
  dipswitch: dip(4), dipswitch8: dip(8),
  pushbutton: [
    pin('1a', '1A', 'Side 1. Always joined to 1B.'), pin('1b', '1B', 'Side 1 again. Always joined to 1A.'),
    pin('2a', '2A', 'Side 2. Joined to side 1 only while you press.'), pin('2b', '2B', 'Side 2 again. Always joined to 2A.'),
  ],
  captouch: sensor('Goes HIGH while a finger touches the pad.'),
  keypad44: [
    ...range(4, i => pin(`r${i}`, `R${i}`, `Row ${i} of the keys, counting from the top.`)),
    ...range(4, i => pin(`c${i}`, `C${i}`, `Column ${i} of the keys, counting from the left.`)),
  ],

  // motors and outputs
  motor: coil('Current in here makes it turn anticlockwise, seen from above.', 'Current in here makes it turn the other way.'),
  servo: [pin('gnd', 'GND', 'The brown lead. Ground, 0 V.'), pin('vcc', 'VCC', 'The red lead. Power in, 5 V.'), pin('sig', 'SIG', 'The orange lead. Pulses from a board pin tell it which angle to turn to.')],
  stepper: [
    pin('common', 'COM', 'The red lead, shared by the four coils. It goes to +.'),
    ...['A', 'B', 'C', 'D'].map(c => pin(c.toLowerCase(), c, `Coil ${c}. Pull it LOW through the driver to power this coil.`)),
  ],
  bldc: ['A', 'B', 'C'].map(c => pin(c.toLowerCase(), c, `Phase ${c}. A speed controller powers the three phases in turn. Swapping any two leads reverses the motor.`)),
  vibmotor: coil('Goes to +.', 'Goes to −, through a transistor if a board controls it.'),
  solenoid: coil('Goes to +. Put the banded end of a protection diode here too.', 'Goes to −, through a transistor if a board controls it.'),
  buzzer: [pin('neg', '−', 'The shorter leg. It goes to GND.'), pin('pos', '+', 'The longer leg. It goes to a board pin that plays notes with tone. Steady power makes no sound.')],
  abuzzer: [pin('neg', '−', 'The shorter leg. It goes to GND.'), pin('pos', '+', 'The longer leg. It beeps as soon as this leg gets power.')],
  relay: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('in', 'IN', 'The control pin. HIGH switches the relay over.'),
    pin('com', 'COM', 'The moving contact of the switch.'),
    pin('no', 'NO', 'Normally open. Joined to COM only while IN is HIGH.'),
    pin('nc', 'NC', 'Normally closed. Joined to COM while the relay is at rest.'),
  ],
  neopixel: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('din', 'DIN', 'Data in. The colours for all the lights come in on this one wire.')],
  l298n: [
    pin('vcc', 'VCC', 'Power for the motors, often 9 to 12 V.'), pin('gnd', 'GND', GND),
    pin('ena', 'ENA', 'Turns motor A on when HIGH. Use PWM here to set its speed.'),
    pin('in1', 'IN1', 'Sets the direction of motor A, together with IN2. OUT1 copies it.'),
    pin('in2', 'IN2', 'Sets the direction of motor A, together with IN1. OUT2 copies it.'),
    pin('enb', 'ENB', 'Turns motor B on when HIGH. Use PWM here to set its speed.'),
    pin('in3', 'IN3', 'Sets the direction of motor B, together with IN4. OUT3 copies it.'),
    pin('in4', 'IN4', 'Sets the direction of motor B, together with IN3. OUT4 copies it.'),
    pin('out1', 'OUT1', 'To one lead of motor A.'), pin('out2', 'OUT2', 'To the other lead of motor A.'),
    pin('out3', 'OUT3', 'To one lead of motor B.'), pin('out4', 'OUT4', 'To the other lead of motor B.'),
  ],

  // power
  battery: coil('The red lead, 9 V above the black one. Current comes out here.', 'The black lead, the 0 V of your circuit. Current comes back here.'),
  aabattery: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3 V above the black one. Current comes out here.')],
  usbpower: [pin('neg', '−', 'Ground, 0 V. Current comes back here.'), pin('pos', '+', 'Gives a steady 5 V. Current comes out here.')],
  supply: coil('The red post. Gives the voltage you set.', 'The black post, 0 V. Current comes back here.'),
  isource: coil('The current you set comes out here.', 'The current comes back here.'),
  barreljack: [pin('sleeve', 'Sleeve', 'The outer ring of the plug. It is −.'), pin('center', 'Centre', 'The pin in the middle of the plug. It is +.')],
  regulator: [
    pin('in', 'IN', 'The higher voltage goes in here: 7 V or more, for example a 9 V battery.'),
    pin('gnd', 'GND', 'Ground, shared by the input and the output.'),
    pin('out', 'OUT', 'Gives a steady 5 V.'),
  ],
  lm317: [
    pin('adj', 'ADJ', 'Adjust. In this editor, join it to − and pick the voltage. A real one needs two resistors: one from OUT to here, and one from here to −.'),
    pin('out', 'OUT', 'Gives the voltage you chose. The metal tab is joined to it.'),
    pin('in', 'IN', 'The higher voltage goes in here. It must be 2 to 3 V above the output.'),
  ],

  // communication and storage
  hc05: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('txd', 'TXD', 'Data out. It goes to the RX pin of the board.'),
    pin('rxd', 'RXD', 'Data in. It comes from the TX pin of the board. A real one takes only 3.3 V here.'),
    pin('state', 'STATE', 'Goes HIGH while a phone is paired.'),
    pin('en', 'EN', 'Hold it HIGH while it gets power to change its settings. Otherwise leave it empty.'),
  ],
  nrf24: [
    pin('gnd', 'GND', GND), pin('vcc', 'VCC', V33),
    pin('ce', 'CE', 'HIGH makes the radio send or listen.'),
    pin('csn', 'CSN', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('sck', 'SCK', SCK), pin('mosi', 'MOSI', MOSI), pin('miso', 'MISO', MISO),
    pin('irq', 'IRQ', 'Interrupt. It rests HIGH and goes LOW for an event, such as a message that arrived. In this editor it is LOW while the radio is linked.'),
  ],
  ds3231: [
    pin('32k', '32K', 'A steady 32,768 pulses a second, for other chips. Usually left empty.'),
    pin('sqw', 'SQW', 'A pulse every second, or an alarm signal. Usually left empty.'),
    pin('scl', 'SCL', SCL), pin('sda', 'SDA', SDA), pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND),
  ],
  microsd: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('cs', 'CS', 'Chip select. The board pulls it LOW to talk to this module.'),
    pin('mosi', 'MOSI', MOSI), pin('clk', 'CLK', SCK), pin('miso', 'MISO', MISO),
  ],
  // ---- everyday parts (more-parts.js)
  coincell: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3 V above the black one. Current comes out here.')],
  lipo: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 3.7 V above the black one. Current comes out here.')],
  aa4: [pin('neg', '−', 'The black lead, the 0 V of your circuit. Current comes back here.'), pin('pos', '+', 'The red lead, about 6 V above the black one. Current comes out here.')],
  buck: [pin('inp', 'IN+', 'The + of your battery or supply. It must be about 1.2 V higher than the output.'), pin('inn', 'IN−', 'The − of your battery or supply.'), pin('outn', 'OUT−', 'Ground, 0 V, for your circuit. It is joined to IN− inside.'), pin('outp', 'OUT+', 'The lower voltage that you set comes out here.')],
  trimpot: [pin('end1', '1', 'One end of the resistor inside. Wire it to +.'), pin('wiper', 'Wiper', 'The middle leg. Its voltage moves between those of the two ends as you turn the screw.'), pin('end2', '3', 'The other end of the resistor inside. Wire it to −.')],
  slidepot: [pin('end1', '1', 'One end of the resistor inside. Wire it to +.'), pin('wiper', 'Wiper', 'The middle leg. Its voltage moves between those of the two ends as you move the slider.'), pin('end2', '3', 'The other end of the resistor inside. Wire it to −.')],
  bulb: twoEnds(),
  tilt: twoEnds(),
  reed: twoEnds(),
  flex: twoEnds(),
  fsr: twoEnds(),
  bargraph: range(20, i => pin(String(i), i <= 10 ? `A${i}` : `K${21 - i}`, i <= 10 ? `The + side of bar ${i}. Current goes in here.` : `The − side of bar ${21 - i}. Current comes out here.`)),
  bridge: [pin('pos', '+', 'The + of the output, whichever way round the input is.'), pin('ac1', '~', 'One side of the input. The two ~ legs can be swapped.'), pin('ac2', '~', 'The other side of the input.'), pin('neg', '−', 'The − of the output.')],
  tmp36: [pin('vcc', '+V', V35), pin('out', 'OUT', 'Its voltage follows the temperature: 0.5 V at 0 °C, and 0.01 V more for each degree. Wire it to an analog pin.'), pin('gnd', 'GND', GND)],
  dht22: between(V35, 'DATA', 'Sends the temperature and the humidity to a board pin. Read it with the DHT library.'),
  flame: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('do', 'DO', 'Goes LOW when a flame is found, and is HIGH the rest of the time.'), pin('ao', 'AO', 'Its voltage falls as the flame comes closer. Wire it to an analog pin.')],
  water: [pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND), pin('out', 'SIG', 'Its voltage rises with the water. Wire it to an analog pin.')],
  limit: [pin('com', 'COM', 'The common leg. It is joined to NC at rest, and to NO while the lever is pressed.'), pin('no', 'NO', 'Normally open. Joined to COM only while the lever is pressed.'), pin('nc', 'NC', 'Normally closed. Joined to COM until the lever is pressed.')],
  tip120: [pin('b', 'Base', 'The control leg. A small current in here turns it on. Give it a 1 kΩ resistor.'), pin('c', 'Collector', 'The current you switch goes in here. Wire it to the − side of the load.'), pin('e', 'Emitter', 'The current comes out here. Wire it to −.')],
  optocoupler: [pin('1', 'Anode', 'The + side of the LED inside. Give it a 330 Ω resistor.'), pin('2', 'Cathode', 'The − side of the LED inside.'), pin('3', 'Emitter', 'The output switch: current comes out here.'), pin('4', 'Collector', 'The output switch: current goes in here while the LED inside is lit.')],
  uln2003: range(16, i => (i <= 7 ? pin(String(i), `IN${i}`, `Input ${i}. Make it HIGH to turn on output ${i}, across from it on pin ${17 - i}.`) : i === 8 ? pin('8', 'GND', GND) : i === 9 ? pin('9', 'COM', 'Wire it to the + of the motor or relay. It catches the voltage kick when a coil is switched off.') : pin(String(i), `OUT${17 - i}`, `Output ${17 - i}. Pulls to GND while input ${17 - i} is HIGH. Wire it to the − side of the load.`))),
  shift595: [
    ...[...'BCDEFGH'].map((c, i) => pin(String(i + 1), `Q${c}`, `Output ${i + 1}. It shows bit ${i + 1} of what you sent, once the latch goes HIGH.`)),
    pin('8', 'GND', GND), pin('9', 'QH′', 'Passes the bits on. Wire it to SER of the next 595 to chain them.'),
    pin('10', 'SRCLR', 'Clear. LOW forgets everything, so wire it to 5 V.'), pin('11', 'SRCLK', 'Shift clock. Each time it goes HIGH, one bit is taken in from SER.'),
    pin('12', 'RCLK', 'Latch. When it goes HIGH, the 8 bits you sent appear on the outputs.'), pin('13', 'OE', 'Output enable. LOW turns the outputs on, so wire it to GND.'),
    pin('14', 'SER', 'Data in. Put the next bit here before the clock goes HIGH.'), pin('15', 'QA', 'Output 0. It shows bit 0 of what you sent, once the latch goes HIGH.'), pin('16', 'VCC', V5),
  ],
  counter4017: [[1, 5], [2, 1], [3, 0], [4, 2], [5, 6], [6, 7], [7, 3], [8], [9, 8], [10, 4], [11, 9], [12], [13], [14], [15], [16]].map(([i, q]) => (q !== undefined ? pin(String(i), `Q${q}`, `Goes HIGH when the count is ${q}.`) : {
    8: pin('8', 'GND', GND), 12: pin('12', 'CO', 'Carry out. HIGH for counts 0 to 4. Wire it to CLK of the next 4017 to count tens.'), 13: pin('13', 'EN', 'Stops the counting while it is HIGH. Wire it to GND to count.'),
    14: pin('14', 'CLK', 'Clock. Each time it goes HIGH, the next output turns on.'), 15: pin('15', 'RESET', 'HIGH goes back to Q0. Wire it to GND, or to an output to count to a smaller number.'), 16: pin('16', 'VDD', 'Power in, 3 to 15 V.'),
  }[i])),
  speaker: coil('The + side. Wire it through a 100 Ω resistor to a board pin.', 'The − side. Wire it to GND.'),
  fan: coil('The red lead. Wire it to +.', 'The black lead. Wire it to −, or to the transistor that switches the fan.'),
  pump: coil('The red lead. Wire it to +.', 'The black lead. Wire it to −, or to the transistor that switches the pump.'),
  voltmeter: coil('The red lead. Put it on the + side of what you measure.', 'The black lead. Put it on the − side of what you measure.'),
  ammeter: coil('The red lead. The current goes in here.', 'The black lead. The current comes out here.'),
  solar: [pin('neg', '-', 'The black lead. It goes towards the - side of the circuit.'), pin('pos', '+', 'The red lead. It is the + output, making up to 5.5 V in bright light.')],
  boost: [
    pin('inp', 'IN+', 'Power in from the lower supply, 2 to 24 V.'),
    pin('inn', 'IN-', 'The - side of the input supply. Joined to OUT- on the module.'),
    pin('outn', 'OUT-', 'The - side of the higher output. Joined to IN- on the module.'),
    pin('outp', 'OUT+', 'The + output. Set it higher than the input with the small screw.'),
  ],
  rain: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. HIGH when the plate is dry, and LOW when rain passes the level you set.'),
    pin('ao', 'AO', 'Analog output. About VCC when dry and lower as the plate gets wetter.'),
  ],
  irreceiver: [
    pin('out', 'OUT', 'Signal output. It rests HIGH and goes LOW while a 38 kHz infrared signal is received.'),
    pin('gnd', 'GND', GND),
    pin('vcc', 'VCC', 'Power in, 2.7 to 5.5 V. Connect it to 5 V.'),
  ],
  adxl335: [
    pin('vcc', 'VCC', V35),
    pin('x', 'X', 'Analog output for the X axis. About 1.65 V at 0 g, and about 0.33 V higher for each extra g.'),
    pin('y', 'Y', 'Analog output for the Y axis. About 1.65 V at 0 g, and about 0.33 V higher for each extra g.'),
    pin('z', 'Z', 'Analog output for the Z axis. About 1.65 V at 0 g and about 1.98 V when lying flat, facing up.'),
    pin('gnd', 'GND', GND),
    pin('st', 'ST', 'Self-test. Leave it empty for normal use.'),
  ],
  bme280: [pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND), pin('sda', 'SDA', SDA), pin('scl', 'SCL', SCL)],
  mq135: [
    pin('vcc', 'VCC', 'Power in. It needs 5 V; the heater draws about 150 mA.'),
    pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. HIGH when the air is clean and LOW past the level set by the small screw.'),
    pin('ao', 'AO', 'Analog output. Rises from about 0 V in clean air towards VCC as the air gets more polluted.'),
  ],
  turbidity: [
    pin('vcc', 'VCC', 'Power in. Connect it to 5 V.'),
    pin('gnd', 'GND', GND),
    pin('sig', 'SIG', 'Analog output. About 4.2 V in clear water, falling to about 2.5 V when the water is very cloudy.'),
  ],
  ph: [
    pin('to', 'TO', 'Temperature output from the board\'s thermistor, about half the supply voltage at room temperature.'),
    pin('do', 'DO', 'Digital limit output. It is about 3.3 V normally and goes LOW when the pH passes the alarm level.'),
    pin('po', 'PO', 'Analog pH output. About 2.5 V at pH 7, rising about 0.18 V for each step more acidic and falling for alkali.'),
    pin('gnd', 'GND', 'Ground. Join it to the - side of the supply.'),
    pin('gnd2', 'GND', 'Second ground pin, joined to the other GND on the board.'),
    pin('vcc', 'VCC', 'Power in. Connect it to 5 V.'),
  ],
  mpu6050: [
    pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND), pin('scl', 'SCL', SCL), pin('sda', 'SDA', SDA),
    pin('xda', 'XDA', 'Auxiliary I2C data for a second sensor. Leave it empty in most projects.'),
    pin('xcl', 'XCL', 'Auxiliary I2C clock for a second sensor. Leave it empty in most projects.'),
    pin('ad0', 'AD0', 'I2C address select. LOW or empty gives address 0x68; HIGH gives 0x69.'),
    pin('int', 'INT', 'Interrupt output. It can go LOW when a new reading is ready; optional.'),
  ],
  acs712: [
    pin('ip1', 'IP+', 'One end of the current path. Wire IP+ and IP- in series with the load; current from IP+ to IP- reads as positive.'),
    pin('ip2', 'IP-', 'The other end of the current path. Real boards use screw terminals for IP+ and IP-.'),
    pin('vcc', 'VCC', V5),
    pin('out', 'OUT', 'Analog output. About half the supply at 0 A, changing by 0.1 V per amp (100 mV per amp).'),
    pin('gnd', 'GND', GND),
  ],
  gps: [
    pin('vcc', 'VCC', 'Power in, 3.3 to 5 V. About 45 mA while it searches for satellites.'),
    pin('rx', 'RX', 'Serial data into the GPS from the board. Use a 1 kΩ/2 kΩ divider from a 5 V board; 3.3 V logic.'),
    pin('tx', 'TX', 'Serial data from the GPS to the board at 9600 baud. Connect it to a board RX pin.'),
    pin('gnd', 'GND', GND),
  ],
  laser: [
    pin('s', 'S', 'Laser supply and signal. Apply 5 V between S and - to turn the beam on; it draws about 35 mA.'),
    pin('nc', 'NC', 'Middle pin. It is not connected on most KY-008 boards; leave it empty.'),
    pin('gnd', 'GND', 'Ground. Connect it to the - side of the supply.'),
  ],
  lm35: [
    pin('vcc', 'VCC', 'Power in, 4 to 30 V. Connect it to 5 V.'),
    pin('out', 'OUT', 'Analog output: 10 mV per °C above 0 °C, so 25 °C gives 0.25 V.'),
    pin('gnd', 'GND', GND),
  ],
  lm393: [
    pin('1', 'OUT1', 'Open-collector output of comparator 1. Add a pull-up resistor to VCC so it can go HIGH.'),
    pin('2', 'IN1−', 'Inverting input of comparator 1. The output goes LOW when this pin is higher than IN1+.'),
    pin('3', 'IN1+', 'Non-inverting input of comparator 1.'),
    pin('4', 'GND', 'Ground, 0 V.'),
    pin('5', 'IN2+', 'Non-inverting input of comparator 2.'),
    pin('6', 'IN2−', 'Inverting input of comparator 2. The output goes LOW when this pin is higher than IN2+.'),
    pin('7', 'OUT2', 'Open-collector output of comparator 2. Add a pull-up resistor to VCC so it can go HIGH.'),
    pin('8', 'VCC', 'Power in, 2 to 32 V.'),
  ],
  mhz19: [
    pin('vin', 'VIN', 'Power in, 4.5 to 5.5 V. Connect it to 5 V; the lamp draws short 150 mA pulses.'),
    pin('gnd', 'GND', GND),
    pin('tx', 'TX', 'Serial data out at 9600 baud, 3.3 V logic. Connect it to a board RX pin.'),
    pin('rx', 'RX', 'Serial data in at 9600 baud, 3.3 V logic. Connect it to a board TX pin.'),
    pin('pwm', 'PWM', 'PWM output whose high time follows the CO₂ level. Optional.'),
    pin('hd', 'HD', 'Zero-point calibration. Hold it LOW for 7 seconds in fresh outdoor air to calibrate; otherwise leave it empty.'),
    pin('vo', 'VO', 'Analog output: about 0.4 V near 400 ppm, rising to about 2.0 V near 5000 ppm.'),
  ],
  pulse: [
    pin('vcc', 'VCC', 'Power in, 3 to 5 V. Connect it to 5 V.'),
    pin('gnd', 'GND', GND),
    pin('sig', 'SIG', 'Analog signal output. It rests near half the supply voltage and pulses a little with each heartbeat.'),
  ],
  tcs34725: [
    pin('vcc', 'VCC', V35), pin('gnd', 'GND', GND), pin('sda', 'SDA', SDA), pin('scl', 'SCL', SCL),
    pin('int', 'INT', 'Interrupt output, open drain and active low. It can signal when light passes a threshold; optional.'),
    pin('led', 'LED', 'White LED control. The board pulls it high so the LED is on; tie it to GND to turn the LED off.'),
  ],
  tds: [
    pin('vcc', 'VCC', 'Power in, 3.3 to 5.5 V. Connect it to 5 V.'),
    pin('gnd', 'GND', GND),
    pin('sig', 'SIG', 'Analog output from 0 to about 2.3 V, rising with total dissolved solids.'),
  ],
  vibration: [
    pin('vcc', 'VCC', 'Power in, 3.3 to 5 V. Connect it to 5 V.'),
    pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. LOW when still and HIGH when vibration passes the level set by the small screw.'),
  ],
  carchassis: [
    pin('lp', 'L+', 'Plus of the two left motors. Connect it to OUT1 of a motor driver.'),
    pin('ln', 'L-', 'Minus of the two left motors. Connect it to OUT2 of a motor driver.'),
    pin('rp', 'R+', 'Plus of the two right motors. Connect it to OUT3 of a motor driver.'),
    pin('rn', 'R-', 'Minus of the two right motors. Connect it to OUT4 of a motor driver.'),
  ],
  droneframe: [
    pin('pos', '+', 'Power in from a 2S to 4S LiPo battery, 7 to 17 V.'),
    pin('neg', '-', 'Ground. Share it with the flight controller.'),
    pin('m1', '1', 'Signal for motor 1, rear left. 0 V stops it and 5 V is full throttle.'),
    pin('m2', '2', 'Signal for motor 2, rear right.'),
    pin('m3', '3', 'Signal for motor 3, front right.'),
    pin('m4', '4', 'Signal for motor 4, front left.'),
  ],
  dronemotor: [
    pin('sig', 'SIG', 'Control signal. 0 V stops the motor and 5 V is full throttle.'),
    pin('pos', '+', 'Power in from a 7 to 17 V battery or ESC supply.'),
    pin('neg', '-', 'Ground return for the motor and ESC.'),
  ],
  flightcontroller: [
    pin('vcc', 'VCC', 'Power in, 5 to 26 V. An onboard regulator makes 5 V for the board.'),
    pin('gnd', 'GND', GND),
    pin('sda', 'SDA', 'I²C data for a compass, GPS or other sensor. Optional.'),
    pin('scl', 'SCL', 'I²C clock for a compass, GPS or other sensor. Optional.'),
    pin('m1', 'M1', 'Motor 1 control output, 0 to 5 V. Connect it to a Drone Motor + ESC SIG pin.'),
    pin('m2', 'M2', 'Motor 2 control output, 0 to 5 V.'),
    pin('m3', 'M3', 'Motor 3 control output, 0 to 5 V.'),
    pin('m4', 'M4', 'Motor 4 control output, 0 to 5 V.'),
  ],
  gearmotor: [
    pin('pos', '+', 'Motor + terminal. Positive current makes the wheel spin forward.'),
    pin('neg', '-', 'Motor - terminal. Swap the two leads to reverse the motor.'),
  ],
  linefinder: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('do', 'DO', 'Digital output. LOW on a white surface and HIGH over a black line. Some boards are the other way round.'),
    pin('ao', 'AO', 'Analog output. Low on white and high on black.'),
  ],
  rcreceiver: [
    pin('vcc', 'VCC', V5), pin('gnd', 'GND', GND),
    pin('ch1', 'CH1', 'Channel 1 output, 0 to 5 V. 0 V is stick low and 5 V is stick high.'),
    pin('ch2', 'CH2', 'Channel 2 output, 0 to 5 V.'),
    pin('ch3', 'CH3', 'Channel 3 output, 0 to 5 V.'),
    pin('ch4', 'CH4', 'Channel 4 output, 0 to 5 V.'),
  ],
  sht31: [
    pin("vcc", "VCC", "Power in, 2.4 to 5.5 V. Connect it to 5 V or 3.3 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  bh1750: [
    pin("vcc", "VCC", "Power in, 3 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("scl", "SCL", SCL),
    pin("sda", "SDA", SDA),
    pin("addr", "ADDR", "I2C address select. Leave it empty for address 0x23, or wire it to VCC for 0x5C."),
  ],
  vl53l0x: [
    pin("vcc", "VCC", "Power in, 2.8 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("xshut", "XSHUT", "Shutdown pin. Pull it LOW to put the sensor to sleep, or leave it empty for normal use."),
    pin("gpio", "GPIO", "Interrupt output. It goes LOW when a new distance reading is ready; optional."),
  ],
  max30102: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, open drain and active low. It signals when a sample is ready; optional."),
  ],
  mlx90614: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  sgp30: [
    pin("vcc", "VCC", "Power in, 1.8 to 5 V through the breakout regulator. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  hmc5883l: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("scl", "SCL", SCL),
    pin("sda", "SDA", SDA),
    pin("drdy", "DRDY", "Data-ready output. It pulses when a new measurement is ready; optional."),
  ],
  apds9960: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, active low. It signals a gesture or proximity event; optional."),
  ],
  mq3: [
    pin("vcc", "VCC", "Power in, 5 V. The heater takes about 150 mA, so use the 5 V rail."),
    pin("gnd", "GND", GND),
    pin("do", "DO", "Digital output. LOW when alcohol vapour passes the level set by the trimmer."),
    pin("ao", "AO", "Analog output. Rises from about 0.4 V in clean air towards VCC as alcohol rises."),
  ],
  mq7: [
    pin("vcc", "VCC", "Power in, 5 V. The heater takes about 160 mA."),
    pin("gnd", "GND", GND),
    pin("do", "DO", "Digital output. LOW when carbon monoxide passes the level set by the trimmer."),
    pin("ao", "AO", "Analog output. Rises from about 0.3 V in clean air towards VCC as CO rises."),
  ],
  uv: [
    pin("vcc", "VCC", "Power in, 2.7 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("out", "OUT", "Analog output. About 0.1 V in darkness and roughly 0.1 V per UV index step."),
  ],
  dust: [
    pin("vled", "V-LED", "LED power in. Real boards feed this pin through a 150 Ω resistor from 5 V."),
    pin("ledg", "LED-GND", "LED ground. Join it to GND with the other ground pin."),
    pin("led", "LED", "LED drive pin. Pulse it LOW for 0.32 ms to turn the internal LED on."),
    pin("gnd", "GND", "Sensor ground, 0 V."),
    pin("out", "OUT", "Analog output. About 0.6 V in clean air, rising with dust concentration."),
    pin("vcc", "VCC", "Power in, 5 V. The sensor draws about 20 mA."),
  ],
  ina219: [
    pin("vcc", "VCC", "Power in, 3 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("inp", "IN+", "Current input (+ side). Connect it towards the positive supply."),
    pin("inn", "IN−", "Current output (− side). Connect it towards the load."),
  ],
  voltagesensor: [
    pin("vcc", "VCC", "Input for the voltage being measured, 0 to 25 V (positive side)."),
    pin("gnd", "GND", "Input ground (negative side)."),
    pin("sig", "SIG", "Divided output. It is one fifth of the input voltage, from 0 to 5 V."),
    pin("gnd2", "GND", "The same ground, brought out beside SIG for the measuring board."),
  ],
  hx711: [
    pin("vcc", "VCC", "Power in, 2.7 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("dt", "DT", "Data output. The board clocks the 24-bit reading out on this pin."),
    pin("sck", "SCK", "Clock input. Pulse it to read the next bit from DT."),
  ],
  soilcap: [
    pin("vcc", "VCC", "Power in, 3.3 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("out", "OUT", "Analog output. About 2.6 V in dry air and 1.2 V in very wet soil."),
  ],
  waterflow: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sig", "SIG", "Flow output. In this editor a DC voltage from 0 to 5 V for 0 to 30 L/min; a real YF-S201 pulses at about 7.5 Hz per L/min."),
  ],
  amg8833: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, active low. It can signal when a pixel leaves its temperature window; optional."),
  ],
  varistor: [
    pin("p1", "1", "One end. Varistors work either way round."),
    pin("p2", "2", "The other end."),
  ],
  ferritebead: [
    pin("p1", "1", "One end. Works either way round."),
    pin("p2", "2", "The other end."),
  ],
  tvs: [
    pin("anode", "A (+)", "Anode, the unbanded end. Connect it to −."),
    pin("cathode", "K (−)", "Cathode, the banded end. Connect it to +; it clamps spikes above about 15 V."),
  ],
  led1w: [
    pin("anode", "A (+)", "Anode (+), the red lead. Current enters here."),
    pin("cathode", "K (−)", "Cathode (−), the black lead. Current leaves here."),
  ],
  bicolorled: [
    pin("r", "R", "Red anode (+). Light it through a resistor for red."),
    pin("k", "K", "Common cathode (−). Connect it to GND."),
    pin("g", "G", "Green anode (+). Light it through a resistor for green; light both to mix amber."),
  ],
  irfz44n: [
    pin("g", "G", "Gate. Switches on at about 2 V above the source here; a real one needs about 10 V for full current."),
    pin("d", "D", "Drain. Connect it to the − side of the load."),
    pin("s", "S", "Source. Connect it to GND."),
  ],
  irf9540: [
    pin("g", "G", "Gate. Switches on at about 2 V below the source here; a real one needs about 10 V for full current."),
    pin("d", "D", "Drain. Connect it to the + side of the load."),
    pin("s", "S", "Source. Connect it to the positive supply."),
  ],
  tip31: [
    pin("b", "B", "Base. Feed a small current here through a 220 Ω to 1 kΩ resistor."),
    pin("c", "C", "Collector. Connect it to the − side of the load."),
    pin("e", "E", "Emitter. Connect it to GND."),
  ],
  lm741: [
    pin("1", "1", "Offset null. Leave it empty in most circuits."),
    pin("2", "2", "Inverting input (−)."),
    pin("3", "3", "Non-inverting input (+)."),
    pin("4", "4", "V−, negative supply or GND."),
    pin("5", "5", "Offset null. Leave it empty in most circuits."),
    pin("6", "6", "Output."),
    pin("7", "7", "V+, positive supply (5 to 15 V)."),
    pin("8", "8", "Not connected."),
  ],
  lm324: [
    pin("1", "1", "Output 1."),
    pin("2", "2", "Inverting input 1 (−)."),
    pin("3", "3", "Non-inverting input 1 (+)."),
    pin("4", "4", "V+, positive supply."),
    pin("5", "5", "Non-inverting input 2 (+)."),
    pin("6", "6", "Inverting input 2 (−)."),
    pin("7", "7", "Output 2."),
    pin("8", "8", "Output 3."),
    pin("9", "9", "Inverting input 3 (−)."),
    pin("10", "10", "Non-inverting input 3 (+)."),
    pin("11", "11", "V−, ground."),
    pin("12", "12", "Non-inverting input 4 (+)."),
    pin("13", "13", "Inverting input 4 (−)."),
    pin("14", "14", "Output 4."),
  ],
  lm386: [
    pin("1", "1", "Gain control. Leave open for gain 20."),
    pin("2", "2", "Inverting input (−)."),
    pin("3", "3", "Non-inverting input (+)."),
    pin("4", "4", "Ground, 0 V."),
    pin("5", "5", "Output. Connect a speaker through a 220 µF capacitor."),
    pin("6", "6", "Supply, 4 to 12 V."),
    pin("7", "7", "Bypass. Add 0.1 µF to GND for less noise."),
    pin("8", "8", "Gain control. Leave open for gain 20."),
  ],
  cd4051: [
    pin("1", "1", "Channel X4."),
    pin("2", "2", "Channel X6."),
    pin("3", "3", "Common input/output X."),
    pin("4", "4", "Channel X7."),
    pin("5", "5", "Channel X5."),
    pin("6", "6", "Inhibit. HIGH disables all channels."),
    pin("7", "7", "VEE, negative supply for AC signals; use GND for single-supply."),
    pin("8", "8", "VSS, ground."),
    pin("9", "9", "Address C (most significant bit)."),
    pin("10", "10", "Address B."),
    pin("11", "11", "Address A (least significant bit)."),
    pin("12", "12", "Channel X3."),
    pin("13", "13", "Channel X0."),
    pin("14", "14", "Channel X1."),
    pin("15", "15", "Channel X2."),
    pin("16", "16", "VDD, positive supply."),
  ],
  hc138: [
    pin("1", "1", "Address A (least significant bit)."),
    pin("2", "2", "Address B."),
    pin("3", "3", "Address C (most significant bit)."),
    pin("4", "4", "Enable E1, active low."),
    pin("5", "5", "Enable E2, active low."),
    pin("6", "6", "Enable E3, active high."),
    pin("7", "7", "Output Y7 (active low)."),
    pin("8", "8", "Ground, 0 V."),
    pin("9", "9", "Output Y6 (active low)."),
    pin("10", "10", "Output Y5 (active low)."),
    pin("11", "11", "Output Y4 (active low)."),
    pin("12", "12", "Output Y3 (active low)."),
    pin("13", "13", "Output Y2 (active low)."),
    pin("14", "14", "Output Y1 (active low)."),
    pin("15", "15", "Output Y0 (active low)."),
    pin("16", "16", "VCC, +5 V."),
  ],
  ads1115: [
    pin("vdd", "VDD", "Power in, 2 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("scl", "SCL", "I2C clock."),
    pin("sda", "SDA", "I2C data."),
    pin("addr", "ADDR", "I2C address select. Leave it empty for 0x48, or wire it to choose another address."),
    pin("alrt", "ALRT", "Alert output. It goes LOW when an input passes the threshold set in the panel."),
    pin("a0", "A0", "Analog input 0, 0 to 5 V."),
    pin("a1", "A1", "Analog input 1."),
    pin("a2", "A2", "Analog input 2."),
    pin("a3", "A3", "Analog input 3."),
  ],
  mcp4725: [
    pin("vcc", "VCC", "Power in, 2.7 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("out", "OUT", "Analog voltage output, from 0 V to VCC in 4096 steps."),
  ],
  tm1637: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("dio", "DIO", "Two-wire data line. Connect it to a digital pin."),
    pin("clk", "CLK", "Two-wire clock line. Connect it to a digital pin."),
  ],
  max7219seg: [
    pin("vcc", "VCC", "Power in, 4 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("din", "DIN", "SPI data in. Connect it to D11 (MOSI)."),
    pin("cs", "CS", "Chip select, active low. Connect it to D10."),
    pin("clk", "CLK", "SPI clock. Connect it to D13."),
  ],
  keypad43: [
    pin("r1", "R1", "Row 1 (keys 1, 2, 3)."),
    pin("r2", "R2", "Row 2 (keys 4, 5, 6)."),
    pin("r3", "R3", "Row 3 (keys 7, 8, 9)."),
    pin("r4", "R4", "Row 4 (keys *, 0, #)."),
    pin("c1", "C1", "Column 1 (keys 1, 4, 7, *)."),
    pin("c2", "C2", "Column 2 (keys 2, 5, 8, 0)."),
    pin("c3", "C3", "Column 3 (keys 3, 6, 9, #)."),
  ],
  floatswitch: [
    pin("p1", "1", "One contact. Works either way round."),
    pin("p2", "2", "The other contact. Closed when the float is in the chosen state."),
  ],
  servo360: [
    pin("gnd", "GND", "Ground, 0 V."),
    pin("vcc", "VCC", "Power in, 4.8 to 6 V. Connect it to the 5 V rail."),
    pin("sig", "SIG", "Control signal. About 2.5 V, or nothing at all, stops it; 0 V and 5 V are full speed in opposite directions."),
  ],
  linearactuator: [
    pin("pos", "+", "Motor + terminal. Positive voltage makes the rod extend."),
    pin("neg", "−", "Motor − terminal. Swap the leads to make the rod retract."),
  ],
  lipo2s: [
    pin("neg", "−", "Negative terminal, the black lead."),
    pin("pos", "+", "Positive terminal, the red lead."),
  ],
  lipo3s: [
    pin("neg", "−", "Negative terminal, the black lead."),
    pin("pos", "+", "Positive terminal, the red lead."),
  ],
  usbc: [
    pin("neg", "−", "Ground. Connect it to the − rail."),
    pin("pos", "+", "5 V output. Connect it to the + rail."),
  ],
  ams1117: [
    pin("in", "IN", "Power in, 4.5 to 15 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Regulated 3.3 V output, up to about 800 mA."),
  ],
  eeprom: [
    pin("vcc", "VCC", "Power in, 1.8 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("wp", "WP", "Write protect. LOW allows writing; HIGH protects the memory."),
  ],
  canbus: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", GND),
    pin("cs", "CS", "Chip select, active low. Connect it to D10."),
    pin("so", "SO", "SPI data out from the module (MISO). Connect it to D12."),
    pin("si", "SI", "SPI data in to the module (MOSI). Connect it to D11."),
    pin("sck", "SCK", "SPI clock. Connect it to D13."),
    pin("int", "INT", "Interrupt output, active low. It goes LOW when a message arrives."),
  ],
  pn532: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", "I2C data (also SDA on the SPI header)."),
    pin("scl", "SCL", "I2C clock (also SCL on the SPI header)."),
    pin("irq", "IRQ", "Interrupt output, active low. It goes LOW when a card is detected."),
    pin("rst", "RST", "Reset pin, active low. Leave it empty for normal use."),
  ],
  usbttl: [
    pin("neg", "−", "Ground, the black wire. Connect it to the − rail."),
    pin("cts", "CTS", "Clear to send, an optional handshaking input. It can stay empty."),
    pin("pos", "+", "5 V output from USB. Connect it to the + rail."),
    pin("txd", "TXD", "Serial transmit output. Connect it to the board’s RX pin."),
    pin("rxd", "RXD", "Serial receive input. Connect it to the board’s TX pin."),
    pin("dtr", "DTR", "DTR output. It goes LOW when the port opens and can reset a board through a 0.1 µF capacitor."),
  ],
  jst2: [
    pin("p1", "1", "Plug pin 1, joined to Q1. Usually + (red wire)."),
    pin("p2", "2", "Plug pin 2, joined to Q2. Usually - (black wire)."),
    pin("q1", "Q1", "Socket pin 1, joined to P1."),
    pin("q2", "Q2", "Socket pin 2, joined to P2."),
  ],
  alligator: [
    pin("r1", "R1", "Red lead clip 1, joined to R2."),
    pin("r2", "R2", "Red lead clip 2, joined to R1."),
    pin("k1", "K1", "Black lead clip 1, joined to K2."),
    pin("k2", "K2", "Black lead clip 2, joined to K1."),
  ],
  fuseholder: [
    pin("p1", "1", "One end of the holder."),
    pin("p2", "2", "The other end. Works either way round."),
  ],
  powerresistor: [
    pin("p1", "1", "One end of the 10 Ω resistor."),
    pin("p2", "2", "The other end."),
  ],
  shunt: [
    pin("p1", "1", "One end of the shunt."),
    pin("p2", "2", "The other end. Works either way round."),
  ],
  ptc: [
    pin("p1", "1", "One end of the polyfuse."),
    pin("p2", "2", "The other end."),
  ],
  resnet: [
    pin("1", "1", "Resistor 1, 10 kΩ to pin 9."),
    pin("2", "2", "Resistor 2, 10 kΩ to pin 9."),
    pin("3", "3", "Resistor 3, 10 kΩ to pin 9."),
    pin("4", "4", "Resistor 4, 10 kΩ to pin 9."),
    pin("5", "5", "Resistor 5, 10 kΩ to pin 9."),
    pin("6", "6", "Resistor 6, 10 kΩ to pin 9."),
    pin("7", "7", "Resistor 7, 10 kΩ to pin 9."),
    pin("8", "8", "Resistor 8, 10 kΩ to pin 9."),
    pin("9", "9", "Common pin for all eight resistors."),
  ],
  crystal32: [
    pin("p1", "1", "One crystal pin."),
    pin("p2", "2", "The other crystal pin."),
  ],
  choke: [
    pin("1", "1", "Winding 1 end A."),
    pin("2", "2", "Winding 1 end B, about 0.15 Ω from pin 1."),
    pin("3", "3", "Winding 2 end A."),
    pin("4", "4", "Winding 2 end B, about 0.15 Ω from pin 3."),
  ],
  phototransistor: [
    pin("c", "C", "Collector, the short leg on the flat side. Connect it to + through a load resistor."),
    pin("e", "E", "Emitter, the long leg. Connect it to GND."),
  ],
  uvled: [
    pin("cathode", "Cathode −", "Cathode (-), the flat side of the rim. Current leaves here."),
    pin("anode", "Anode +", "Anode (+), the longer leg. Current enters here."),
  ],  ws2812: [
    pin("vcc", "VCC", "Power in, 3.5 to 5.5 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("din", "DIN", "Serial data in. Connect it to a board pin."),
    pin("dout", "DOUT", "Serial data out to the next LED. Can stay empty."),
  ],
  tvsbidir: [
    pin("p1", "1", "One end. Works either way round."),
    pin("p2", "2", "The other end."),
  ],
  rgbled_ca: [
    pin("r", "R", "Red cathode (-). Pull it LOW through a resistor to light red."),
    pin("g", "G", "Green cathode (-)."),
    pin("b", "B", "Blue cathode (-)."),
    pin("a", "A", "Common anode (+), the longest leg. Connect it to +5 V."),
  ],
  tip32: [
    pin("b", "B", "Base. Pull it LOW through a 1 kΩ resistor to switch on."),
    pin("c", "C", "Collector. Connect it to the + side of the load."),
    pin("e", "E", "Emitter. Connect it to the positive supply."),
  ],
  tip122: [
    pin("b", "B", "Base. Feed it through a 1 kΩ resistor."),
    pin("c", "C", "Collector. Connect it to the - side of the load."),
    pin("e", "E", "Emitter. Connect it to GND."),
  ],
  tip127: [
    pin("b", "B", "Base. Pull it LOW through 1 kΩ to switch on."),
    pin("c", "C", "Collector. Connect it to the + side of the load."),
    pin("e", "E", "Emitter. Connect it to the positive supply."),
  ],
  igbt: [
    pin("g", "G", "Gate. Above about 5 V turns the IGBT on."),
    pin("c", "C", "Collector. Connect it to the - side of the load."),
    pin("e", "E", "Emitter. Connect it to GND."),
  ],
  jfet: [
    pin("d", "D", "Drain. Connect it to the + side of the load."),
    pin("s", "S", "Source. Connect it to GND."),
    pin("g", "G", "Gate. At the source voltage it is on; about 2 V below the source turns it off."),
  ],
  bd139: [
    pin("e", "E", "Emitter. Connect it to GND."),
    pin("c", "C", "Collector. Connect it to the - side of the load."),
    pin("b", "B", "Base. Feed it through about 470 Ω."),
  ],
  lm339: [
    pin("1", "1OUT", "Output of comparator 1, open collector"),
    pin("2", "2OUT", "Output of comparator 2, open collector"),
    pin("3", "VCC", "Positive supply 2 to 36 V"),
    pin("4", "2IN-", "Comparator 2 inverting input"),
    pin("5", "2IN+", "Comparator 2 non-inverting input"),
    pin("6", "1IN-", "Comparator 1 inverting input"),
    pin("7", "1IN+", "Comparator 1 non-inverting input"),
    pin("8", "3IN-", "Comparator 3 inverting input"),
    pin("9", "3IN+", "Comparator 3 non-inverting input"),
    pin("10", "4IN-", "Comparator 4 inverting input"),
    pin("11", "4IN+", "Comparator 4 non-inverting input"),
    pin("12", "GND", "Ground"),
    pin("13", "4OUT", "Output of comparator 4, open collector"),
    pin("14", "3OUT", "Output of comparator 3, open collector"),
  ],
  lm311: [
    pin("1", "EMIT OUT", "Emitter of the output transistor, usually GND"),
    pin("2", "IN+", "Non-inverting input"),
    pin("3", "IN-", "Inverting input"),
    pin("4", "V-", "Negative supply, usually GND"),
    pin("5", "BAL", "Offset balance, optional"),
    pin("6", "BAL/STRB", "Balance and strobe, optional"),
    pin("7", "COL OUT", "Open-collector output. Add a pull-up resistor."),
    pin("8", "V+", "Positive supply"),
  ],
  tl072: [
    pin("1", "OUT1", "Amplifier 1 output"),
    pin("2", "1IN-", "Amplifier 1 inverting input"),
    pin("3", "1IN+", "Amplifier 1 non-inverting input"),
    pin("4", "V-", "Negative supply or GND"),
    pin("5", "2IN+", "Amplifier 2 non-inverting input"),
    pin("6", "2IN-", "Amplifier 2 inverting input"),
    pin("7", "OUT2", "Amplifier 2 output"),
    pin("8", "V+", "Positive supply"),
  ],
  tl081: [
    pin("1", "OFS", "Offset null, optional"),
    pin("2", "IN-", "Inverting input"),
    pin("3", "IN+", "Non-inverting input"),
    pin("4", "V-", "Negative supply or GND"),
    pin("5", "OFS", "Offset null, optional"),
    pin("6", "OUT", "Output"),
    pin("7", "V+", "Positive supply"),
    pin("8", "NC", "No internal connection"),
  ],
  cd4052: [
    pin("1", "Y0", "Y channel 0"),
    pin("2", "Y2", "Y channel 2"),
    pin("3", "YCOM", "Y common input/output"),
    pin("4", "Y3", "Y channel 3"),
    pin("5", "Y1", "Y channel 1"),
    pin("6", "INH", "Inhibit, HIGH opens all switches"),
    pin("7", "VEE", "Negative analog supply; tie to VSS for single supply"),
    pin("8", "VSS", "Ground"),
    pin("9", "B", "Address bit B"),
    pin("10", "A", "Address bit A"),
    pin("11", "X3", "X channel 3"),
    pin("12", "X0", "X channel 0"),
    pin("13", "XCOM", "X common input/output"),
    pin("14", "X1", "X channel 1"),
    pin("15", "X2", "X channel 2"),
    pin("16", "VDD", "Positive supply"),
  ],
  cd4066: [
    pin("1", "1A", "Switch 1 terminal A"),
    pin("2", "1B", "Switch 1 terminal B"),
    pin("3", "2B", "Switch 2 terminal B"),
    pin("4", "2A", "Switch 2 terminal A"),
    pin("5", "2CTRL", "Switch 2 control, active HIGH"),
    pin("6", "3CTRL", "Switch 3 control, active HIGH"),
    pin("7", "VSS", "Ground"),
    pin("8", "3A", "Switch 3 terminal A"),
    pin("9", "3B", "Switch 3 terminal B"),
    pin("10", "4B", "Switch 4 terminal B"),
    pin("11", "4A", "Switch 4 terminal A"),
    pin("12", "4CTRL", "Switch 4 control, active HIGH"),
    pin("13", "1CTRL", "Switch 1 control, active HIGH"),
    pin("14", "VDD", "Positive supply"),
  ],
  hc165: [
    pin("1", "SH/LD", "Shift/load control. LOW loads the eight inputs"),
    pin("2", "CLK", "Shift clock, rising edge shifts"),
    pin("3", "E", "Parallel input E"),
    pin("4", "F", "Parallel input F"),
    pin("5", "G", "Parallel input G"),
    pin("6", "H", "Parallel input H"),
    pin("7", "QHbar", "Inverted serial output"),
    pin("8", "GND", "Ground"),
    pin("9", "QH", "Serial output, goes to the board"),
    pin("10", "SER", "Serial data input for chaining"),
    pin("11", "A", "Parallel input A"),
    pin("12", "B", "Parallel input B"),
    pin("13", "C", "Parallel input C"),
    pin("14", "D", "Parallel input D"),
    pin("15", "CLK INH", "Clock inhibit, active HIGH"),
    pin("16", "VCC", "Positive supply"),
  ],
  hc245: [
    pin("1", "DIR", "Direction. HIGH sends A to B, LOW sends B to A"),
    pin("2", "A1", "Bus A bit 1"),
    pin("3", "A2", "Bus A bit 2"),
    pin("4", "A3", "Bus A bit 3"),
    pin("5", "A4", "Bus A bit 4"),
    pin("6", "A5", "Bus A bit 5"),
    pin("7", "A6", "Bus A bit 6"),
    pin("8", "A7", "Bus A bit 7"),
    pin("9", "A8", "Bus A bit 8"),
    pin("10", "GND", "Ground"),
    pin("11", "B8", "Bus B bit 8"),
    pin("12", "B7", "Bus B bit 7"),
    pin("13", "B6", "Bus B bit 6"),
    pin("14", "B5", "Bus B bit 5"),
    pin("15", "B4", "Bus B bit 4"),
    pin("16", "B3", "Bus B bit 3"),
    pin("17", "B2", "Bus B bit 2"),
    pin("18", "B1", "Bus B bit 1"),
    pin("19", "OE", "Output enable, active LOW"),
    pin("20", "VCC", "Positive supply"),
  ],
  hc573: [
    pin("1", "OE", "Output enable, active LOW"),
    pin("2", "D0", "Latch data 0"),
    pin("3", "D1", "Latch data 1"),
    pin("4", "D2", "Latch data 2"),
    pin("5", "D3", "Latch data 3"),
    pin("6", "D4", "Latch data 4"),
    pin("7", "D5", "Latch data 5"),
    pin("8", "D6", "Latch data 6"),
    pin("9", "D7", "Latch data 7"),
    pin("10", "GND", "Ground"),
    pin("11", "LE", "Latch enable. HIGH passes data, LOW holds it"),
    pin("12", "Q7", "Latch output 7"),
    pin("13", "Q6", "Latch output 6"),
    pin("14", "Q5", "Latch output 5"),
    pin("15", "Q4", "Latch output 4"),
    pin("16", "Q3", "Latch output 3"),
    pin("17", "Q2", "Latch output 2"),
    pin("18", "Q1", "Latch output 1"),
    pin("19", "Q0", "Latch output 0"),
    pin("20", "VCC", "Positive supply"),
  ],
  uln2803: [
    pin("1", "IN1", "Channel 1 input"),
    pin("2", "IN2", "Channel 2 input"),
    pin("3", "IN3", "Channel 3 input"),
    pin("4", "IN4", "Channel 4 input"),
    pin("5", "IN5", "Channel 5 input"),
    pin("6", "IN6", "Channel 6 input"),
    pin("7", "IN7", "Channel 7 input"),
    pin("8", "IN8", "Channel 8 input"),
    pin("9", "GND", "Ground"),
    pin("10", "COM", "Clamp diode common, to the load positive"),
    pin("11", "OUT8", "Channel 8 open-collector output"),
    pin("12", "OUT7", "Channel 7 output"),
    pin("13", "OUT6", "Channel 6 output"),
    pin("14", "OUT5", "Channel 5 output"),
    pin("15", "OUT4", "Channel 4 output"),
    pin("16", "OUT3", "Channel 3 output"),
    pin("17", "OUT2", "Channel 2 output"),
    pin("18", "OUT1", "Channel 1 output"),
  ],
  sn754410: [
    pin("1", "1,2EN", "Enable for channels 1 and 2"),
    pin("2", "1A", "Channel 1 input"),
    pin("3", "1Y", "Channel 1 output"),
    pin("4", "GND", "Ground"),
    pin("5", "GND", "Ground"),
    pin("6", "2Y", "Channel 2 output"),
    pin("7", "2A", "Channel 2 input"),
    pin("8", "VCC2", "Motor supply, 4.5 to 36 V"),
    pin("9", "3,4EN", "Enable for channels 3 and 4"),
    pin("10", "3A", "Channel 3 input"),
    pin("11", "3Y", "Channel 3 output"),
    pin("12", "GND", "Ground"),
    pin("13", "GND", "Ground"),
    pin("14", "4Y", "Channel 4 output"),
    pin("15", "4A", "Channel 4 input"),
    pin("16", "VCC1", "Logic supply, 5 V"),
  ],
  mcp3008: [
    pin("1", "CH0", "Analog input 0"),
    pin("2", "CH1", "Analog input 1"),
    pin("3", "CH2", "Analog input 2"),
    pin("4", "CH3", "Analog input 3"),
    pin("5", "CH4", "Analog input 4"),
    pin("6", "CH5", "Analog input 5"),
    pin("7", "CH6", "Analog input 6"),
    pin("8", "CH7", "Analog input 7"),
    pin("9", "DGND", "Digital ground"),
    pin("10", "CS", "Chip select, active LOW"),
    pin("11", "DIN", "SPI data in"),
    pin("12", "DOUT", "SPI data out"),
    pin("13", "CLK", "SPI clock"),
    pin("14", "AGND", "Analog ground"),
    pin("15", "VREF", "Reference voltage"),
    pin("16", "VDD", "Positive supply"),
  ],
  max232: [
    pin("1", "C1+", "Charge pump capacitor 1 +"),
    pin("2", "V+", "Generated positive supply, about +8 V"),
    pin("3", "C1-", "Charge pump capacitor 1 -"),
    pin("4", "C2+", "Charge pump capacitor 2 +"),
    pin("5", "C2-", "Charge pump capacitor 2 -"),
    pin("6", "V-", "Generated negative supply, about -8 V"),
    pin("7", "T2OUT", "RS-232 driver 2 output"),
    pin("8", "R2IN", "RS-232 receiver 2 input"),
    pin("9", "R2OUT", "TTL receiver 2 output"),
    pin("10", "T2IN", "TTL driver 2 input"),
    pin("11", "T1IN", "TTL driver 1 input"),
    pin("12", "R1OUT", "TTL receiver 1 output"),
    pin("13", "R1IN", "RS-232 receiver 1 input"),
    pin("14", "T1OUT", "RS-232 driver 1 output"),
    pin("15", "GND", "Ground"),
    pin("16", "VCC", "+5 V supply"),
  ],
  max485: [
    pin("1", "RO", "Receiver output"),
    pin("2", "RE", "Receiver enable, active LOW"),
    pin("3", "DE", "Driver enable, active HIGH"),
    pin("4", "DI", "Driver input"),
    pin("5", "GND", "Ground"),
    pin("6", "A", "Non-inverting bus line"),
    pin("7", "B", "Inverting bus line"),
    pin("8", "VCC", "Positive supply"),
  ],
  pcf8574: [
    pin("1", "A0", "Address bit 0"),
    pin("2", "A1", "Address bit 1"),
    pin("3", "A2", "Address bit 2"),
    pin("4", "P0", "Quasi-bidirectional I/O 0"),
    pin("5", "P1", "Quasi-bidirectional I/O 1"),
    pin("6", "P2", "Quasi-bidirectional I/O 2"),
    pin("7", "P3", "Quasi-bidirectional I/O 3"),
    pin("8", "GND", "Ground"),
    pin("9", "P4", "Quasi-bidirectional I/O 4"),
    pin("10", "P5", "Quasi-bidirectional I/O 5"),
    pin("11", "P6", "Quasi-bidirectional I/O 6"),
    pin("12", "P7", "Quasi-bidirectional I/O 7"),
    pin("13", "INT", "Interrupt output, active LOW"),
    pin("14", "SCL", "I2C clock"),
    pin("15", "SDA", "I2C data"),
    pin("16", "VCC", "Positive supply"),
  ],
  a4988: [
    pin("en", "EN", "Enable input, active LOW"),
    pin("ms1", "MS1", "Microstep select 1"),
    pin("ms2", "MS2", "Microstep select 2"),
    pin("ms3", "MS3", "Microstep select 3"),
    pin("rst", "RST", "Reset input, active LOW. Join it to SLP."),
    pin("slp", "SLP", "Sleep input, active LOW. Pulled HIGH on the board."),
    pin("step", "STEP", "Step pulse input"),
    pin("dir", "DIR", "Direction input"),
    pin("vmot", "VMOT", "Motor supply, 8 to 35 V"),
    pin("gnd", "GND", "Motor supply ground"),
    pin("2b", "2B", "Motor coil 2 B"),
    pin("2a", "2A", "Motor coil 2 A"),
    pin("1a", "1A", "Motor coil 1 A"),
    pin("1b", "1B", "Motor coil 1 B"),
    pin("vdd", "VDD", "Logic supply, 3.3 to 5 V"),
    pin("gnd2", "GND", "Logic ground"),
  ],
  tb6612: [
    pin("vm", "VM", "Motor supply, up to 15 V"),
    pin("vcc", "VCC", "Logic supply, 2.7 to 5.5 V"),
    pin("gnd", "GND", "Ground"),
    pin("ao1", "AO1", "Motor A output 1"),
    pin("ao2", "AO2", "Motor A output 2"),
    pin("bo2", "BO2", "Motor B output 2"),
    pin("bo1", "BO1", "Motor B output 1"),
    pin("gnd2", "GND", "Ground"),
    pin("pwma", "PWMA", "Motor A PWM speed input"),
    pin("ain2", "AIN2", "Motor A direction input 2"),
    pin("ain1", "AIN1", "Motor A direction input 1"),
    pin("stby", "STBY", "Standby. HIGH enables the chip"),
    pin("bin1", "BIN1", "Motor B direction input 1"),
    pin("bin2", "BIN2", "Motor B direction input 2"),
    pin("pwmb", "PWMB", "Motor B PWM speed input"),
    pin("gnd3", "GND", "Ground"),
  ],
  tl431: [
    pin("ref", "REF", "Reference input. The chip holds it 2.5 V above the anode."),
    pin("anode", "Anode", "Anode. Connect it to GND: in a TL431 current flows from the cathode to the anode, like in a zener."),
    pin("cathode", "Cathode", "Cathode. Connect it towards + through a resistor."),
  ],
  lm3914: [
    pin("1", "LED1", "LED 1 cathode sink, lowest level"),
    pin("2", "V-", "Ground"),
    pin("3", "V+", "Positive supply"),
    pin("4", "RLO", "Divider low end"),
    pin("5", "SIG", "Analog signal input"),
    pin("6", "RHI", "Divider high end"),
    pin("7", "REFOUT", "Reference output, 1.25 V above REFADJ"),
    pin("8", "REFADJ", "Reference adjust. Join it to GND for a 1.25 V reference."),
    pin("9", "MODE", "HIGH for bar mode, open for dot mode"),
    pin("10", "LED10", "LED 10 cathode sink, highest level"),
    pin("11", "LED9", "LED 9 cathode sink"),
    pin("12", "LED8", "LED 8 cathode sink"),
    pin("13", "LED7", "LED 7 cathode sink"),
    pin("14", "LED6", "LED 6 cathode sink"),
    pin("15", "LED5", "LED 5 cathode sink"),
    pin("16", "LED4", "LED 4 cathode sink"),
    pin("17", "LED3", "LED 3 cathode sink"),
    pin("18", "LED2", "LED 2 cathode sink"),
  ],
  op07: [
    pin("1", "OFS", "Offset trim, optional"),
    pin("2", "IN-", "Inverting input"),
    pin("3", "IN+", "Non-inverting input"),
    pin("4", "V-", "Negative supply or GND"),
    pin("5", "NC", "No internal connection"),
    pin("6", "OUT", "Output"),
    pin("7", "V+", "Positive supply"),
    pin("8", "OFS", "Offset trim, optional"),
  ],
  ds1307: [
    pin("1", "X1", "32.768 kHz crystal"),
    pin("2", "X2", "32.768 kHz crystal"),
    pin("3", "VBAT", "Battery backup input, 3 V"),
    pin("4", "GND", "Ground"),
    pin("5", "SDA", "I2C data"),
    pin("6", "SCL", "I2C clock"),
    pin("7", "SQW", "Square-wave output, open drain"),
    pin("8", "VCC", "+5 V supply"),
  ],
  tc4427: [
    pin("1", "NC", "No connection"),
    pin("2", "INA", "Channel A logic input"),
    pin("3", "GND", "Ground"),
    pin("4", "INB", "Channel B logic input"),
    pin("5", "OUTB", "Channel B gate drive output"),
    pin("6", "VDD", "Supply, 4.5 to 18 V"),
    pin("7", "OUTA", "Channel A gate drive output"),
    pin("8", "NC", "No connection"),
  ],
  lcd12864: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sck", "SCK", "SPI clock."),
    pin("sda", "SDA", "SPI data in."),
    pin("rst", "RST", "Reset, active low."),
    pin("dc", "DC", "Data/command select."),
    pin("cs", "CS", "Chip select, active low."),
  ],
  ht16k33: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
  ],
  tm1638: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("stb", "STB", "Strobe/chip select."),
    pin("clk", "CLK", "Clock line."),
    pin("dio", "DIO", "Bidirectional data line."),
  ],
  toggle6: [
    pin("1", "1", "End of pole 1, joined to pin 2 in the left position."),
    pin("2", "2", "Middle of pole 1. It joins pin 1 or pin 3."),
    pin("3", "3", "End of pole 1, joined to pin 2 in the right position."),
    pin("4", "4", "End of pole 2, joined to pin 5 in the left position."),
    pin("5", "5", "Middle of pole 2. It joins pin 4 or pin 6."),
    pin("6", "6", "End of pole 2, joined to pin 5 in the right position."),
  ],
  slide6: [
    pin("1", "1", "End of pole 1, joined to pin 2 in the left position."),
    pin("2", "2", "Middle of pole 1. It joins pin 1 or pin 3."),
    pin("3", "3", "End of pole 1, joined to pin 2 in the right position."),
    pin("4", "4", "End of pole 2, joined to pin 5 in the left position."),
    pin("5", "5", "Middle of pole 2. It joins pin 4 or pin 6."),
    pin("6", "6", "End of pole 2, joined to pin 5 in the right position."),
  ],
  footswitch: [
    pin("p1", "1", "One contact."),
    pin("p2", "2", "The other contact. Joined to P1 while pressed."),
  ],
  keyswitch: [
    pin("p1", "1", "One contact."),
    pin("p2", "2", "The other contact. Joined to P1 while on."),
  ],
  pushbutton_illum: [
    pin("1a", "1A", "Switch side 1, joined to 1b."),
    pin("1b", "1B", "Switch side 1, joined to 1a."),
    pin("2a", "2A", "Switch side 2, joined to 2b."),
    pin("2b", "2B", "Switch side 2, joined to 2a."),
    pin("ledp", "LED+", "LED anode (+)."),
    pin("ledn", "LED−", "LED cathode (-)."),
  ],
  relay2: [
    pin("vcc", "VCC", "Logic power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("in1", "IN1", "Relay 1 control input, active HIGH."),
    pin("in2", "IN2", "Relay 2 control input, active HIGH."),
    pin("com1", "COM1", "Relay 1 common contact."),
    pin("no1", "NO1", "Relay 1 normally-open contact. Closed to COM1 when the relay is on."),
    pin("nc1", "NC1", "Relay 1 normally-closed contact."),
    pin("com2", "COM2", "Relay 2 common contact."),
    pin("no2", "NO2", "Relay 2 normally-open contact."),
    pin("nc2", "NC2", "Relay 2 normally-closed contact."),
  ],
  ssr: [
    pin("inp", "IN+", "Control input (+), 3 to 32 V DC."),
    pin("inn", "IN−", "Control input (-)."),
    pin("out1", "OUT1", "Load switch terminal 1."),
    pin("out2", "OUT2", "Load switch terminal 2."),
  ],
  solenoidvalve: [
    pin("pos", "+", "Coil + terminal."),
    pin("neg", "−", "Coil - terminal."),
  ],
  motor_encoder: [
    pin("pos", "+", "Motor + terminal."),
    pin("neg", "−", "Motor - terminal."),
    pin("vcc", "VCC", "Encoder power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("a", "A", "Encoder channel A. HIGH when the wheel turns forward."),
    pin("b", "B", "Encoder channel B. HIGH when the wheel turns backwards."),
  ],
  stepper_nema17: [
    pin("a1", "A1", "Coil A terminal 1."),
    pin("a2", "A2", "Coil A terminal 2."),
    pin("b1", "B1", "Coil B terminal 1."),
    pin("b2", "B2", "Coil B terminal 2."),
  ],
  peristalticpump: [
    pin("pos", "+", "Motor + terminal."),
    pin("neg", "−", "Motor - terminal."),
  ],
  siren: [
    pin("pos", "+", "Power +, 12 V."),
    pin("neg", "−", "Power -, ground."),
  ],
  lipo4s: [
    pin("neg", "−", "Negative terminal, black lead."),
    pin("pos", "+", "Positive terminal, red lead."),
  ],
  lipo6s: [
    pin("neg", "−", "Negative terminal, black lead."),
    pin("pos", "+", "Positive terminal, red lead."),
  ],
  tp4056: [
    pin("inp", "IN+", "USB 5 V input (+)."),
    pin("inn", "IN−", "USB input (-)."),
    pin("bp", "B+", "Battery positive, 3.7-4.2 V."),
    pin("bn", "B−", "Battery negative."),
  ],
  lm7809: [
    pin("in", "IN", "Input, 11 to 35 V DC."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Regulated 9 V output, up to 1 A."),
  ],
  lm7812: [
    pin("in", "IN", "Input, 14 to 35 V DC."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Regulated 12 V output, up to 1 A."),
  ],
  sla12: [
    pin("neg", "−", "Negative terminal, black."),
    pin("pos", "+", "Positive terminal, red."),
  ],
  wall12v: [
    pin("neg", "−", "Negative lead, usually the outside of the barrel plug."),
    pin("pos", "+", "Positive lead, usually the inside of the barrel plug."),
  ],
  buckboost: [
    pin("inp", "IN+", "Input +, 3.5 to 32 V."),
    pin("inn", "IN−", "Input -, ground."),
    pin("outn", "OUT−", "Output -, joined to input - on the board."),
    pin("outp", "OUT+", "Output +, set by the voltage slider."),
  ],
  esp01: [
    pin("vcc", "VCC", "Power in, 3.3 V only. 5 V destroys it."),
    pin("gnd", "GND", GND),
    pin("txd", "TXD", "Serial output. Connect it to the RX pin of your board."),
    pin("rxd", "RXD", "Serial input. Connect it to the TX pin of your board. It takes 3.3 V signals."),
    pin("chpd", "CH_PD", "Chip enable. Connect it to 3.3 V, or the module stays off."),
    pin("rst", "RST", "Reset. LOW restarts the module; keep it HIGH to run."),
    pin("io0", "GPIO0", "Input or output 0. LOW while it starts puts it in flash mode."),
    pin("io2", "GPIO2", "Input or output 2. Keep it HIGH or empty while it starts."),
  ],
  hm10: [
    pin("vcc", "VCC", V35),
    pin("gnd", "GND", GND),
    pin("txd", "TXD", "Serial output. Connect it to the RX pin of your board."),
    pin("rxd", "RXD", "Serial input. Connect it to the TX pin of your board. It takes 3.3 V signals."),
    pin("state", "STATE", "Connection state output. HIGH while a device is connected."),
    pin("brk", "BRK", "Break input. Leave it empty for normal use."),
  ],
  hc06: [
    pin("vcc", "VCC", V35),
    pin("gnd", "GND", GND),
    pin("txd", "TXD", "Serial output. Connect it to the RX pin of your board."),
    pin("rxd", "RXD", "Serial input. Connect it to the TX pin of your board. It takes 3.3 V signals."),
  ],
  gsm: [
    pin("vcc", "VCC", "Power in, 3.4 to 4.4 V at up to 2 A."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output (3.3 V logic)."),
    pin("rxd", "RXD", "Serial RX input (3.3 V logic)."),
    pin("rst", "RST", "Reset, active low."),
    pin("ri", "RI", "Ring indicator, active low on incoming call."),
  ],
  lora: [
    pin("vcc", "VCC", "Power in, 3.3 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("nss", "NSS", "SPI chip select, active low."),
    pin("sck", "SCK", "SPI clock."),
    pin("mosi", "MOSI", "SPI data in."),
    pin("miso", "MISO", "SPI data out."),
    pin("dio0", "DIO0", "Interrupt output. HIGH when a packet arrives."),
    pin("rst", "RST", "Reset, active low."),
  ],
  fingerprint: [
    pin("vcc", "VCC", "Power in, 4.2 to 6 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output from the module."),
    pin("rxd", "RXD", "Serial RX input to the module."),
  ],
  flash: [
    pin("vcc", "VCC", "Power in, 2.7 to 3.6 V on the chip; the breakout accepts 5 V logic."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("cs", "CS", "Chip select, active low."),
    pin("clk", "CLK", "SPI clock."),
    pin("mosi", "MOSI", "SPI data in."),
    pin("miso", "MISO", "SPI data out."),
    pin("wp", "WP", "Write protect, active low."),
    pin("hold", "HOLD", "Hold, active low. Leave HIGH for normal use."),
  ],
  mq4: [
    pin("vcc", "VCC", "Power in, 5 V. The heater takes about 150 mA."),
    pin("gnd", "GND", GND),
    pin("do", "DO", "Digital output. LOW when gas passes the trimmer setting."),
    pin("ao", "AO", "Analog output, rising from about 0.3 V towards VCC with gas."),
  ],
  mq5: [
    pin("vcc", "VCC", "Power in, 5 V. The heater takes about 150 mA."),
    pin("gnd", "GND", GND),
    pin("do", "DO", "Digital output. LOW when gas passes the trimmer setting."),
    pin("ao", "AO", "Analog output, rising from about 0.3 V towards VCC with gas."),
  ],
  mq8: [
    pin("vcc", "VCC", "Power in, 5 V. The heater takes about 160 mA."),
    pin("gnd", "GND", GND),
    pin("do", "DO", "Digital output. LOW when hydrogen passes the trimmer setting."),
    pin("ao", "AO", "Analog output, rising from about 0.3 V towards VCC with gas."),
  ],
  sharp: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", GND),
    pin("out", "OUT", "Analog output, about 2.3 V at 10 cm down to 0.4 V at 80 cm."),
  ],
  us100: [
    pin("vcc", "VCC", "Power in, 2.4 to 5.5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("trig", "TRIG", "Trigger input. A HIGH pulse starts a measurement."),
    pin("echo", "ECHO", "Echo output. Its HIGH time is proportional to distance."),
  ],
  pms5003: [
    pin("vcc", "VCC", "Power in, 5 V. The fan takes about 100 mA."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output."),
    pin("rxd", "RXD", "Serial RX input."),
    pin("set", "SET", "Set/sleep pin. Leave it empty for normal running."),
  ],
  scd30: [
    pin("vcc", "VCC", "Power in, 3.3 to 5.5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  max6675: [
    pin("gnd", "GND", "Ground, 0 V."),
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("sck", "SCK", "SPI clock."),
    pin("cs", "CS", "Chip select, active low."),
    pin("so", "SO", "SPI data out."),
  ],
  max31865: [
    pin("vin", "VIN", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sck", "SCK", "SPI clock."),
    pin("sdo", "SDO", "SPI data out."),
    pin("sdi", "SDI", "SPI data in."),
    pin("cs", "CS", "Chip select, active low."),
  ],
  mpu9250: [
    pin("vcc", "VCC", V35),
    pin("gnd", "GND", GND),
    pin("scl", "SCL", SCL),
    pin("sda", "SDA", SDA),
    pin("xda", "XDA", "I²C data for an extra sensor. Leave it empty."),
    pin("xcl", "XCL", "I²C clock for an extra sensor. Leave it empty."),
    pin("ad0", "AD0", "Address select. Empty or LOW gives 0x68, HIGH gives 0x69."),
    pin("int", "INT", "Interrupt output. It goes HIGH when new readings are ready."),
  ],
  icm20948: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, optional."),
    pin("fsync", "FSYNC", "Frame sync input, optional."),
    pin("ad0", "AD0", "I2C address select. LOW gives 0x68."),
    pin("ncs", "NCS", "SPI chip select. Leave it HIGH for I2C."),
  ],
  ms5611: [
    pin("vcc", "VCC", "Power in, 1.8 to 3.6 V on the chip; the breakout accepts 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  bmp390: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, optional."),
  ],
  bme680: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  aht20: [
    pin("vcc", "VCC", "Power in, 2.2 to 5.5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  sht40: [
    pin("vcc", "VCC", "Power in, 1.7 to 3.6 V on the chip; the breakout accepts 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  tmp117: [
    pin("vcc", "VCC", "Power in, 1.8 to 5.5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
  ],
  tsl2591: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("int", "INT", "Interrupt output, optional."),
  ],
  adxl345: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("cs", "CS", "Chip select. HIGH selects I2C."),
    pin("int", "INT", "Interrupt output, optional."),
  ],
  vl53l1x: [
    pin("vcc", "VCC", "Power in, 2.8 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("xshut", "XSHUT", "Shutdown input, optional."),
    pin("int", "INT", "Interrupt output, optional."),
  ],
  as5600: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", GND),
    pin("sda", "SDA", SDA),
    pin("scl", "SCL", SCL),
    pin("out", "OUT", "Analog/PWM angle output, optional."),
    pin("dir", "DIR", "Direction select pin. Leave it empty for clockwise."),
  ],
  rcwl0516: [
    pin("vcc", "VCC", "Power in, 4 to 28 V. Connect it to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Motion output. HIGH (3.3 V) when motion is detected."),
    pin("cds", "CDS", "Light-sensor input. Below 0.7 V it switches motion detection off. Leave it empty to keep it on."),
    pin("v33", "3V3", "3.3 V regulated output from the module, up to 100 mA."),
  ],
  knock: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Digital output. HIGH when a knock is detected."),
  ],
  max4466: [
    pin("vcc", "VCC", "Power in, 2.4 to 5.5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog audio signal, centred near half the supply."),
  ],
  ad8232: [
    pin("gnd", "GND", "Ground, 0 V."),
    pin("vcc", "VCC", "Power in, 3.3 V."),
    pin("out", "OUT", "Analog ECG output, near mid-supply."),
    pin("lom", "LO-", "Leads-off detect output for electrode 1."),
    pin("lop", "LO+", "Leads-off detect output for electrode 2."),
    pin("sdn", "SDN", "Shutdown input. LOW powers the module down."),
  ],
  tfmini: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output."),
    pin("rxd", "RXD", "Serial RX input."),
  ],
  loadcell: [
    pin("ep", "E+", "Excitation +, connect to 5 V."),
    pin("en", "E-", "Excitation -, connect to GND."),
    pin("ap", "A+", "Bridge output A+, goes to the HX711 A+ input."),
    pin("an", "A-", "Bridge output A-, goes to the HX711 A- input."),
  ],
  lcd1602_3v3: [
    pin("vcc", "VCC", "Power in, 3.3 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
  ],
  header8: [
    pin("1", "1", "Pin 1, at the marked end. Joined to nothing else inside."),
    pin("2", "2", "Pin 2. Joined to nothing else inside."),
    pin("3", "3", "Pin 3. Joined to nothing else inside."),
    pin("4", "4", "Pin 4. Joined to nothing else inside."),
    pin("5", "5", "Pin 5. Joined to nothing else inside."),
    pin("6", "6", "Pin 6. Joined to nothing else inside."),
    pin("7", "7", "Pin 7. Joined to nothing else inside."),
    pin("8", "8", "Pin 8. Joined to nothing else inside."),
  ],
  header_female8: [
    pin("1", "1", "Socket 1, at the marked end. Joined to nothing else inside."),
    pin("2", "2", "Socket 2. Joined to nothing else inside."),
    pin("3", "3", "Socket 3. Joined to nothing else inside."),
    pin("4", "4", "Socket 4. Joined to nothing else inside."),
    pin("5", "5", "Socket 5. Joined to nothing else inside."),
    pin("6", "6", "Socket 6. Joined to nothing else inside."),
    pin("7", "7", "Socket 7. Joined to nothing else inside."),
    pin("8", "8", "Socket 8. Joined to nothing else inside."),
  ],
  screwterm2: [
    pin("p1", "1", "Screw terminal 1."),
    pin("p2", "2", "Screw terminal 2."),
  ],
  screwterm3: [
    pin("p1", "1", "Screw terminal 1."),
    pin("p2", "2", "Screw terminal 2."),
    pin("p3", "3", "Screw terminal 3."),
  ],
  rj45: [
    pin("1", "1", "Ethernet TX+ (or data pair A+)."),
    pin("2", "2", "Ethernet TX- (or data pair A-)."),
    pin("3", "3", "Ethernet RX+ (or data pair B+)."),
    pin("4", "4", "Ethernet data pair C+, used by gigabit only."),
    pin("5", "5", "Ethernet data pair C-, used by gigabit only."),
    pin("6", "6", "Ethernet RX- (or data pair B-)."),
    pin("7", "7", "Ethernet data pair D+, used by gigabit only."),
    pin("8", "8", "Ethernet data pair D-, used by gigabit only."),
  ],
  audiojack3: [
    pin("tip", "T", "Tip contact, usually left channel."),
    pin("ring", "R", "Ring contact, usually right channel."),
    pin("sleeve", "S", "Sleeve contact, usually ground."),
  ],
  usba_breakout: [
    pin("vbus", "VBUS", "USB +5 V power."),
    pin("dm", "D-", "USB D- data line."),
    pin("dp", "D+", "USB D+ data line."),
    pin("gnd", "GND", "USB ground."),
  ],
  microusb_breakout: [
    pin("vbus", "VBUS", "USB +5 V power."),
    pin("dm", "D-", "USB D- data line."),
    pin("dp", "D+", "USB D+ data line."),
    pin("id", "ID", "USB OTG ID line; leave floating for normal use."),
    pin("gnd", "GND", "USB ground."),
  ],
  sma_breakout: [
    pin("sig", "SIG", "Centre conductor signal pin."),
    pin("gnd", "GND", "Outer shield ground pins."),
  ],
  bnc_breakout: [
    pin("sig", "SIG", "Centre conductor signal pin."),
    pin("gnd", "GND", "Outer shield ground pins."),
  ],
  header2x5: [
    pin("1", "1", "Front row, pin 1 of 5. Joined to nothing else inside. The notch marks it."),
    pin("2", "2", "Back row, pin 1 of 5. Joined to nothing else inside."),
    pin("3", "3", "Front row, pin 2 of 5. Joined to nothing else inside."),
    pin("4", "4", "Back row, pin 2 of 5. Joined to nothing else inside."),
    pin("5", "5", "Front row, pin 3 of 5. Joined to nothing else inside."),
    pin("6", "6", "Back row, pin 3 of 5. Joined to nothing else inside."),
    pin("7", "7", "Front row, pin 4 of 5. Joined to nothing else inside."),
    pin("8", "8", "Back row, pin 4 of 5. Joined to nothing else inside."),
    pin("9", "9", "Front row, pin 5 of 5. Joined to nothing else inside."),
    pin("10", "10", "Back row, pin 5 of 5. Joined to nothing else inside."),
  ],
  banana_jack: [
    pin("red", "+", "Red positive socket."),
    pin("black", "-", "Black negative or ground socket."),
  ],
  trimpot_multi: [
    pin("e1", "E1", "One end of the 10 kΩ track."),
    pin("wiper", "W", "Moving contact, follows the screw."),
    pin("e2", "E2", "Other end of the track."),
  ],
  ind_power: [
    pin("p1", "1", "One end of the 10 µH winding."),
    pin("p2", "2", "The other end."),
  ],
  resnet_iso: [
    pin("1", "1", "One end of resistor 1 (10 kΩ, pins 1 and 2)."),
    pin("2", "2", "Other end of resistor 1 (10 kΩ, pins 1 and 2)."),
    pin("3", "3", "One end of resistor 2 (10 kΩ, pins 3 and 4)."),
    pin("4", "4", "Other end of resistor 2 (10 kΩ, pins 3 and 4)."),
    pin("5", "5", "One end of resistor 3 (10 kΩ, pins 5 and 6)."),
    pin("6", "6", "Other end of resistor 3 (10 kΩ, pins 5 and 6)."),
    pin("7", "7", "One end of resistor 4 (10 kΩ, pins 7 and 8)."),
    pin("8", "8", "Other end of resistor 4 (10 kΩ, pins 7 and 8)."),
  ],
  pot_dual: [
    pin("e1", "E1", "First pot end 1."),
    pin("w1", "W1", "First pot wiper."),
    pin("e2", "E2", "First pot end 2."),
    pin("e3", "E3", "Second pot end 1."),
    pin("w2", "W2", "Second pot wiper."),
    pin("e4", "E4", "Second pot end 2."),
  ],
  shunt_50a: [
    pin("p1", "1", "One end of the 0.001 Ω shunt."),
    pin("p2", "2", "The other end."),
  ],
  capacitor_film: [
    pin("p1", "1", "One side of the film capacitor."),
    pin("p2", "2", "The other side; either way round."),
  ],
  mov_275: [
    pin("p1", "1", "One lead of the varistor."),
    pin("p2", "2", "The other lead."),
  ],
  inductor_axial: [
    pin("p1", "1", "One lead of the 1 mH inductor."),
    pin("p2", "2", "The other lead."),
  ],
  rgbled_cc: [
    pin("r", "R", "Red anode (+)."),
    pin("g", "G", "Green anode (+)."),
    pin("b", "B", "Blue anode (+)."),
    pin("k", "K", "Common cathode (-), the longest leg."),
  ],
  diode_4148: [
    pin("anode", "ANODE", "Anode (+), current enters here."),
    pin("cathode", "CATHODE", "Cathode (-), marked by a black band."),
  ],
  diode_power: [
    pin("anode", "ANODE", "Anode (+)."),
    pin("cathode", "CATHODE", "Cathode (-), marked with a grey band."),
  ],
  tvs_unidir: [
    pin("cathode", "CATHODE", "Cathode; connect to the positive protected line."),
    pin("anode", "ANODE", "Anode; connect to ground."),
  ],
  fuse_blade: [
    pin("p1", "1", "One blade terminal."),
    pin("p2", "2", "The other blade terminal."),
  ],
  tvs_5v: [
    pin("p1", "1", "Protected signal line (cathode)."),
    pin("p2", "2", "Ground (anode)."),
  ],
  tvs_array: [
    pin("io1", "IO1", "Protected line 1."),
    pin("gnd", "GND", "Ground."),
    pin("io2", "IO2", "Protected line 2."),
    pin("io3", "IO3", "Protected line 3."),
    pin("vcc", "VCC", "5 V supply rail."),
    pin("io4", "IO4", "Protected line 4."),
  ],
  tip41: [
    pin("b", "B", "Base. Drive through a resistor."),
    pin("c", "C", "Collector. Connect to the low side of the load."),
    pin("e", "E", "Emitter. Connect to GND."),
  ],
  tip42: [
    pin("b", "B", "Base. Pull LOW through 1 kΩ to switch on."),
    pin("c", "C", "Collector. Connect to the + side of the load."),
    pin("e", "E", "Emitter. Connect to the positive supply."),
  ],
  bd140: [
    pin("e", "E", "Emitter. Connect it to the positive supply."),
    pin("c", "C", "Collector. Connect it to the + side of the load."),
    pin("b", "B", "Base. Pull it LOW through about 470 Ω."),
  ],
  irf4905: [
    pin("g", "G", "Gate. Drive low relative to source to turn on."),
    pin("d", "D", "Drain. Connect to the + side of the load."),
    pin("s", "S", "Source. Connect to the positive supply."),
  ],
  triac: [
    pin("mt1", "MT1", "Main terminal 1."),
    pin("mt2", "MT2", "Main terminal 2."),
    pin("g", "G", "Gate trigger input."),
  ],
  scr: [
    pin("k", "K", "Cathode. Connect to GND."),
    pin("g", "G", "Gate. Apply a small positive trigger current."),
    pin("a", "A", "Anode. Connect it to the load, whose other side goes to the + supply."),
  ],
  optotriac: [
    pin("1", "A", "Input LED anode"),
    pin("2", "K", "Input LED cathode"),
    pin("3", "NC", "No connection"),
    pin("4", "MT1", "Triac main terminal 1"),
    pin("5", "NC", "No connection"),
    pin("6", "MT2", "Triac main terminal 2"),
  ],
  hc00: [
    pin("1", "1A", "Gate 1 input A"),
    pin("2", "1B", "Gate 1 input B"),
    pin("3", "1Y", "Gate 1 output"),
    pin("4", "2A", "Gate 2 input A"),
    pin("5", "2B", "Gate 2 input B"),
    pin("6", "2Y", "Gate 2 output"),
    pin("7", "GND", "Ground"),
    pin("8", "3Y", "Gate 3 output"),
    pin("9", "3A", "Gate 3 input A"),
    pin("10", "3B", "Gate 3 input B"),
    pin("11", "4Y", "Gate 4 output"),
    pin("12", "4A", "Gate 4 input A"),
    pin("13", "4B", "Gate 4 input B"),
    pin("14", "VCC", "+5 V supply"),
  ],
  hc04: [
    pin("1", "1A", "Inverter 1 input"),
    pin("2", "1Y", "Inverter 1 output"),
    pin("3", "2A", "Inverter 2 input"),
    pin("4", "2Y", "Inverter 2 output"),
    pin("5", "3A", "Inverter 3 input"),
    pin("6", "3Y", "Inverter 3 output"),
    pin("7", "GND", "Ground"),
    pin("8", "4Y", "Inverter 4 output"),
    pin("9", "4A", "Inverter 4 input"),
    pin("10", "5Y", "Inverter 5 output"),
    pin("11", "5A", "Inverter 5 input"),
    pin("12", "6Y", "Inverter 6 output"),
    pin("13", "6A", "Inverter 6 input"),
    pin("14", "VCC", "+5 V supply"),
  ],
  hc08: [
    pin("1", "1A", "Gate 1 input A"),
    pin("2", "1B", "Gate 1 input B"),
    pin("3", "1Y", "Gate 1 output"),
    pin("4", "2A", "Gate 2 input A"),
    pin("5", "2B", "Gate 2 input B"),
    pin("6", "2Y", "Gate 2 output"),
    pin("7", "GND", "Ground"),
    pin("8", "3Y", "Gate 3 output"),
    pin("9", "3A", "Gate 3 input A"),
    pin("10", "3B", "Gate 3 input B"),
    pin("11", "4Y", "Gate 4 output"),
    pin("12", "4A", "Gate 4 input A"),
    pin("13", "4B", "Gate 4 input B"),
    pin("14", "VCC", "+5 V supply"),
  ],
  hc32: [
    pin("1", "1A", "Gate 1 input A"),
    pin("2", "1B", "Gate 1 input B"),
    pin("3", "1Y", "Gate 1 output"),
    pin("4", "2A", "Gate 2 input A"),
    pin("5", "2B", "Gate 2 input B"),
    pin("6", "2Y", "Gate 2 output"),
    pin("7", "GND", "Ground"),
    pin("8", "3Y", "Gate 3 output"),
    pin("9", "3A", "Gate 3 input A"),
    pin("10", "3B", "Gate 3 input B"),
    pin("11", "4Y", "Gate 4 output"),
    pin("12", "4A", "Gate 4 input A"),
    pin("13", "4B", "Gate 4 input B"),
    pin("14", "VCC", "+5 V supply"),
  ],
  hc86: [
    pin("1", "1A", "Gate 1 input A"),
    pin("2", "1B", "Gate 1 input B"),
    pin("3", "1Y", "Gate 1 output"),
    pin("4", "2A", "Gate 2 input A"),
    pin("5", "2B", "Gate 2 input B"),
    pin("6", "2Y", "Gate 2 output"),
    pin("7", "GND", "Ground"),
    pin("8", "3Y", "Gate 3 output"),
    pin("9", "3A", "Gate 3 input A"),
    pin("10", "3B", "Gate 3 input B"),
    pin("11", "4Y", "Gate 4 output"),
    pin("12", "4A", "Gate 4 input A"),
    pin("13", "4B", "Gate 4 input B"),
    pin("14", "VCC", "+5 V supply"),
  ],
  hc151: [
    pin("1", "D3", "Data input 3"),
    pin("2", "D2", "Data input 2"),
    pin("3", "D1", "Data input 1"),
    pin("4", "D0", "Data input 0"),
    pin("5", "Y", "Selected data output"),
    pin("6", "W", "Inverted selected data output"),
    pin("7", "G", "Strobe/enable, active LOW"),
    pin("8", "GND", "Ground"),
    pin("9", "C", "Select input C (MSB)"),
    pin("10", "B", "Select input B"),
    pin("11", "A", "Select input A (LSB)"),
    pin("12", "D7", "Data input 7"),
    pin("13", "D6", "Data input 6"),
    pin("14", "D5", "Data input 5"),
    pin("15", "D4", "Data input 4"),
    pin("16", "VCC", "+5 V supply"),
  ],
  hc574: [
    pin("1", "OE", "Output enable, active LOW"),
    pin("2", "D0", "Data input 0"),
    pin("3", "D1", "Data input 1"),
    pin("4", "D2", "Data input 2"),
    pin("5", "D3", "Data input 3"),
    pin("6", "D4", "Data input 4"),
    pin("7", "D5", "Data input 5"),
    pin("8", "D6", "Data input 6"),
    pin("9", "D7", "Data input 7"),
    pin("10", "GND", "Ground"),
    pin("11", "CLK", "Clock input, rising edge"),
    pin("12", "Q7", "Output 7"),
    pin("13", "Q6", "Output 6"),
    pin("14", "Q5", "Output 5"),
    pin("15", "Q4", "Output 4"),
    pin("16", "Q3", "Output 3"),
    pin("17", "Q2", "Output 2"),
    pin("18", "Q1", "Output 1"),
    pin("19", "Q0", "Output 0"),
    pin("20", "VCC", "+5 V supply"),
  ],
  hc125: [
    pin("1", "1OE", "Buffer 1 enable, active LOW"),
    pin("2", "1A", "Buffer 1 input"),
    pin("3", "1Y", "Buffer 1 output"),
    pin("4", "2OE", "Buffer 2 enable, active LOW"),
    pin("5", "2A", "Buffer 2 input"),
    pin("6", "2Y", "Buffer 2 output"),
    pin("7", "GND", "Ground"),
    pin("8", "3Y", "Buffer 3 output"),
    pin("9", "3A", "Buffer 3 input"),
    pin("10", "3OE", "Buffer 3 enable, active LOW"),
    pin("11", "4Y", "Buffer 4 output"),
    pin("12", "4A", "Buffer 4 input"),
    pin("13", "4OE", "Buffer 4 enable, active LOW"),
    pin("14", "VCC", "+5 V supply"),
  ],
  cd40106: [
    pin("1", "1A", "Schmitt inverter 1 input"),
    pin("2", "1Y", "Schmitt inverter 1 output"),
    pin("3", "2A", "Schmitt inverter 2 input"),
    pin("4", "2Y", "Schmitt inverter 2 output"),
    pin("5", "3A", "Schmitt inverter 3 input"),
    pin("6", "3Y", "Schmitt inverter 3 output"),
    pin("7", "GND", "Ground"),
    pin("8", "4Y", "Schmitt inverter 4 output"),
    pin("9", "4A", "Schmitt inverter 4 input"),
    pin("10", "5Y", "Schmitt inverter 5 output"),
    pin("11", "5A", "Schmitt inverter 5 input"),
    pin("12", "6Y", "Schmitt inverter 6 output"),
    pin("13", "6A", "Schmitt inverter 6 input"),
    pin("14", "VCC", "+5 V supply"),
  ],
  cd4093: [
    pin("1", "1A", "NAND 1 input A"),
    pin("2", "1B", "NAND 1 input B"),
    pin("3", "1Y", "NAND 1 output"),
    pin("4", "2Y", "NAND 2 output"),
    pin("5", "2A", "NAND 2 input A"),
    pin("6", "2B", "NAND 2 input B"),
    pin("7", "GND", "Ground"),
    pin("8", "3A", "NAND 3 input A"),
    pin("9", "3B", "NAND 3 input B"),
    pin("10", "3Y", "NAND 3 output"),
    pin("11", "4Y", "NAND 4 output"),
    pin("12", "4A", "NAND 4 input A"),
    pin("13", "4B", "NAND 4 input B"),
    pin("14", "VCC", "+5 V supply"),
  ],
  cd4013: [
    pin("1", "Q1", "Flip-flop 1 Q output"),
    pin("2", "Q1b", "Flip-flop 1 inverted output"),
    pin("3", "CLK1", "Flip-flop 1 clock"),
    pin("4", "RST1", "Flip-flop 1 reset"),
    pin("5", "D1", "Flip-flop 1 data"),
    pin("6", "SET1", "Flip-flop 1 set"),
    pin("7", "GND", "Ground"),
    pin("8", "SET2", "Flip-flop 2 set"),
    pin("9", "D2", "Flip-flop 2 data"),
    pin("10", "RST2", "Flip-flop 2 reset"),
    pin("11", "CLK2", "Flip-flop 2 clock"),
    pin("12", "Q2b", "Flip-flop 2 inverted output"),
    pin("13", "Q2", "Flip-flop 2 Q output"),
    pin("14", "VCC", "+5 V supply"),
  ],
  mcp23008: [
    pin("1", "SCL", "I2C clock"),
    pin("2", "SDA", "I2C data"),
    pin("3", "A2", "Address bit 2"),
    pin("4", "A1", "Address bit 1"),
    pin("5", "A0", "Address bit 0"),
    pin("6", "RESET", "Reset input, active LOW"),
    pin("7", "NC", "No connection"),
    pin("8", "INT", "Interrupt output"),
    pin("9", "VSS", "Ground"),
    pin("10", "GP0", "GPIO 0"),
    pin("11", "GP1", "GPIO 1"),
    pin("12", "GP2", "GPIO 2"),
    pin("13", "GP3", "GPIO 3"),
    pin("14", "GP4", "GPIO 4"),
    pin("15", "GP5", "GPIO 5"),
    pin("16", "GP6", "GPIO 6"),
    pin("17", "GP7", "GPIO 7"),
    pin("18", "VDD", "Positive supply"),
  ],
  ne5532: [
    pin("1", "OUT1", "Amplifier 1 output"),
    pin("2", "1IN-", "Amplifier 1 inverting input"),
    pin("3", "1IN+", "Amplifier 1 non-inverting input"),
    pin("4", "V-", "Negative supply or GND"),
    pin("5", "2IN+", "Amplifier 2 non-inverting input"),
    pin("6", "2IN-", "Amplifier 2 inverting input"),
    pin("7", "OUT2", "Amplifier 2 output"),
    pin("8", "V+", "Positive supply"),
  ],
  tl074: [
    pin("1", "1OUT", "Amplifier 1 output"),
    pin("2", "1IN-", "Amplifier 1 inverting input"),
    pin("3", "1IN+", "Amplifier 1 non-inverting input"),
    pin("4", "V+", "Positive supply"),
    pin("5", "2IN+", "Amplifier 2 non-inverting input"),
    pin("6", "2IN-", "Amplifier 2 inverting input"),
    pin("7", "2OUT", "Amplifier 2 output"),
    pin("8", "3OUT", "Amplifier 3 output"),
    pin("9", "3IN-", "Amplifier 3 inverting input"),
    pin("10", "3IN+", "Amplifier 3 non-inverting input"),
    pin("11", "V-", "Negative supply or GND"),
    pin("12", "4IN+", "Amplifier 4 non-inverting input"),
    pin("13", "4IN-", "Amplifier 4 inverting input"),
    pin("14", "4OUT", "Amplifier 4 output"),
  ],
  l9110s: [
    pin("vcc", "VCC", "Motor power, 2.5 to 12 V."),
    pin("gnd", "GND", "Ground."),
    pin("ia1", "IA1", "Motor A input A."),
    pin("ib1", "IB1", "Motor A input B."),
    pin("ia2", "IA2", "Motor B input A."),
    pin("ib2", "IB2", "Motor B input B."),
    pin("oa1", "OA1", "Motor A output 1."),
    pin("ob1", "OB1", "Motor B output 1."),
    pin("oa2", "OA2", "Motor A output 2."),
    pin("ob2", "OB2", "Motor B output 2."),
  ],
  drv8825: [
    pin("en", "EN", "Enable input, active LOW"),
    pin("ms1", "MS1", "Microstep select 1"),
    pin("ms2", "MS2", "Microstep select 2"),
    pin("ms3", "MS3", "Microstep select 3"),
    pin("rst", "RST", "Reset input, active LOW"),
    pin("slp", "SLP", "Sleep input, active LOW"),
    pin("step", "STEP", "Step pulse input"),
    pin("dir", "DIR", "Direction input"),
    pin("vmot", "VMOT", "Motor supply, 8.2 to 45 V"),
    pin("gnd", "GND", "Motor supply ground"),
    pin("2b", "2B", "Motor coil 2 B"),
    pin("2a", "2A", "Motor coil 2 A"),
    pin("1a", "1A", "Motor coil 1 A"),
    pin("1b", "1B", "Motor coil 1 B"),
    pin("fault", "FLT", "Fault output. HIGH is fine, LOW means too hot or shorted. There is no logic supply pin: the board makes its own."),
    pin("gnd2", "GND2", "Logic ground"),
  ],
  oled128x32: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data line."),
    pin("scl", "SCL", "I2C clock line."),
  ],
  tft144: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("cs", "CS", "SPI chip select, active low."),
    pin("rst", "RST", "Reset, active low."),
    pin("dc", "DC", "Data/command select."),
    pin("mosi", "MOSI", "SPI MOSI data input."),
    pin("sck", "SCK", "SPI clock."),
    pin("led", "LED", "Backlight power in."),
  ],
  tft18: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("cs", "CS", "SPI chip select, active low."),
    pin("rst", "RST", "Reset, active low."),
    pin("dc", "DC", "Data/command select."),
    pin("mosi", "MOSI", "SPI MOSI data input."),
    pin("sck", "SCK", "SPI clock."),
    pin("led", "LED", "Backlight power in."),
  ],
  lcd1602_par: [
    pin("gnd", "VSS", "Ground, 0 V."),
    pin("vcc", "VDD", "Power in, 5 V."),
    pin("v0", "V0", "Contrast. Connect it to the wiper of a 10 kΩ potentiometer between 5 V and GND."),
    pin("rs", "RS", "Chooses between commands (LOW) and characters (HIGH). Any digital pin."),
    pin("rw", "RW", "Read or write. Join it to GND, because you only write to the display."),
    pin("e", "E", "Enable. A pulse here makes the display read its data pins. Any digital pin."),
    pin("d0", "D0", "Data bit 0. Leave it open when you send 4 bits at a time."),
    pin("d1", "D1", "Data bit 1. Leave it open when you send 4 bits at a time."),
    pin("d2", "D2", "Data bit 2. Leave it open when you send 4 bits at a time."),
    pin("d3", "D3", "Data bit 3. Leave it open when you send 4 bits at a time."),
    pin("d4", "D4", "Data bit 4. Needed in 4-bit and in 8-bit use."),
    pin("d5", "D5", "Data bit 5. Needed in 4-bit and in 8-bit use."),
    pin("d6", "D6", "Data bit 6. Needed in 4-bit and in 8-bit use."),
    pin("d7", "D7", "Data bit 7. Needed in 4-bit and in 8-bit use."),
    pin("ledp", "A", "Backlight +. Connect it to 5 V, through about 220 Ω if the board has no resistor of its own."),
    pin("ledn", "K", "Backlight -. Connect it to GND."),
  ],
  seg2: [
    pin("a", "A", "Top segment of both digits. Feed it through a resistor."),
    pin("b", "B", "Upper right segment of both digits. Feed it through a resistor."),
    pin("c", "C", "Lower right segment of both digits. Feed it through a resistor."),
    pin("d", "D", "Bottom segment of both digits. Feed it through a resistor."),
    pin("e", "E", "Lower left segment of both digits. Feed it through a resistor."),
    pin("f", "F", "Upper left segment of both digits. Feed it through a resistor."),
    pin("g", "G", "Middle segment of both digits. Feed it through a resistor."),
    pin("dp", "DP", "Decimal point of both digits. Feed it through a resistor."),
    pin("com1", "COM1", "Common cathode of the left digit. Join it to GND to light that digit."),
    pin("com2", "COM2", "Common cathode of the right digit. Join it to GND to light that digit."),
  ],
  rocker: [
    pin("p1", "1", "Switch terminal 1."),
    pin("p2", "2", "Switch terminal 2."),
  ],
  pushbutton_latch: [
    pin("p1", "1", "Switch terminal 1."),
    pin("p2", "2", "Switch terminal 2."),
  ],
  microswitch: [
    pin("com", "COM", "Common contact."),
    pin("nc", "NC", "Normally closed contact."),
    pin("no", "NO", "Normally open contact."),
  ],
  slide_spdt: [
    pin("1", "1", "Throw 1 (left)."),
    pin("2", "2", "Common."),
    pin("3", "3", "Throw 3 (right)."),
  ],
  dipswitch6: [
    pin("1", "1", "Lever 1, front side. Joined to pin 12 while the lever is ON."),
    pin("2", "2", "Lever 2, front side. Joined to pin 11 while the lever is ON."),
    pin("3", "3", "Lever 3, front side. Joined to pin 10 while the lever is ON."),
    pin("4", "4", "Lever 4, front side. Joined to pin 9 while the lever is ON."),
    pin("5", "5", "Lever 5, front side. Joined to pin 8 while the lever is ON."),
    pin("6", "6", "Lever 6, front side. Joined to pin 7 while the lever is ON."),
    pin("7", "7", "Lever 6, back side. Joined to pin 6 while the lever is ON."),
    pin("8", "8", "Lever 5, back side. Joined to pin 5 while the lever is ON."),
    pin("9", "9", "Lever 4, back side. Joined to pin 4 while the lever is ON."),
    pin("10", "10", "Lever 3, back side. Joined to pin 3 while the lever is ON."),
    pin("11", "11", "Lever 2, back side. Joined to pin 2 while the lever is ON."),
    pin("12", "12", "Lever 1, back side. Joined to pin 1 while the lever is ON."),
  ],
  servo_large: [
    pin("gnd", "GND", "Ground."),
    pin("sig", "SIG", "Control signal, 0 to 5 V sets the angle."),
    pin("vcc", "VCC", "Motor power, 4.8 to 6.8 V."),
  ],
  blower: [
    pin("pos", "+", "Positive supply, 12 V."),
    pin("neg", "-", "Ground."),
  ],
  electromagnet: [
    pin("pos", "+", "Coil positive."),
    pin("neg", "-", "Coil negative."),
  ],
  peltier: [
    pin("pos", "+", "Positive DC input."),
    pin("neg", "-", "Negative DC input."),
  ],
  lock_solenoid: [
    pin("pos", "+", "Coil positive, 12 V."),
    pin("neg", "-", "Coil negative."),
  ],
  lm7905: [
    pin("gnd", "GND", "Ground, 0 V."),
    pin("in", "IN", "Negative input, -7 to -35 V. The metal tab is joined to it, so never let the tab touch ground."),
    pin("out", "OUT", "Regulated -5 V output."),
  ],
  lm7912: [
    pin("gnd", "GND", "Ground, 0 V."),
    pin("in", "IN", "Negative input, -14 to -35 V. The metal tab is joined to it, so never let the tab touch ground."),
    pin("out", "OUT", "Regulated -12 V output."),
  ],
  lm337: [
    pin("adj", "ADJ", "Sets the output voltage. In this editor join it to ground."),
    pin("in", "IN", "Negative input voltage. The metal tab is joined to it."),
    pin("out", "OUT", "Negative regulated output."),
  ],
  solar12: [
    pin("neg", "-", "Negative panel lead."),
    pin("pos", "+", "Positive panel lead."),
  ],
  usbpd: [
    pin("pos", "+", "Positive DC output at the selected PD voltage."),
    pin("neg", "-", "Negative DC output."),
  ],
  ubec5v: [
    pin("inp", "IN+", "Input positive, 7 to 26 V."),
    pin("inn", "IN-", "Input negative/ground."),
    pin("outp", "OUT+", "Regulated +5 V output."),
    pin("outn", "OUT-", "Output ground."),
  ],
  lifepo4: [
    pin("neg", "-", "Negative terminal."),
    pin("pos", "+", "Positive terminal, +3.2 V nominal."),
  ],
  nimh_pack: [
    pin("neg", "-", "Negative lead, black."),
    pin("pos", "+", "Positive lead, red."),
  ],
  powerbank: [
    pin("neg", "-", "Negative output."),
    pin("pos", "+", "Positive 5 V output."),
  ],
  hc12: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial transmit output."),
    pin("rxd", "RXD", "Serial receive input."),
  ],
  fram: [
    pin("vcc", "VCC", "Power in, 2.7 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("wp", "WP", "Write protect input."),
  ],
  sim7600: [
    pin("vcc", "VCC", "Power in, 3.8 to 5.5 V at up to 2 A."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output (5 V logic)."),
    pin("rxd", "RXD", "Serial RX input (5 V logic)."),
    pin("pwr", "PWR", "Power-on/ignition input."),
    pin("ri", "RI", "Ring indicator, LOW on incoming call."),
  ],
  e32: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "UART transmit output."),
    pin("rxd", "RXD", "UART receive input."),
    pin("m0", "M0", "Mode select 0."),
    pin("m1", "M1", "Mode select 1."),
    pin("aux", "AUX", "Busy/status output."),
  ],
  rtc_pcf8523: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("int", "INT", "Alarm interrupt, active LOW."),
  ],
  ds18b20_probe: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("data", "DATA", "1-Wire bidirectional data line."),
  ],
  pt100: [
    pin("p1", "1", "One side of the PT100 element."),
    pin("p2", "2", "The other side; resistance changes with temperature."),
  ],
  mq9: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("do", "DO", "Digital output, LOW when gas passes the trimmer."),
    pin("ao", "AO", "Analog output, rises with gas concentration."),
  ],
  mq131: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("do", "DO", "Digital output, LOW above the trimmer setting."),
    pin("ao", "AO", "Analog output, rises with ozone level."),
  ],
  mpx5010: [
    pin("vcc", "VCC", "Power in, 4.75 to 5.25 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog output, 0.2 V at 0 kPa to 4.7 V at 10 kPa."),
  ],
  acs758: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog output, 2.5 V at zero, 40 mV per amp."),
  ],
  ina226: [
    pin("vcc", "VCC", "Power in, 3 to 5.5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("inp", "IN+", "Current input positive (shunt high side)."),
    pin("inn", "IN-", "Current input negative (load side)."),
    pin("alert", "ALERT", "Alert output, open drain."),
  ],
  zmpt101b: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog output centered near 2.5 V."),
  ],
  sct013: [
    pin("vcc", "VCC", "Burden board power, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog output centered at 2.5 V."),
  ],
  pzem004t: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial TX output (3.3 V)."),
    pin("rxd", "RXD", "Serial RX input (3.3 V)."),
  ],
  as7341: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("int", "INT", "Interrupt output."),
  ],
  pmw3901: [
    pin("vcc", "VCC", "Power in, 3.3 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("cs", "CS", "SPI chip select."),
    pin("sck", "SCK", "SPI clock."),
    pin("mosi", "MOSI", "SPI data in."),
    pin("miso", "MISO", "SPI data out."),
    pin("int", "INT", "Motion interrupt output."),
  ],
  linearray8: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("s1", "S1", "Sensor 1 output (left)."),
    pin("s2", "S2", "Sensor 2 output."),
    pin("s3", "S3", "Sensor 3 output."),
    pin("s4", "S4", "Sensor 4 output."),
    pin("s5", "S5", "Sensor 5 output."),
    pin("s6", "S6", "Sensor 6 output."),
    pin("s7", "S7", "Sensor 7 output."),
    pin("s8", "S8", "Sensor 8 output (right)."),
  ],
  hall_linear: [
    pin("vcc", "VCC", "Power in, 4.5 to 6 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog output, rests at half the supply."),
  ],
  emg: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog muscle activity envelope."),
  ],
  gsr: [
    pin("vcc", "VCC", "Power in, 3.3 to 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog skin-conductance output."),
  ],
  ld2410: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("txd", "TXD", "Serial data output (3.3 V)."),
    pin("rxd", "RXD", "Serial data input (3.3 V)."),
    pin("out", "OUT", "Presence output, HIGH when a person is detected."),
  ],
  anemometer: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog wind-speed output, 0 to 5 V."),
  ],
  windvane: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog wind-direction output."),
  ],
  raingauge: [
    pin("vcc", "VCC", "Power in, 5 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("out", "OUT", "Analog rainfall-rate output."),
  ],
  mlx90640: [
    pin("vcc", "VCC", "Power in, 3.3 V."),
    pin("gnd", "GND", "Ground, 0 V."),
    pin("sda", "SDA", "I2C data."),
    pin("scl", "SCL", "I2C clock."),
    pin("int", "INT", "Interrupt output."),
  ],
};
PINOUT.halfboard = PINOUT.breadboard;
PINOUT.miniboard = PINOUT.breadboard.slice(2);
PINOUT.cable = PINOUT.wire;

const NO_HOLES = 'It has no pins. The pads are not joined to each other, and nothing conducts here in this editor.';
const CHIP = 'The dot and the notch mark pin 1, on a real chip too.';
const VARIES = 'The order differs between modules, so follow the letters printed on yours.';
const TO220 = 'Left to right, with the writing towards you. The metal tab is joined to the middle leg.';
const SCREEN = 'These are the pins the editor gives this screen. A real one talks over SPI and has more pins, such as CS, DC, RST, DIN, CLK and LED. Look up the pinout of yours before you wire it.';
const SIMPLE = 'These are the pins the editor gives this board. A real one has other pin names, so look up its own pinout before you build it.';

/** a line above the drawing: what differs on a real part, or why it has no pins */
export const PIN_NOTE = {
  solderboard: 'It has no pins. On a real one the strips are joined as on a breadboard. In this editor nothing conducts here.',
  perfboard: NO_HOLES, protoboard: NO_HOLES,
  breadboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  halfboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  miniboard: 'It has holes instead of pins. These are the holes that are joined inside.',
  arduino: 'These are the pins the editor gives this board. A real Uno has the same names, but on four separate headers, with more GND pins and also RESET, IOREF and AREF. Follow the names printed on yours.',
  leonardo: 'These are the pins the editor gives this board. A real Leonardo has the same names, but on four separate headers, with more GND pins and separate SDA and SCL. Follow the names printed on yours.',
  nano: 'These are the pins the editor gives this board. A real Nano has 30 pins in another order, and also A6 and A7. Follow the names printed on yours.',
  m2560: 'These are the pins the editor gives this board. A real Mega has many more, and its I²C and SPI pins are among those.',
  esp32: SIMPLE, esp8266: SIMPLE, pico: SIMPLE,
  mosfet: 'This is the order of a 2N7000. Other MOSFETs differ, and most big ones have gate, drain, source.',
  ic14: 'The gates sit in a different order on some of these chips. The drawing shows the 7400. On the 7402 each output comes before its inputs: 1, 4, 10 and 13 are outputs.',
  dipswitch: 'Two pins for each lever, one on each side.', dipswitch8: 'Two pins for each lever, one on each side.',
  pushbutton: 'Four legs, but only two sides.', led: 'Look at the length of the legs, or feel for the flat side of the rim.',
};
for (const t of ['timer555', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'lm393', 'atmega328p', 'optocoupler', 'uln2003', 'shift595', 'counter4017',
  'lm741', 'lm324', 'lm386', 'cd4051', 'hc138', 'lm339', 'lm311', 'tl072', 'tl081', 'cd4052', 'cd4066', 'hc165', 'hc245', 'hc573', 'uln2803', 'sn754410', 'mcp3008', 'max232', 'max485',
  'pcf8574', 'lm3914', 'op07', 'ds1307', 'tc4427', 'optotriac', 'hc00', 'hc04', 'hc08', 'hc32', 'hc86', 'hc151', 'hc574', 'hc125', 'cd40106', 'cd4093', 'cd4013', 'mcp23008', 'ne5532', 'tl074']) PIN_NOTE[t] = CHIP;
for (const t of ['irfz44n', 'irf9540', 'tip31', 'tip32', 'tip122', 'tip127', 'igbt', 'tip41', 'tip42', 'irf4905', 'triac', 'lm7905', 'lm7912', 'lm337']) PIN_NOTE[t] = TO220;
for (const t of ['pir', 'hcsr501', 'ir', 'sound', 'soil', 'hall', 'dht11', 'dht22', 'mq2', 'mq135', 'rotaryencoder', 'joystick', 'rfid', 'oled096', 'oled130', 'captouch', 'relay', 'neopixel', 'hc05', 'ds3231', 'microsd', 'flame', 'water', 'turbidity', 'linefinder', 'tds', 'vibration', 'buck', 'rain']) PIN_NOTE[t] = VARIES;
for (const t of ['tft24', 'tft35', 'nokia5110', 'epaper']) PIN_NOTE[t] = SCREEN;
const ROWS6 = 'Two rows of three. Front row, left to right: 1, 2, 3. Back row: 4, 5, 6. Pins 2 and 5 are the middle ones of the two poles.';
PIN_NOTE.bd139 = PIN_NOTE.bd140 = 'Left to right, with the writing towards you. This order is not the same as on a TIP31.';
PIN_NOTE.jfet = 'Left to right, with the flat side towards you. This is the order of a 2N5457; other JFETs differ.';
for (const t of ['lm7809', 'lm7812']) PIN_NOTE[t] = TO220;
PIN_NOTE.bmp280 = 'The order differs between modules. Boards with six pins also have CSB and SDO, which choose between I²C and SPI and set the address.';
PIN_NOTE.nrf24 = 'These pins are in one row here. A real module has two rows of four, so follow the pinout of yours.';
PIN_NOTE.rgbled = 'The longest leg is always the common one. The order of the colours differs between makers, so test each leg with a resistor.';
PIN_NOTE.l298n = 'Real modules are laid out in another way and also have a +5 V terminal for the logic. A jumper on the board decides if it gives 5 V or needs it.';
PIN_NOTE.boost = 'IN+ and IN- are on the input side, and OUT- and OUT+ are on the output side. The two - pads are joined on the board.';
PIN_NOTE.irreceiver = 'Some other IR receivers use a different order, so check yours.';
PIN_NOTE.adxl335 = 'Other GY-61 boards order the pins differently, so follow the letters printed on yours.';
PIN_NOTE.bme280 = 'Left to right, seen from the front: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.';
PIN_NOTE.ph = 'Left to right on this board: TO, DO, PO, GND, GND, VCC. Check the letters printed beside the pins, because some boards order them differently.';
PIN_NOTE.mpu6050 = 'Left to right, seen from the front: VCC, GND, SCL, SDA, XDA, XCL, AD0, INT. Follow the letters printed on yours.';
PIN_NOTE.acs712 = 'Left to right: IP+, IP-, VCC, OUT, GND. The IP+ and IP- pins are the current path; real boards use screw terminals for them.';
PIN_NOTE.gps = 'Left to right, seen from the front: VCC, RX, TX, GND. Some boards order them differently, so follow the letters printed on yours.';
PIN_NOTE.laser = 'Left to right: S, NC, GND. The middle pin is not connected on most KY-008 boards.';
PIN_NOTE.lm35 = 'Left to right, with the flat face towards you: VCC, OUT, GND.';
PIN_NOTE.mhz19 = 'Left to right on this module: VIN, GND, TX, RX, PWM, HD, VO. Follow the letters printed on yours.';
PIN_NOTE.pulse = 'The round board prints +, -, S. Connect + to 5 V, - to GND and S to an analog pin.';
PIN_NOTE.tcs34725 = 'Left to right: VCC, GND, SDA, SCL, INT, LED. Some boards order them differently, so follow the letters printed on yours.';
PIN_NOTE.carchassis = 'Left to right: LEFT +, LEFT -, RIGHT +, RIGHT -. Left and right are as seen by a driver looking forward.';
PIN_NOTE.droneframe = 'Left to right: +, -, 1, 2, 3, 4. The yellow stripe marks the front.';
PIN_NOTE.dronemotor = 'Left to right: SIG, +, -. Connect + and - to the battery and SIG to a flight controller or RC receiver output.';
PIN_NOTE.flightcontroller = 'Left to right: VCC, GND, SDA, SCL, M1, M2, M3, M4. The board prints the pin names.';
PIN_NOTE.gearmotor = 'Two leads: + and -. Swap them to reverse the wheel.';
PIN_NOTE.linefinder = 'Left to right: VCC, GND, DO, AO. Look for the letters printed on the board.';
PIN_NOTE.rcreceiver = 'Left to right: VCC, GND, CH1, CH2, CH3, CH4. Some receivers have a different connector layout, so follow the labels on yours.';
PIN_NOTE.sht31 = "Left to right: VCC, GND, SDA, SCL. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.bh1750 = "Left to right: VCC, GND, SCL, SDA, ADDR. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.vl53l0x = "Left to right: VCC, GND, SDA, SCL, XSHUT, GPIO. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.max30102 = "Left to right: VCC, GND, SDA, SCL, INT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.mlx90614 = "Left to right: VCC, GND, SDA, SCL. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.sgp30 = "Left to right: VCC, GND, SDA, SCL. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.hmc5883l = "Left to right: VCC, GND, SCL, SDA, DRDY. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.apds9960 = "Left to right: VCC, GND, SDA, SCL, INT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.mq3 = "Left to right: VCC, GND, DO, AO. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.mq7 = "Left to right: VCC, GND, DO, AO. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.uv = "Left to right: VCC, GND, OUT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.dust = "Left to right: V-LED, LED-GND, LED, GND, OUT, VCC. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.ina219 = "Left to right: VCC, GND, SDA, SCL, IN+, IN−. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.voltagesensor = "Left to right: VCC, GND, SIG, GND. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.hx711 = "Left to right: VCC, GND, DT, SCK. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.soilcap = "Left to right: VCC, GND, OUT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.waterflow = "Left to right: VCC, GND, SIG. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.amg8833 = "Left to right: VCC, GND, SDA, SCL, INT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.ads1115 = "Left to right: VDD, GND, SCL, SDA, ADDR, ALRT, A0, A1, A2, A3. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.mcp4725 = "Left to right: VCC, GND, SDA, SCL, OUT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.tm1637 = "Left to right: VCC, GND, DIO, CLK. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.max7219seg = "Left to right: VCC, GND, DIN, CS, CLK. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.keypad43 = "The seven pins are the four rows and three columns of the membrane keypad. Follow the labels printed on the ribbon.";
PIN_NOTE.servo360 = "Left to right: GND, VCC, SIG. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.linearactuator = "Left to right: +, −. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.usbc = "Left to right: −, +. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.ams1117 = "Left to right: IN, GND, OUT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.eeprom = "Left to right: VCC, GND, SDA, SCL, WP. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.canbus = "Left to right: VCC, GND, CS, SO, SI, SCK, INT. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.pn532 = "Left to right: VCC, GND, SDA, SCL, IRQ, RST. Follow the labels printed on your board, because some modules order the pins differently.";
PIN_NOTE.usbttl = "Left to right: GND, CTS, VCC, TXD, RXD, DTR. Follow the labels on your adapter, because other adapters order the pins differently.";

PIN_NOTE.resnet = "Left to right: 1, 2, 3, 4, 5, 6, 7, 8, 9. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.choke = "Left to right: 1, 2, 3, 4. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ws2812 = "Left to right: VCC, GND, DIN, DOUT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.a4988 = 'The module has two rows of pins. Follow the labels printed on the board.';
PIN_NOTE.tb6612 = 'The module has two rows of pins. Follow the labels printed on the board.';
PIN_NOTE.tl431 = "Left to right, with the flat side towards you: REF, Anode, Cathode.";
PIN_NOTE.lcd12864 = "Left to right: VCC, GND, SCK, SDA, RST, DC, CS. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ht16k33 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.tm1638 = "Left to right: VCC, GND, STB, CLK, DIO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.toggle6 = ROWS6;
PIN_NOTE.slide6 = ROWS6;
PIN_NOTE.footswitch = "Left to right: 1, 2. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.keyswitch = "Left to right: 1, 2. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.pushbutton_illum = "Two rows of three. Front row, left to right: 1A, LED+, 2A. Back row: 1B, LED−, 2B. Real buttons differ, so look for the marks beside the legs.";
PIN_NOTE.relay2 = "Left to right: VCC, GND, IN1, IN2, COM1, NO1, NC1, COM2, NO2, NC2. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ssr = "Left to right: IN+, IN−, OUT1, OUT2. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.solenoidvalve = "Left to right: +, −. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.motor_encoder = "Left to right: +, −, VCC, GND, A, B. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.stepper_nema17 = "Left to right: A1, A2, B1, B2. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.peristalticpump = "Left to right: +, −. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.siren = "Left to right: +, −. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.lipo4s = "Left to right: −, +. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.lipo6s = "Left to right: −, +. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.tp4056 = "Left to right: IN+, IN−, B+, B−. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.sla12 = "Left to right: −, +. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.wall12v = "Left to right: −, +. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.buckboost = "Left to right: IN+, IN−, OUT−, OUT+. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.esp01 = 'The module has two rows of pins. Follow the labels printed on the board.';
PIN_NOTE.hm10 = "Left to right: VCC, GND, TXD, RXD, STATE, BRK. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.hc06 = "Left to right: VCC, GND, TXD, RXD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.gsm = "Left to right: VCC, GND, TXD, RXD, RST, RI. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.lora = "Left to right: VCC, GND, NSS, SCK, MOSI, MISO, DIO0, RST. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.fingerprint = "Left to right: VCC, GND, TXD, RXD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.flash = "Left to right: VCC, GND, CS, CLK, MOSI, MISO, WP, HOLD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.mq4 = "Left to right: VCC, GND, DO, AO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.mq5 = "Left to right: VCC, GND, DO, AO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.mq8 = "Left to right: VCC, GND, DO, AO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.sharp = "Left to right: VCC, GND, OUT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.us100 = "Left to right: VCC, GND, TRIG, ECHO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.pms5003 = "Left to right: VCC, GND, TXD, RXD, SET. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.scd30 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.max6675 = "Left to right: GND, VCC, SCK, CS, SO. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.max31865 = "Left to right: VIN, GND, SCK, SDO, SDI, CS. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.mpu9250 = "Left to right: VCC, GND, SCL, SDA, XDA, XCL, AD0, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.icm20948 = "Left to right: VCC, GND, SDA, SCL, INT, FSYNC, AD0, NCS. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ms5611 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.bmp390 = "Left to right: VCC, GND, SDA, SCL, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.bme680 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.aht20 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.sht40 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.tmp117 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.tsl2591 = "Left to right: VCC, GND, SDA, SCL, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.adxl345 = "Left to right: VCC, GND, SDA, SCL, CS, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.vl53l1x = "Left to right: VCC, GND, SDA, SCL, XSHUT, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.as5600 = "Left to right: VCC, GND, SDA, SCL, OUT, DIR. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.rcwl0516 = "Left to right: VCC, GND, OUT, CDS, 3V3. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.knock = "Left to right: VCC, GND, OUT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.max4466 = "Left to right: VCC, GND, OUT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ad8232 = "Left to right: GND, VCC, OUT, LO-, LO+, SDN. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.tfmini = "Left to right: VCC, GND, TXD, RXD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.loadcell = "Left to right: E+, E-, A+, A-. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.lcd1602_3v3 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.drv8825 = 'Two rows of eight, as on an A4988, but where that one has VDD this one has FAULT.';
PIN_NOTE.lcd1602_par = 'Pin 1 is at the left end, seen from the front. Nearly every 16x2 display has this order.';
PIN_NOTE.oled128x32 = "Left to right: VCC, GND, SDA, SCL. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.hc12 = "Left to right: VCC, GND, TXD, RXD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.fram = "Left to right: VCC, GND, SDA, SCL, WP. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.sim7600 = "Left to right: VCC, GND, TXD, RXD, PWR, RI. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.e32 = "Left to right: VCC, GND, TXD, RXD, M0, M1, AUX. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.rtc_pcf8523 = "Left to right: VCC, GND, SDA, SCL, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ina226 = "Left to right: VCC, GND, SDA, SCL, IN+, IN-, ALERT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.pzem004t = "Left to right: VCC, GND, TXD, RXD. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.as7341 = "Left to right: VCC, GND, SDA, SCL, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.ld2410 = "Left to right: VCC, GND, TXD, RXD, OUT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.mlx90640 = "Left to right: VCC, GND, SDA, SCL, INT. Some boards order the pins differently, so follow the letters printed on yours.";
PIN_NOTE.l9110s = 'Two rows: VCC, GND, IA1, IB1, IA2, IB2 on one side and motor outputs OA1, OB1, OA2, OB2 on the other.';
/** parts whose pins have numbers; on the others the number is left out */
export const NUMBERED = new Set(['atmega328p', 'timer555', 'ic14', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'lm393', 'sevenseg', 'dipswitch', 'dipswitch8', 'optocoupler', 'uln2003', 'shift595', 'counter4017', 'bargraph', 'lm741', 'lm324', 'lm386', 'cd4051', 'hc138', 'lm339', 'lm311', 'tl072', 'tl081', 'cd4052', 'cd4066', 'hc165', 'hc245', 'hc573', 'uln2803', 'sn754410', 'mcp3008', 'max232', 'max485', 'pcf8574', 'lm3914', 'op07', 'ds1307', 'tc4427', 'optotriac', 'hc00', 'hc04', 'hc08', 'hc32', 'hc86', 'hc151', 'hc574', 'hc125', 'cd40106', 'cd4093', 'cd4013', 'mcp23008', 'ne5532', 'tl074', 'drv8825']);
