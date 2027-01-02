"""What is on every circuit board, in one place.

Units are breadboard holes (2.54 mm). x runs right, y runs to the back of the part.
part_art.py draws the board picture from this (tracks, pads, printed names) and
remodel_parts.py stands the real 3D components on the same spots, so the two always match.

A component is (kind, x, y, turn in degrees, options).
"""

INK = {
    "blue": (16, 62, 138), "navy": (14, 44, 104), "green": (18, 98, 56), "teal": (0, 116, 128), "red": (158, 28, 26),
    "purple": (74, 34, 118), "black": (24, 26, 30), "white": (228, 230, 230),
}


def pads(kind, o):
    """solder pads (x, y, w, h) under a component, and its printed outline (w, h)"""
    if kind in ("r", "c", "led"):
        return [(-0.36, 0, 0.3, 0.42), (0.36, 0, 0.3, 0.42)], (1.12, 0.6)
    if kind == "soic":
        n, w, d = o.get("n", 8) // 2, o.get("w", 1.1), o.get("d", 1.3)
        s = d * 0.78 / max(1, n - 1)
        return [(sx * (w / 2 + 0.14), (i - (n - 1) / 2) * s, 0.34, min(0.16, s * 0.6)) for sx in (-1, 1) for i in range(n)], None
    if kind == "qfp":
        n, s = o.get("n", 8), o.get("s", 1.6)
        p = s * 0.82 / (n - 1)
        out = []
        for i in range(n):
            t = (i - (n - 1) / 2) * p
            out += [(sx * (s / 2 + 0.13), t, 0.3, p * 0.55) for sx in (-1, 1)] + [(t, sy * (s / 2 + 0.13), p * 0.55, 0.3) for sy in (-1, 1)]
        return out, None
    if kind == "sot23":
        return [(-0.2, -0.24, 0.18, 0.2), (0.2, -0.24, 0.18, 0.2), (0, 0.24, 0.18, 0.2)], None
    if kind == "sot223":
        return [(-0.45, -0.62, 0.24, 0.3), (0, -0.62, 0.24, 0.3), (0.45, -0.62, 0.24, 0.3), (0, 0.62, 0.8, 0.34)], None
    if kind == "xtal":
        return [(-0.5, 0, 0.3, 0.3), (0.5, 0, 0.3, 0.3)], (o.get("w", 1.5) + 0.14, 0.72)
    if kind == "ecap":
        r = o.get("r", 0.45)
        return [(-r * 0.9, 0, r * 0.7, r * 0.5), (r * 0.9, 0, r * 0.7, r * 0.5)], None
    if kind == "trim":
        return [], (0.98, 0.98)
    if kind == "tact":
        s = o.get("s", 0.8)
        return [(sx * (s / 2 + 0.08), sy * s * 0.32, 0.22, 0.2) for sx in (-1, 1) for sy in (-1, 1)], None
    if kind == "castle":
        n, w, d = o["n"], o["w"], o["d"]
        s = d * 0.86 / (n - 1)
        return [(sx * (w / 2 + 0.05), (i - (n - 1) / 2) * s, 0.34, s * 0.62) for sx in (-1, 1) for i in range(n)], None
    return [], None


def row(names, x0, y, pitch=1.0):
    return [(x0 + i * pitch, y, n) for i, n in enumerate(names)]


def corners(w, d, inset=0.31, cx=0, cy=0, r=0.14):
    return [(cx + sx * (w / 2 - inset), cy + sy * (d / 2 - inset), r) for sx in (-1, 1) for sy in (-1, 1)]


def small(w, d, ink, pins, comps=(), silk=(), cx=0.0, holes=True, names=True, **more):
    """a sensor-sized module: one row of pins through the middle of the board"""
    xs = [p[0] for p in pins]
    b = dict(w=w, d=d, cx=cx, cy=0.0, ink=ink, pins=[(x, 0, n) for x, n in pins], comps=list(comps), silk=list(silk),
             holes=corners(w, d, cx=cx) if holes is True else (holes or []), names=0.46 if names else 0)
    b.update(more)
    return b


def P(names, x0):
    return [(x0 + i, n) for i, n in enumerate(names.split() if isinstance(names, str) else names)]


BOARDS = {}

BOARDS["adxl335"] = small(6.0, 4.2, "blue", P("VCC X Y Z GND ST", -2.5), [
    ("qfp", 0.25, 1.35, 0, dict(n=4, s=1.15)), ("sot23", -2.05, 1.4, 0, {}), ("c", 1.45, 1.45, 0, {}), ("c", 1.95, 1.45, 0, {})],
    [("ADXL335", 0, -1.05, 0.3), ("3-AXIS", 0, -1.48, 0.2)], holes=corners(6.0, 4.2, 0.32))
BOARDS["bme280"] = small(3.8, 3.2, "blue", P("VCC GND SDA SCL", -1.5), [
    ("c", -1.15, -0.62, 90, {}), ("c", 1.15, -0.62, 90, {}), ("r", 0.62, 1.12, 0, {}), ("r", -0.62, 1.12, 0, {})],
    [("BME280", 0, -1.42, 0.24)], holes=[(-1.5, 1.2, 0.2), (1.5, 1.2, 0.2)])
BOARDS["bmp280"] = small(3.8, 3.2, "purple", P("VCC GND SDA SCL", -1.5), [
    ("c", -1.15, -0.62, 90, {}), ("c", 1.15, -0.62, 90, {}), ("r", 0.62, 1.12, 0, {}), ("r", -0.62, 1.12, 0, {})],
    [("BMP280", 0, -1.42, 0.24)], holes=[(-1.5, 1.2, 0.2), (1.5, 1.2, 0.2)])
BOARDS["boost"] = small(10.2, 5.2, "blue", [(-3.5, "IN+"), (-2.5, "IN-"), (2.5, "OUT-"), (3.5, "OUT+")], [
    ("ecap", -4.25, 1.75, 0, dict(r=0.42, h=0.95)), ("ecap", 4.25, 1.75, 0, dict(r=0.42, h=0.95)),
    ("c", -4.2, 0.9, 0, {}), ("c", 4.25, 0.9, 0, {})],
    [("MT3608", 0.2, -1.6, 0.3)], names=0.42)
BOARDS["captouch"] = small(4.8, 4.0, "red", P("VCC GND SIG", -1), [
    ("soic", 1.5, 1.05, 0, dict(n=6, w=0.55, d=0.62)), ("led", -1.45, 1.35, 0, dict(c="red")), ("c", 0.35, 1.35, 0, {}), ("r", -0.35, 0.95, 0, {})],
    [("TOUCH", 0, -1.78, 0.24)], art="touch")
BOARDS["dht11"] = small(5.4, 3.6, "blue", P("VCC DATA GND", -1), [
    ("r", -1.55, 1.05, 0, {}), ("c", 1.55, 1.05, 0, {}), ("led", 0.0, 1.35, 0, dict(c="red"))],
    [("DHT11", -1.95, -0.15, 0.3)])
BOARDS["ds3231"] = small(5.9, 4.5, "navy", P("32K SQW SCL SDA VCC GND", -2.5), [
    ("soic", 1.2, 1.42, 90, dict(n=16, w=0.85, d=1.35, t="DS3231")), ("soic", -1.0, 1.42, 90, dict(n=8, w=0.6, d=0.7)),
    ("r", -2.1, 1.25, 0, {}), ("led", 2.2, 1.3, 90, dict(c="red")), ("c", -0.05, 1.25, 90, {})], [("DS3231", -1.85, -2.0, 0.2)])
BOARDS["hall"] = small(4.4, 3.6, "blue", P("VCC GND OUT", -1), [
    ("soic", 1.25, 1.1, 0, dict(n=8, w=0.62, d=0.75, t="LM393")), ("led", -1.35, 1.25, 0, dict(c="green")), ("r", 0.0, 1.3, 0, {}),
    ("trim", 1.3, -0.95, 0, {}), ("r", -1.35, -1.15, 90, {})], [("HALL", -0.05, -1.55, 0.26)])
BOARDS["hc05"] = small(6.3, 3.8, "blue", P("VCC GND TXD RXD STATE EN", -2.5), [
    ("castle", -0.45, -0.98, 90, dict(n=12, w=1.3, d=4.0)), ("led", 2.45, -0.8, 90, dict(c="red")), ("sot23", 2.45, 1.2, 0, {}),
    ("c", 1.45, 1.25, 0, {}), ("r", -1.4, 1.25, 0, {}), ("tact", -2.5, 1.2, 0, dict(s=0.7))], [("HC-05", 0.1, 1.3, 0.32)])
BOARDS["hcsr501"] = small(4.9, 5.2, "green", P("VCC OUT GND", -1), [
    ("trim", -1.35, 1.75, 0, dict(c="orange")), ("trim", 0.0, 1.75, 0, dict(c="orange")), ("ecap", 1.45, 1.6, 0, dict(r=0.42, h=0.9)),
    ("sot23", -2.0, 0.95, 0, {}), ("r", 2.0, 0.55, 90, {})], [("HC-SR501", 0, 1.05, 0.26)])
BOARDS["ir"] = small(4.6, 3.6, "blue", P("VCC GND OUT", -1), [
    ("soic", -0.35, 1.22, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.55, 1.15, 0, {}), ("led", -1.65, 1.15, 90, dict(c="red")),
    ("led", 1.9, -0.55, 90, dict(c="green")), ("r", -1.8, -0.6, 90, {})], [], holes=[(-1.95, -1.45, 0.14), (1.95, -1.45, 0.14)])
BOARDS["joystick"] = small(5.6, 4.9, "black", P("VCC GND VRX VRY SW", -2), [
    ("r", 2.2, 1.35, 90, {})], [("JOYSTICK", 0, 1.95, 0.3)], names=0.46)
BOARDS["microsd"] = small(5.9, 3.8, "blue", P("VCC GND CS MOSI CLK MISO", -2.5), [
    ("sot223", 1.7, 1.2, 90, dict(t="AMS1117")), ("soic", -1.7, 1.2, 90, dict(n=14, w=0.62, d=1.2, t="LVC125A")), ("c", 0.25, 1.35, 0, {}),
    ("r", 0.25, 0.95, 0, {})], [("microSD", -1.78, -1.62, 0.22)])
BOARDS["mq2"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-2", 1.2, -2.1, 0.3)], cx=-0.5)
BOARDS["mq135"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-135", 1.15, -2.1, 0.24)], cx=-0.5)
BOARDS["mpu6050"] = small(8.0, 5.6, "blue", P("VCC GND SCL SDA XDA XCL AD0 INT", -3.5), [
    ("qfp", -0.3, 1.55, 0, dict(n=4, s=1.35, t="MPU")), ("sot23", 2.2, 2.05, 0, {}), ("c", 2.2, 1.55, 0, {}),
    ("c", -2.6, 2.05, 0, {}), ("r", -2.6, 1.35, 0, {}), ("led", 3.0, 1.05, 90, dict(c="green"))],
    [("MPU6050", 0, -1.15, 0.28), ("GY-521", 0, -1.62, 0.22)], names=0.34, holes=corners(8.0, 5.6, 0.34))
BOARDS["nrf24"] = small(7.72, 4.0, "black", P("GND VCC CE CSN SCK MOSI MISO IRQ", -3.5), [
    ("qfp", -0.9, -1.0, 0, dict(n=5, s=0.95, t="nRF24L01")), ("xtal", -2.6, -1.0, 0, dict(w=1.3)), ("c", 0.35, -0.75, 90, {}), ("c", 0.95, -1.1, 0, {}),
    ("c", 0.35, -1.5, 0, {}), ("r", -1.3, 1.2, 0, {}), ("c", 1.3, 1.2, 0, {})], [("nRF24L01+", 0, 1.62, 0.26)], art="antenna",
    ant=(1.55, -1.65, 3.5, -0.55))
BOARDS["ph"] = small(8.0, 5.8, "blue", P("TO DO PO GND GND VCC", -2.5), [
    ("trim", -1.9, 1.72, 0, {}), ("trim", -0.55, 1.72, 0, {}), ("soic", 2.35, 1.5, 90, dict(n=8, w=0.62, d=0.95, t="TL082")),
    ("c", 1.15, 1.85, 0, {}), ("r", 1.15, 1.15, 0, {}), ("led", 3.2, 1.1, 90, dict(c="red")), ("r", 3.2, 1.85, 90, {})],
    [("PH-4502C", -0.2, -1.35, 0.26)], holes=corners(8.0, 5.8, 0.34))
BOARDS["pir"] = small(4.9, 5.2, "green", P("VCC OUT GND", -1), [
    ("soic", -1.3, 1.6, 90, dict(n=16, w=0.7, d=1.4, t="BISS0001")), ("ecap", 1.6, 1.55, 0, dict(r=0.42, h=0.85)), ("r", 0.35, 1.5, 90, {})],
    [("PIR", 0, 2.15, 0.28)])
BOARDS["rain"] = small(5.0, 4.2, "blue", P("VCC GND DO AO", -1.5), [
    ("soic", -0.4, 1.45, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.5, 1.4, 0, {}), ("led", -1.8, 1.45, 90, dict(c="red")),
    ("led", -1.9, -0.85, 90, dict(c="green")), ("r", 0.9, -0.85, 0, {})],
    [("RAIN", 0.25, -1.3, 0.24)], holes=corners(5.0, 4.2, 0.3) + [(-0.9, -1.75, 0.11), (0.9, -1.75, 0.11)])
BOARDS["relay"] = small(8.6, 5.9, "blue", [], [
    ("r", -2.55, -1.2, 90, {}), ("led", -2.55, -2.3, 90, dict(c="red")), ("led", -3.15, -2.3, 90, dict(c="green")), ("sot23", -3.2, -1.2, 0, {}),
    ("term", 2.5, 1.65, 180, dict(n=3))], [("5V RELAY", -1.4, 2.35, 0.36), ("COM  NO  NC", 2.0, 0.55, 0.26)], cx=0.5)
BOARDS["relay"]["pins"] = [(-2, 0, "VCC"), (-1, 0, "GND"), (0, 0, "IN"), (1, 0, ""), (2, 0, ""), (3, 0, "")]
BOARDS["rfid"] = small(8.4, 5.7, "blue", P("VCC RST GND MISO MOSI SCK SDA IRQ", -3.5), [
    ("qfp", -2.35, 1.6, 0, dict(n=8, s=1.05, t="RC522")), ("xtal", -0.65, 1.65, 0, dict(w=1.2)), ("c", 0.55, 1.35, 0, {}), ("c", 0.55, 1.85, 0, {}),
    ("led", 2.95, 1.6, 90, dict(c="red")), ("r", 1.55, 1.6, 90, {}), ("r", 2.1, 1.6, 90, {})], [("RFID-RC522", 0, -1.5, 0.42)], art="coil")
BOARDS["rfid"]["pins"] = [(-3.5, 0, "3V3"), (-2.5, 0, "GND"), (-1.5, 0, "SDA"), (-0.5, 0, "SCK"), (0.5, 0, "MOSI"), (1.5, 0, "MISO"), (2.5, 0, "IRQ"), (3.5, 0, "RST")]
BOARDS["rotary"] = small(4.9, 4.3, "blue", [(-2, "1"), (-1, "2"), (0, "COM"), (1, "3"), (2, "4")], [], [("ROTARY SWITCH", 0, 1.35, 0.26)])
BOARDS["rotaryencoder"] = small(5.0, 4.0, "black", P("VCC GND CLK DT SW", -2), [
    ("r", -0.7, 1.3, 0, {}), ("r", 0.7, 1.3, 0, {})], [("ENCODER", 0, 1.72, 0.22)])
BOARDS["sound"] = small(4.9, 3.9, "red", P("VCC GND OUT", -1), [
    ("soic", -0.35, 1.2, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.4, 1.02, 0, {}), ("led", -1.7, 1.2, 90, dict(c="red")),
    ("led", 1.7, -0.9, 90, dict(c="green")), ("c", -1.8, -0.9, 90, {})], [("SOUND", 0, -1.72, 0.22)])
BOARDS["soil"] = small(4.9, 3.4, "blue", P("VCC GND SIG", -1), [
    ("sot23", 0.75, 1.1, 0, {}), ("r", -0.55, 1.1, 0, {}), ("led", -1.6, 1.0, 90, dict(c="red")), ("r", 1.6, 1.0, 90, {})],
    [("SOIL MOISTURE", 0, -0.72, 0.26)])
BOARDS["dht22"] = small(5.4, 3.6, "white", P("VCC DATA GND", -1), [
    ("r", -1.55, 1.05, 0, {}), ("c", 1.55, 1.05, 0, {})], [])
BOARDS["flame"] = small(5.0, 4.2, "red", P("VCC GND DO AO", -1.5), [
    ("soic", -0.4, 1.35, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.45, 1.3, 0, {}), ("led", -1.8, 1.4, 90, dict(c="red")),
    ("led", -2.15, -0.9, 90, dict(c="green")), ("r", 1.8, -0.9, 90, {})], [("FLAME", 0.0, -1.1, 0.24)])
BOARDS["turbidity"] = small(5.0, 3.4, "blue", P("VCC GND SIG", -1), [
    ("sot23", 0.75, 1.12, 0, {}), ("r", -0.55, 1.12, 0, {}), ("led", -1.65, 1.0, 90, dict(c="red")), ("r", 1.7, 1.0, 90, {})],
    [("TURBIDITY", 0.2, -1.0, 0.22)], holes=corners(5.0, 3.4, 0.3))
BOARDS["water"] = small(5.4, 3.0, "red", P("VCC GND SIG", -1), [
    ("led", -1.9, 0.95, 90, dict(c="red")), ("r", 1.9, 0.9, 90, {}), ("sot23", 0.0, 1.05, 0, {})], [("WATER LEVEL", 0, -0.95, 0.26)], holes=[(-2.3, -1.05, 0.2), (2.3, -1.05, 0.2)])
BOARDS["buck"] = small(10.0, 5.4, "blue", [(-3.5, "IN+"), (-2.5, "IN-"), (2.5, "OUT-"), (3.5, "OUT+")], [
    ("ecap", -3.6, 1.65, 0, dict(r=0.75, h=1.6)), ("ecap", 3.6, 1.65, 0, dict(r=0.75, h=1.6)), ("r", 2.0, -0.95, 0, {}), ("led", -1.2, -1.9, 0, dict(c="red"))],
    [("LM2596", 0.0, 0.05, 0.3)], names=0.42)
BOARDS["bbps"] = small(6.9, 3.6, "black", [(-1, "GND"), (0, "3V3"), (1, "5V")], [
    ("sot223", 0.3, 1.02, 90, dict(t="AMS1117")), ("ecap", 1.55, -0.95, 0, dict(r=0.42, h=0.85)), ("ecap", 2.6, -0.95, 0, dict(r=0.42, h=0.85)),
    ("led", 2.95, 0.55, 90, dict(c="green")), ("r", 2.35, 0.55, 90, {}), ("sot223", -1.45, 1.02, 90, dict(t="AMS1117"))],
    [("BREADBOARD POWER", 0.2, -1.62, 0.22)], holes=[(-3.1, 1.45, 0.2), (3.1, 1.45, 0.2)])
BOARDS["l298n"] = small(11.6, 6.6, "red", [], [
    ("ecap", 4.35, -1.7, 0, dict(r=0.85, h=1.9)), ("sot223", -3.6, -2.4, 0, dict(t="78M05")), ("led", -4.9, -1.2, 90, dict(c="red")),
    ("r", -4.3, -1.2, 90, {}), ("term", -4.5, 1.6, 180, dict(n=3)), ("term", 4.0, 1.6, 180, dict(n=4))],
    [("L298N MOTOR DRIVER", 0, 2.75, 0.32)], holes=corners(11.6, 6.6, 0.45))
BOARDS["l298n"]["pins"] = [(-5.5, 0, "VCC"), (-4.5, 0, "GND"), (-3.5, 0, "ENA"), (-2.5, 0, "IN1"), (-1.5, 0, "IN2"), (-0.5, 0, "ENB"), (0.5, 0, "IN3"),
                           (1.5, 0, "IN4"), (2.5, 0, "OUT1"), (3.5, 0, "OUT2"), (4.5, 0, "OUT3"), (5.5, 0, "OUT4")]

BOARDS["acs712"] = small(6.6, 4.6, "blue", P("IP+ IP- VCC OUT GND", -2), [
    ("term", 0.0, 1.55, 0, dict(n=2, g=True)), ("soic", -2.3, 1.45, 90, dict(n=8, w=0.7, d=1.1, t="ACS712")),
    ("c", 2.4, 1.5, 0, {}), ("r", 2.4, 0.9, 0, {})],
    [("ACS712", -0.4, -1.15, 0.26)], names=0.32, holes=corners(6.6, 4.6, 0.32))
BOARDS["gps"] = small(8.0, 6.0, "blue", P("VCC RX TX GND", -1.5), [
    ("qfp", 2.75, 1.5, 0, dict(n=4, s=0.85, t="NEO")), ("led", 2.95, 0.8, 90, dict(c="blue")),
    ("r", 2.15, 0.8, 90, {}), ("c", 2.9, 4.3, 0, {})],
    [("NEO-6M", 0.0, -0.38, 0.16)], names=0.36, cy=2.2, holes=corners(8.0, 6.0, 0.32, 0, 2.2))
BOARDS["laser"] = small(7.2, 4.0, "red", P("S NC GND", -2), [
    ("r", 2.9, 1.15, 0, {}), ("r", 2.9, 0.65, 0, {})],
    [("KY-008", 2.65, -1.2, 0.2)], holes=corners(7.2, 4.0, 0.3))
BOARDS["tcs34725"] = small(7.0, 4.4, "purple", P("VCC GND SDA SCL INT LED", -2.5), [
    ("qfp", 2.25, 1.45, 0, dict(n=4, s=0.75, t="")), ("c", -2.45, 1.5, 0, {}), ("r", 2.45, 0.65, 90, {})],
    [("TCS34725", -0.45, -1.45, 0.24)], names=0.3, holes=corners(7.0, 4.4, 0.32))
BOARDS["tds"] = small(5.0, 3.4, "blue", P("VCC GND SIG", -1), [
    ("sot23", 0.75, 1.12, 0, {}), ("r", -0.55, 1.12, 0, {}), ("led", -1.65, 1.0, 90, dict(c="red")), ("r", 1.7, 1.0, 90, {})],
    [("TDS", 0.2, -1.0, 0.28)], holes=corners(5.0, 3.4, 0.3))
BOARDS["vibration"] = small(5.4, 3.6, "blue", P("VCC GND DO", -1), [
    ("soic", -0.4, 1.35, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.6, 1.3, 0, {}),
    ("led", -1.9, 1.3, 90, dict(c="red")), ("led", -1.9, 0.7, 90, dict(c="green")), ("r", 0.6, 1.35, 90, {})],
    [("SW-420", 1.95, -1.2, 0.17)], holes=corners(5.4, 3.6, 0.3))

BOARDS["linefinder"] = small(5.0, 4.2, "blue", P("VCC GND DO AO", -1.5), [
    ("soic", -0.4, 1.4, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.55, 1.35, 0, {}),
    ("led", -1.85, 1.4, 90, dict(c="red")), ("led", -1.85, 0.7, 90, dict(c="green")), ("r", 0.55, 1.4, 90, {})],
    [("LINE", 1.65, -1.35, 0.17)], holes=corners(5.0, 4.2, 0.3))
BOARDS["flightcontroller"] = small(8.0, 5.6, "blue", P("VCC GND SDA SCL M1 M2 M3 M4", -3.5), [
    ("qfp", 0.0, 1.55, 0, dict(n=8, s=1.45, t="STM32")), ("qfp", 2.15, 1.9, 0, dict(n=4, s=0.7, t="")),
    ("usbmicro", -2.75, 2.05, 90, dict(k=0.86)), ("xtal", 1.2, 2.15, 0, dict(w=0.95)),
    ("sot23", -2.35, 1.2, 0, {}), ("c", -2.35, 0.65, 0, {}), ("r", -1.55, 0.78, 0, {}), ("led", 3.15, 1.0, 90, dict(c="blue"))],
    [("FLIGHT CTRL", -0.1, -1.35, 0.22)], names=0.34, holes=corners(8.0, 5.6, 0.34))
BOARDS["rcreceiver"] = small(6.8, 4.4, "black", P("VCC GND CH1 CH2 CH3 CH4", -2.5), [
    ("qfp", -0.65, 1.45, 0, dict(n=4, s=0.85, t="")), ("xtal", 0.85, 1.55, 0, dict(w=0.9)), ("tact", 2.45, 1.35, 0, dict(s=0.56, c="white")),
    ("c", -1.9, 1.35, 0, {}), ("led", 3.2, 0.7, 90, dict(c="red")), ("r", 2.95, 0.7, 90, {})],
    [("RC RECEIVER", -0.1, -1.25, 0.22)], names=0.36, holes=corners(6.8, 4.4, 0.32))

# boards that stand up: x runs right, y runs up the board; the pins are a bent row along the bottom edge
I2C = P("VCC GND SDA SCL", -1.5)


def up(w, h, ink, pins, comps=(), silk=(), holes=True, **more):
    b = dict(w=w, d=h, cx=0.0, cy=h / 2, ink=ink, pins=[(x, 0.32, n) for x, n in pins], comps=list(comps), silk=list(silk),
             holes=[q for q in corners(w, h, 0.36, 0, h / 2, 0.17) if w > 5 or q[1] > 1] if holes is True else holes, names=0.36, upright=True)
    b.update(more)
    return b


BOARDS["hcsr04"] = up(9.4, 4.0, "blue", P("VCC TRIG ECHO GND", -1.5), [("xtal", 0, 3.35, 0, dict(w=1.2))], [("HC-SR04", 0, 2.75, 0.34)], holes=corners(9.4, 4.0, 0.36, 0, 2.0, 0.17))
BOARDS["lcd1602"] = up(9.2, 4.3, "green", I2C, [], [])
BOARDS["lcd2004"] = up(10.8, 5.4, "green", I2C, [], [])
BOARDS["oled096"] = up(4.6, 3.4, "navy", I2C, [], [])
BOARDS["oled130"] = up(4.6, 3.75, "navy", I2C, [], [])
BOARDS["tft24"] = up(6.8, 5.75, "red", I2C, [], [])
BOARDS["tft35"] = up(9.6, 7.15, "red", I2C, [], [])
BOARDS["nokia5110"] = up(4.9, 3.95, "red", I2C, [], [])
BOARDS["epaper"] = up(4.9, 4.1, "blue", I2C, [], [])
BOARDS["seg4"] = up(13.2, 4.85, "black", [(x - 5.5, n) for x, n in enumerate("D1 D2 D3 D4 A B C D E F G DP".split())], [], [])
BOARDS["matrix8x8"] = up(16.6, 7.1, "black", [(x - 7.5, n) for x, n in enumerate(["R%d" % i for i in range(1, 9)] + ["C%d" % i for i in range(1, 9)])], [
    ("soic", -5.6, 3.6, 0, dict(n=24, w=1.2, d=2.6, t="MAX7219", tr=90)), ("ecap", -4.1, 5.3, 0, dict(r=0.45, h=0.8)), ("c", -4.1, 2.6, 0, {}), ("r", -4.1, 3.4, 0, {}),
    ("soic", 5.6, 3.6, 0, dict(n=24, w=1.2, d=2.6, t="74HC595", tr=90)), ("c", 4.1, 2.6, 0, {}), ("r", 4.1, 3.4, 0, {})], [("8x8 LED MATRIX", 5.4, 6.4, 0.34)])
BOARDS["neopixel"] = dict(w=10.6, d=1.8, cx=0, cy=0, ink="black", pins=[], comps=[], silk=[], holes=[], names=0, art="neo", copper=False)

# development boards. fit = how much the editor squeezes the model so its legs land in the holes;
# everything here is drawn at its final size and stretched back by the builder.
FIT = {"nano": (11 / 10, 1.5 / 1.7), "pico": (11 / 16, 2.5 / 2.8), "esp32": (11 / 18.5, 2.5 / 4.1), "esp8266": (11 / 18, 2.5 / 3.8)}
TWELVE_F = "3V3 5V GND VIN A0 A1 A2 A3 A4 A5 D13 D12".split()
TWELVE_B = ["D%d" % i for i in range(12)]


def slim(w, d, ink, yrow, comps, silk, **more):
    b = dict(w=w, d=d, cx=0, cy=0, ink=ink, pins=row(TWELVE_F, -5.5, -yrow) + row(TWELVE_B, -5.5, yrow), comps=comps, silk=silk,
             holes=more.pop("holes", []), names=more.pop("names", 0.42))
    b.update(more)
    return b


BOARDS["nano"] = slim(14.3, 4.24, "blue", 1.5, [
    ("qfp", -0.4, 0, 45, dict(n=8, s=1.15, t="MEGA328P")), ("tact", 2.6, 0, 0, dict(s=0.8)), ("usbmini", -6.4, 0, 0, {}),
    ("led", 3.75, 0.42, 90, dict(c="green")), ("led", 4.25, 0.42, 90, dict(c="yellow")), ("led", 3.75, -0.42, 90, dict(c="red")), ("led", 4.25, -0.42, 90, dict(c="yellow")),
    ("soic", -3.9, 0, 0, dict(n=16, w=0.7, d=1.3, t="CH340", tr=90)), ("c", -2.6, 0.3, 90, {}), ("c", -2.1, -0.3, 90, {}), ("icsp", 6.1, 0, 0, {})],
    [("NANO", 5.1, 0, 0.32, 90)], names=0.4, holes=[(-6.85, 1.8, 0.15), (-6.85, -1.8, 0.15), (6.85, 1.8, 0.15), (6.85, -1.8, 0.15)])
BOARDS["esp32"] = slim(12.8, 5.85, "black", 2.5, [
    ("module", 3.35, 0, 0, dict(w=4.4, d=3.6, t=["ESP32-WROOM-32"])), ("usbmicro", -5.75, 0, 0, {}), ("tact", -5.3, 1.45, 0, dict(s=0.62)), ("tact", -5.3, -1.45, 0, dict(s=0.62)),
    ("soic", -3.6, 0.75, 0, dict(n=16, w=0.75, d=1.2, t="CP2102", tr=90)), ("sot223", -3.6, -0.85, 90, dict(t="AMS1117")), ("led", -2.0, 1.1, 90, dict(c="red")),
    ("led", -1.5, 1.1, 90, dict(c="blue")), ("ecap", -1.75, -1.0, 0, dict(r=0.36, h=0.5)), ("r", -2.2, 0.1, 0, {})], [("ESP32", 0.05, -0.2, 0.36, 90)], names=0.44)
BOARDS["esp8266"] = slim(12.8, 5.62, "navy", 2.5, [
    ("module", 3.45, 0, 0, dict(w=4.0, d=3.5, t=["ESP8266MOD", "WiFi 2.4 GHz"])), ("usbmicro", -5.75, 0, 0, {}), ("tact", -5.3, 1.45, 0, dict(s=0.62)), ("tact", -5.3, -1.45, 0, dict(s=0.62)),
    ("soic", -3.6, 0.7, 0, dict(n=16, w=0.75, d=1.3, t="CH340G", tr=90)), ("sot223", -3.6, -0.85, 90, dict(t="AMS1117")), ("led", -2.0, 1.1, 90, dict(c="blue")),
    ("c", -1.9, -0.9, 0, {}), ("r", -1.9, -0.2, 0, {})], [("NodeMCU", 0.55, 0, 0.42, 90)], names=0.42)
BOARDS["pico"] = slim(13.06, 6.25, "green", 2.5, [
    ("usbmicro", -5.95, 0, 0, {}), ("tact", -3.0, 0.75, 0, dict(s=0.85, c="white")), ("qfp", 1.4, 0, 0, dict(n=14, s=1.75, t="RP2040")), ("soic", -0.9, 0, 0, dict(n=8, w=0.75, d=0.9, t="FLASH")),
    ("xtal", 3.3, 0.6, 90, dict(w=1.0)), ("led", -4.4, 1.3, 90, dict(c="green")), ("c", 2.7, -0.75, 90, {}), ("c", 0.05, 1.1, 0, {}), ("c", 0.1, -1.1, 0, {}), ("r", -1.9, -1.1, 0, {}),
    ("soic", -2.9, -0.8, 0, dict(n=6, w=0.6, d=0.7))], [("Pico", 4.75, 0, 0.62, 90)], names=0.46, castellated=True)

BOARDS["arduino"] = dict(w=26.8, d=20.9, cx=0, cy=0, ink="teal", pins=row(["D%d" % i for i in range(14)], -12.6, 9.25) + row(["A%d" % i for i in range(6)], -11.6, -9.25)
                         + row(["VIN", "GND", "5V", "3V3"], -1.6, -9.25), holes=[(-4.1, -8.7, 0.42), (12.3, 9.3, 0.42), (12.3, -9.3, 0.42), (3.0, 9.3, 0.42)], names=1.0, name_size=0.46, comps=[
    ("dip", 4.4, -4.6, 0, dict(n=28, pitch=0.92, row=2.6, t="ATMEGA328P-PU")), ("usbb", -13.0, 4.6, 0, {}), ("jack", -12.0, -5.6, 0, {}),
    ("ecap", -6.9, -5.6, 0, dict(r=1.05, h=1.8)), ("ecap", -4.4, -5.6, 0, dict(r=1.05, h=1.8)), ("qfp", -7.4, 3.0, 0, dict(n=8, s=1.9, t="16U2")),
    ("xtal", -7.6, 0.4, 0, dict(w=2.6)), ("xtal", -2.4, -2.2, 0, dict(w=2.6)), ("tact", -8.9, 7.0, 0, dict(s=1.7, c="red")), ("sot223", -10.0, -0.9, 0, dict(t="1117")),
    ("icsp", 11.4, 0.2, 0, dict(big=1)), ("icsp", -5.5, 6.7, 90, dict(big=1)), ("led", 9.9, 4.6, 0, dict(c="green")), ("led", -2.4, 5.4, 0, dict(c="yellow")),
    ("led", -2.4, 4.5, 0, dict(c="yellow")), ("led", -2.4, 3.6, 0, dict(c="yellow")), ("r", -4.6, 1.9, 90, {}), ("r", -3.9, 1.9, 90, {}), ("c", -4.6, 3.6, 0, {}),
    ("c", 1.2, -1.7, 90, {}), ("c", 9.2, -1.7, 90, {}), ("r", 6.0, -1.9, 0, {}), ("soic", 9.2, 1.4, 0, dict(n=8, w=1.1, d=1.3, t="LM358"))],
    silk=[("ARDUINO", 4.0, 5.9, 1.35), ("UNO", 3.7, 3.6, 1.9), ("DIGITAL", 1.6, 7.1, 0.5), ("ANALOG IN", -9.1, -7.3, 0.46), ("POWER", -0.1, -7.3, 0.46), ("ON", 11.2, 4.6, 0.46),
          ("L", -3.6, 5.4, 0.42), ("TX", -3.6, 4.5, 0.42), ("RX", -3.6, 3.6, 0.42), ("RESET", -8.9, 5.55, 0.4)],
    outline=[(-13.4, -10.45), (12.0, -10.45), (12.7, -9.75), (12.7, -7.2), (13.4, -6.5), (13.4, 6.2), (12.7, 6.9), (12.7, 9.75), (12.0, 10.45), (-13.4, 10.45)])
MEGA_F = [(-12.9 + i * 25.8 / 9, n) for i, n in enumerate("A0 A1 A2 A3 A4 A5 GND VIN 5V 3V3".split())]
MEGA_B = [(-13.5 + i * 27.0 / 13, "D%d" % i) for i in range(14)]
BOARDS["m2560"] = dict(w=30.0, d=10.6, cx=0, cy=0, ink="teal", pins=[(x, -4.6, n) for x, n in MEGA_F] + [(x, 4.6, n) for x, n in MEGA_B], names=0.85, name_size=0.4,
                       holes=[(-14.4, 3.3, 0.3), (14.4, 3.3, 0.3), (14.4, -3.3, 0.3)], comps=[
    ("usbb", -14.0, 1.4, 0, dict(k=0.62)), ("jack", -13.6, -1.7, 0, dict(k=0.62)), ("qfp", 0.6, 0, 45, dict(n=16, s=2.9, t="ATMEGA2560")), ("qfp", -7.2, 1.2, 0, dict(n=8, s=1.4, t="16U2")),
    ("ecap", -9.9, -1.8, 0, dict(r=0.7, h=1.2)), ("ecap", -8.2, -1.8, 0, dict(r=0.7, h=1.2)), ("xtal", -4.6, -1.6, 0, dict(w=2.2)), ("xtal", -9.6, 1.2, 0, dict(w=1.9)),
    ("tact", 11.6, 0.4, 0, dict(s=1.3, c="red")), ("icsp", 8.9, 0, 0, {}), ("sot223", -5.9, -1.9, 0, dict(t="1117")), ("led", -3.6, 2.2, 0, dict(c="yellow")), ("led", -3.6, 1.6, 0, dict(c="yellow")),
    ("led", -3.6, 1.0, 0, dict(c="green")), ("c", 3.3, -1.8, 0, {}), ("c", 3.3, 1.8, 0, {}), ("r", -1.9, 0.9, 90, {})],
    silk=[("ARDUINO", 5.6, 2.0, 0.72), ("MEGA 2560", 5.9, -2.0, 0.72), ("RESET", 11.6, -0.9, 0.34)])
LEO_F = [(-8.4 + i * 16.8 / 9, n) for i, n in enumerate("A0 A1 A2 A3 A4 A5 GND VIN 5V 3V3".split())]
LEO_B = [(-9.0 + i * 18.0 / 13, "D%d" % i) for i in range(14)]
BOARDS["leonardo"] = dict(w=21.0, d=8.6, cx=0, cy=0, ink="teal", pins=[(x, -3.6, n) for x, n in LEO_F] + [(x, 3.6, n) for x, n in LEO_B], names=0.8, name_size=0.38,
                          holes=[(-10.0, 2.6, 0.25), (10.0, 2.6, 0.25), (10.0, -2.6, 0.25)], comps=[
    ("usbmicro", -9.9, 1.0, 0, dict(k=1.3)), ("jack", -9.4, -1.5, 0, dict(k=0.52)), ("qfp", -0.4, 0, 45, dict(n=11, s=2.0, t="32U4")), ("ecap", -6.3, -1.4, 0, dict(r=0.58, h=1.0)),
    ("ecap", -4.8, -1.4, 0, dict(r=0.58, h=1.0)), ("xtal", -3.4, 0.9, 0, dict(w=1.7)), ("tact", 8.4, 0.3, 0, dict(s=1.1, c="red")), ("icsp", 6.5, 0, 0, {}),
    ("led", -5.4, 1.6, 0, dict(c="yellow")), ("led", -5.4, 1.0, 0, dict(c="yellow")), ("led", -5.4, 0.4, 0, dict(c="green")), ("sot223", -7.4, 0.9, 0, dict(t="1117")),
    ("c", 1.8, 1.4, 0, {}), ("c", 1.8, -1.4, 0, {})], silk=[("ARDUINO", 3.7, 0.55, 0.56), ("LEONARDO", 3.7, -0.35, 0.44), ("RESET", 8.4, -0.85, 0.3)])

# ---------------------------------------------------------------- 200-part catalogue boards
BOARDS["sht31"] = small(5.6, 4.4, "blue", P("VCC GND SDA SCL", -1.5), [
    ("r", -1.65, 1.35, 0, {}), ("c", 1.7, 1.35, 0, {}), ("c", 2.15, 0.95, 90, {}), ("led", -2.2, 0.7, 90, dict(c="green"))],
    [("SHT31", 0.25, -1.35, 0.24)], holes=corners(5.6, 4.4, 0.3))
BOARDS["bh1750"] = small(6.2, 4.4, "purple", P("VCC GND SCL SDA ADDR", -2.0), [
    ("r", -1.8, 1.3, 0, {}), ("c", 1.85, 1.3, 0, {}), ("c", 2.25, 0.85, 90, {}), ("led", -2.35, 0.75, 90, dict(c="green"))],
    [("GY-302", 0.2, -1.35, 0.22), ("BH1750", 0.2, -1.78, 0.2)], holes=corners(6.2, 4.4, 0.32))
BOARDS["vl53l0x"] = small(7.4, 4.8, "purple", P("VCC GND SDA SCL XSHUT GPIO", -2.5), [
    ("r", -2.25, 1.45, 0, {}), ("c", -2.25, 0.8, 0, {}), ("c", 2.9, 1.35, 90, {}), ("led", 3.2, 0.7, 90, dict(c="red"))],
    [("VL53L0X", 0.4, -1.45, 0.22), ("TOF", 0.4, -1.86, 0.18)], holes=corners(7.4, 4.8, 0.32))
BOARDS["max30102"] = small(6.4, 4.6, "purple", P("VCC GND SDA SCL INT", -2.0), [
    ("r", -2.1, 1.35, 0, {}), ("c", 2.05, 1.35, 0, {}), ("c", 2.45, 0.85, 90, {}), ("led", -2.4, 0.75, 90, dict(c="red"))],
    [("MAX30102", 0.15, -1.45, 0.2)], holes=corners(6.4, 4.6, 0.32))
BOARDS["mlx90614"] = small(5.6, 4.6, "blue", P("VCC GND SDA SCL", -1.5), [
    ("r", -1.85, 1.4, 0, {}), ("c", 1.9, 1.4, 0, {}), ("c", 2.25, 0.9, 90, {}), ("led", -2.25, 0.75, 90, dict(c="red"))],
    [("MLX90614", 0.3, -1.45, 0.2), ("GY-906", 0.3, -1.85, 0.18)], holes=corners(5.6, 4.6, 0.3))
BOARDS["sgp30"] = small(5.6, 4.4, "blue", P("VCC GND SDA SCL", -1.5), [
    ("r", -1.75, 1.35, 0, {}), ("c", 1.8, 1.35, 0, {}), ("c", 2.15, 0.85, 90, {}), ("led", -2.2, 0.75, 90, dict(c="green"))],
    [("SGP30", 0.3, -1.35, 0.22), ("VOC", 0.3, -1.76, 0.18)], holes=corners(5.6, 4.4, 0.3))
BOARDS["hmc5883l"] = small(6.4, 4.6, "blue", P("VCC GND SCL SDA DRDY", -2.0), [
    ("soic", 0.65, 1.4, 0, dict(n=8, w=0.55, d=0.65, t="HMC")), ("r", -1.7, 1.35, 0, {}), ("c", 1.9, 1.35, 0, {}), ("c", 2.35, 0.85, 90, {})],
    [("GY-271", 0.4, -1.4, 0.22)], holes=corners(6.4, 4.6, 0.32))
BOARDS["apds9960"] = small(6.2, 4.4, "blue", P("VCC GND SDA SCL INT", -2.0), [
    ("r", -1.9, 1.35, 0, {}), ("c", 2.0, 1.35, 0, {}), ("c", 2.4, 0.85, 90, {}), ("led", -2.35, 0.75, 90, dict(c="green"))],
    [("APDS9960", 0.25, -1.35, 0.2)], holes=corners(6.2, 4.4, 0.32))
BOARDS["mq3"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-3", 1.2, -2.1, 0.3)], cx=-0.5)
BOARDS["mq7"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-7", 1.2, -2.1, 0.3)], cx=-0.5)
BOARDS["uv"] = small(4.8, 3.8, "blue", P("VCC GND OUT", -1), [
    ("soic", 1.55, 1.2, 0, dict(n=6, w=0.55, d=0.62)), ("r", -1.6, 1.25, 0, {}), ("c", -1.65, 0.65, 0, {}), ("led", 0.75, 0.75, 90, dict(c="green"))],
    [("GUVA", 0.0, -1.15, 0.22)], holes=corners(4.8, 3.8, 0.28))
BOARDS["dust"] = small(7.4, 4.4, "black", P("VLED LEDG LED GND OUT VCC", -2.5), [
    ("r", -2.8, 1.35, 0, {}), ("c", 2.8, 1.35, 0, {}), ("c", 3.15, 0.8, 90, {})],
    [("GP2Y1010", 0.2, -1.35, 0.22)], holes=corners(7.4, 4.4, 0.32))
BOARDS["ina219"] = small(6.8, 4.8, "purple", P("VCC GND SDA SCL INP INN", -2.5), [
    ("soic", -0.45, 1.45, 0, dict(n=8, w=0.78, d=0.92, t="I219")), ("r", -2.55, 1.35, 0, {}), ("c", -2.55, 0.75, 0, {}),
    ("c", 1.05, 1.45, 90, {}), ("term", 2.55, 1.65, 0, dict(n=2))],
    [("INA219", -0.2, -1.3, 0.22)], holes=corners(6.8, 4.8, 0.32))
BOARDS["voltagesensor"] = small(5.6, 4.6, "blue", P("VCC GND SIG GND2", -1.5), [
    ("r", -0.75, 1.35, 0, {}), ("r", 0.75, 1.35, 0, {}), ("c", -1.85, 0.85, 90, {}), ("term", 0.0, 1.95, 0, dict(n=2))],
    [("25V", 0.0, -1.35, 0.26)], holes=corners(5.6, 4.6, 0.3))
BOARDS["hx711"] = small(7.4, 4.6, "red", P("VCC GND DT SCK", -1.5), [
    ("soic", 0.35, 1.45, 0, dict(n=16, w=0.86, d=1.25, t="HX711")), ("r", -2.65, 1.35, 0, {}), ("c", 2.75, 1.35, 0, {}), ("c", 2.75, 0.75, 0, {}),
    ("led", -2.65, 0.7, 90, dict(c="red"))], [("HX711", 0.35, -1.35, 0.22)], holes=corners(7.4, 4.6, 0.32))
BOARDS["amg8833"] = small(6.2, 4.6, "purple", P("VCC GND SDA SCL INT", -2.0), [
    ("r", -2.0, 1.35, 0, {}), ("c", 2.05, 1.35, 0, {}), ("c", 2.45, 0.8, 90, {}), ("led", -2.4, 0.7, 90, dict(c="red"))],
    [("AMG8833", 0.2, -1.4, 0.2)], holes=corners(6.2, 4.6, 0.32))
BOARDS["ams1117"] = small(5.4, 4.2, "blue", P("IN GND OUT", -1), [
    ("sot223", 0.25, 1.45, 0, dict(t="AMS1117")), ("c", -1.95, 1.35, 0, {}), ("c", 2.1, 1.35, 0, {}), ("led", 0.2, 0.65, 90, dict(c="green"))],
    [("3.3V", 0.0, -1.3, 0.24)], holes=corners(5.4, 4.2, 0.28))
BOARDS["tm1637"] = small(10.6, 5.4, "black", P("VCC GND DIO CLK", -1.5), [
    ("soic", -4.15, 2.1, 0, dict(n=8, w=0.6, d=0.75, t="TM1637")), ("r", 4.15, 2.1, 0, {}), ("c", 4.15, 1.55, 0, {}),
    ("led", -4.35, 1.35, 90, dict(c="red")), ("led", 4.35, 1.0, 90, dict(c="green"))],
    [("TM1637", 0.0, -1.6, 0.2)], holes=corners(10.6, 5.4, 0.32))
BOARDS["max7219seg"] = small(14.0, 5.6, "black", P("VCC GND DIN CS CLK", -2.0), [
    ("soic", -5.8, 2.2, 0, dict(n=24, w=0.72, d=1.2, t="MAX7219")), ("c", 5.85, 2.2, 0, {}), ("c", 5.85, 1.55, 0, {}), ("r", 5.85, 0.9, 0, {})],
    [("MAX7219", 0.6, -1.85, 0.2)], names=0.42, holes=corners(14.0, 5.6, 0.34))
BOARDS["eeprom"] = small(5.8, 4.4, "blue", P("VCC GND SDA SCL WP", -2.0), [
    ("soic", 0.2, 1.35, 0, dict(n=8, w=0.72, d=0.9, t="24C256")), ("r", -2.0, 1.35, 0, {}), ("r", -2.0, 0.8, 0, {}),
    ("c", 2.05, 1.35, 0, {}), ("led", 2.35, 0.75, 90, dict(c="green"))], [("AT24C256", 0.15, -1.35, 0.2)], holes=corners(5.8, 4.4, 0.3))
BOARDS["canbus"] = small(8.6, 5.6, "blue", P("VCC GND CS SO SI SCK INT", -3.0), [
    ("soic", -0.1, 1.5, 0, dict(n=18, w=0.92, d=1.5, t="MCP2515")), ("soic", 2.55, 1.5, 0, dict(n=8, w=0.62, d=0.95, t="TJA1050")),
    ("xtal", -2.85, 1.5, 0, dict(w=1.1)), ("c", -1.8, 0.85, 0, {}), ("c", 0.9, 0.85, 0, {}), ("term", 3.25, 1.55, 0, dict(n=2)),
    ("led", -3.55, 0.9, 90, dict(c="green"))], [("CAN BUS", -0.2, -1.55, 0.22)], holes=corners(8.6, 5.6, 0.34))
BOARDS["pn532"] = small(8.8, 7.0, "red", P("VCC GND SDA SCL IRQ RST", -2.5), [
    ("qfp", 0.4, 1.75, 0, dict(n=4, s=1.0, t="PN532")), ("xtal", -3.0, 1.8, 0, dict(w=1.1)), ("c", 2.4, 1.55, 0, {}), ("c", 2.4, 0.95, 0, {}),
    ("led", 3.25, 1.2, 90, dict(c="red"))], [("PN532", 0.3, -0.15, 0.2)], art="coil", holes=corners(8.8, 7.0, 0.36))
BOARDS["usbttl"] = small(9.6, 5.6, "blue", P("GND CTS VCC TXD RXD DTR", -2.5), [
    ("soic", 0.85, 1.65, 0, dict(n=16, w=0.72, d=1.15, t="CH340G")), ("xtal", 2.85, 1.65, 0, dict(w=1.1)), ("c", -0.6, 0.9, 0, {}),
    ("c", 2.0, 0.9, 0, {}), ("led", 3.9, 1.15, 90, dict(c="red")), ("led", 4.35, 1.15, 90, dict(c="green"))],
    [("USB-TTL", 0.1, -1.85, 0.22), ("CH340G", 0.1, -2.25, 0.2)], holes=corners(9.6, 5.6, 0.34))

BOARDS["ads1115"] = small(10.4, 4.8, "purple", P("VDD GND SCL SDA ADDR ALRT A0 A1 A2 A3", -4.5), [
    ("soic", 0.35, 1.45, 0, dict(n=10, w=0.64, d=0.82, t="ADS1115")), ("r", -2.1, 1.35, 0, {}), ("r", -2.1, 0.75, 0, {}),
    ("c", 2.25, 1.35, 0, {}), ("c", 2.25, 0.75, 0, {}), ("led", 3.65, 1.15, 90, dict(c="red"))],
    [("ADS1115", 0.3, -1.35, 0.22), ("16-BIT ADC", 0.3, -1.76, 0.18)], holes=corners(10.4, 4.8, 0.34))
BOARDS["mcp4725"] = small(6.0, 4.2, "purple", P("VCC GND SDA SCL OUT", -2.0), [
    ("soic", 0.2, 1.35, 0, dict(n=6, w=0.62, d=0.78, t="MCP4725")), ("r", -1.9, 1.35, 0, {}), ("c", 2.05, 1.35, 0, {}), ("led", 2.35, 0.75, 90, dict(c="green"))],
    [("MCP4725", 0.2, -1.35, 0.22)], holes=corners(6.0, 4.2, 0.3))

# ---------------------------------------------------------------- 300-part catalogue boards
BOARDS['ws2812'] = small(5.2, 3.4, 'black', P('vcc gnd din dout', -1.5), [('r', -1.8, 1.2, 0, {}), ('c', -1.15, 1.2, 0, {}), ('c', 1.7, 1.15, 0, {})],
    [('WS2812B', 0, -1.25, 0.2)])
BOARDS['lcd12864'] = small(8.8, 6.0, 'blue', P('vcc gnd sck sda rst dc cs', -3.0), [('r', -3.7, 1.45, 0, {}), ('r', -3.0, 1.45, 0, {}), ('c', 3.7, 1.45, 0, {}), ('c', 3.0, 1.45, 0, {}), ('soic', 0.25, 1.5, 0, {'n': 8, 'w': 0.7, 'd': 1.0, 't': 'ST7920'})],
    [('128x64 LCD', 0, -1.7, 0.25)], holes=[(-4.0600000000000005, -2.66, 0.14), (-4.0600000000000005, 2.66, 0.14), (4.0600000000000005, -2.66, 0.14), (4.0600000000000005, 2.66, 0.14)])
BOARDS['ht16k33'] = small(6.2, 4.4, 'black', P('vcc gnd sda scl', -1.5), [],
    [('4-DIGIT 14 SEG', 0, -1.45, 0.2)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['tm1638'] = small(10.8, 5.4, 'black', P('vcc gnd stb clk dio', -2.0), [('tact', 4.35, -0.05, 0, {'s': 0.65}), ('tact', 3.35, -0.05, 0, {'s': 0.65}), ('tact', 2.35, -0.05, 0, {'s': 0.65})],
    [('TM1638 8-DIGIT', 0, -1.75, 0.22)], holes=[(-5.0600000000000005, -2.3600000000000003, 0.14), (-5.0600000000000005, 2.3600000000000003, 0.14), (5.0600000000000005, -2.3600000000000003, 0.14), (5.0600000000000005, 2.3600000000000003, 0.14)])
BOARDS['relay2'] = small(13.2, 6.4, 'blue', P('vcc gnd in1 in2 com1 no1 nc1 com2 no2 nc2', -4.5), [('soic', -5.3, 1.55, 0, {'n': 8, 'w': 0.62, 'd': 0.95, 't': 'PC817'}), ('soic', -4.35, 1.55, 0, {'n': 8, 'w': 0.62, 'd': 0.95, 't': 'PC817'}), ('r', -2.85, 1.7, 0, {}), ('r', -2.85, 0.95, 0, {}), ('led', -1.8, 1.9, 90, {'c': 'red'}), ('led', -1.8, 1.3, 90, {'c': 'green'})],
    [('2 CHANNEL RELAY', -3.9, -2.2, 0.24), ('5V 10A', -3.9, -2.65, 0.18)], holes=[(-6.239999999999999, -2.8400000000000003, 0.14), (-6.239999999999999, 2.8400000000000003, 0.14), (6.239999999999999, -2.8400000000000003, 0.14), (6.239999999999999, 2.8400000000000003, 0.14)])
BOARDS['ssr'] = small(6.2, 4.4, 'black', P('inp inn out1 out2', -1.5), [('soic', -0.2, 1.45, 0, {'n': 8, 'w': 0.7, 'd': 0.9, 't': 'MOC'}), ('r', -2.3, 1.35, 0, {}), ('led', 2.25, 1.4, 90, {'c': 'red'})],
    [('SSR-5DA', 0, -1.5, 0.22)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['tp4056'] = small(6.2, 4.2, 'blue', P('inp inn bp bn', -1.5), [('soic', 0.2, 1.45, 0, {'n': 8, 'w': 0.65, 'd': 0.85, 't': 'TP4056'}), ('r', -2.1, 1.35, 0, {}), ('r', -1.45, 1.35, 0, {}), ('led', 2.15, 1.45, 90, {'c': 'red'}), ('led', 2.5, 1.45, 90, {'c': 'green'}), ('usbc', 0.0, -1.42, 0, {'k': 0.82})],
    [('TP4056 1A', 0, -1.45, 0.2)], holes=[(-2.8200000000000003, -1.82, 0.14), (-2.8200000000000003, 1.82, 0.14), (2.8200000000000003, -1.82, 0.14), (2.8200000000000003, 1.82, 0.14)])
BOARDS['buckboost'] = small(8.6, 4.8, 'purple', P('inp inn outn outp', -1.5), [('ecap', -3.4, 1.5, 0, {'r': 0.42, 'h': 0.95}), ('ecap', 3.4, 1.5, 0, {'r': 0.42, 'h': 0.95}), ('soic', 0.15, 1.45, 0, {'n': 8, 'w': 0.68, 'd': 0.9, 't': 'XL6009'}), ('trim', 2.05, 1.2, 0, {}), ('r', -2.1, 1.0, 0, {})],
    [('XL6009', -1.6, -1.5, 0.24)], holes=[(-3.96, -2.06, 0.14), (-3.96, 2.06, 0.14), (3.96, -2.06, 0.14), (3.96, 2.06, 0.14)])
BOARDS['hm10'] = small(6.6, 4.4, 'blue', P('vcc gnd txd rxd state brk', -2.5), [('soic', 0.1, 1.45, 0, {'n': 16, 'w': 0.72, 'd': 1.0, 't': 'HM-10'}), ('r', -2.55, 1.3, 0, {}), ('c', 2.65, 1.25, 0, {}), ('led', 2.65, 0.65, 90, {'c': 'green'}), ('xtal', -0.65, 1.45, 0, {'w': 0.85})],
    [('HM-10 BLE', 0, -1.45, 0.22)], holes=[(-3.0, -1.9000000000000001, 0.14), (-3.0, 1.9000000000000001, 0.14), (3.0, -1.9000000000000001, 0.14), (3.0, 1.9000000000000001, 0.14)])
BOARDS['hc06'] = small(6.4, 4.2, 'green', P('vcc gnd txd rxd', -1.5), [('soic', 0.1, 1.4, 0, {'n': 16, 'w': 0.7, 'd': 1.0, 't': 'CSR BC417'}), ('r', -2.35, 1.3, 0, {}), ('c', 2.45, 1.25, 0, {}), ('led', 2.45, 0.65, 90, {'c': 'red'}), ('xtal', -0.7, 1.4, 0, {'w': 0.85})],
    [('HC-06', 0, -1.4, 0.22)], holes=[(-2.92, -1.82, 0.14), (-2.92, 1.82, 0.14), (2.92, -1.82, 0.14), (2.92, 1.82, 0.14)])
BOARDS['gsm'] = small(7.0, 5.4, 'red', P('vcc gnd txd rxd rst ri', -2.5), [('soic', 0.2, 1.5, 0, {'n': 16, 'w': 0.75, 'd': 1.05, 't': 'SIM800L'}), ('r', -2.65, 1.5, 0, {}), ('c', 2.7, 1.45, 0, {}), ('c', 2.7, 0.85, 0, {}), ('led', -2.65, 0.85, 90, {'c': 'green'})],
    [('SIM800L', 0, -1.85, 0.22)], holes=[(-3.18, -2.3800000000000003, 0.14), (-3.18, 2.3800000000000003, 0.14), (3.18, -2.3800000000000003, 0.14), (3.18, 2.3800000000000003, 0.14)])
BOARDS['lora'] = small(7.4, 4.8, 'blue', P('vcc gnd nss sck mosi miso dio0 rst', -3.5), [('soic', 0.2, 1.5, 0, {'n': 16, 'w': 0.72, 'd': 1.0, 't': 'SX1278'}), ('xtal', -0.65, 1.5, 0, {'w': 0.85}), ('r', -2.7, 1.4, 0, {}), ('c', 2.75, 1.4, 0, {}), ('led', 2.75, 0.75, 90, {'c': 'green'})],
    [('LORA SX1278', 0, -1.55, 0.22), ('433 MHz', 0, -1.95, 0.18)], holes=[(-3.3800000000000003, -2.08, 0.14), (-3.3800000000000003, 2.08, 0.14), (3.3800000000000003, -2.08, 0.14), (3.3800000000000003, 2.08, 0.14)], art='antenna', ant=(-2.7, -2.25, 2.9, -2.25))
BOARDS['fingerprint'] = small(6.2, 6.6, 'black', P('vcc gnd txd rxd', -1.5), [('soic', 1.85, 1.65, 0, {'n': 8, 'w': 0.65, 'd': 0.9, 't': 'DSP'}), ('r', -2.2, 1.8, 0, {}), ('r', -2.2, 1.15, 0, {}), ('c', 2.4, 1.05, 0, {}), ('led', 2.4, 0.5, 90, {'c': 'red'})],
    [('R307', -0.4, -2.4, 0.26), ('FINGERPRINT', -0.4, -2.82, 0.18)], holes=[(-2.7600000000000002, -2.96, 0.14), (-2.7600000000000002, 2.96, 0.14), (2.7600000000000002, -2.96, 0.14), (2.7600000000000002, 2.96, 0.14)])
BOARDS['flash'] = small(7.4, 4.6, 'purple', P('vcc gnd cs clk mosi miso wp hold', -3.5), [('soic', 0.1, 1.5, 0, {'n': 16, 'w': 0.74, 'd': 1.05, 't': 'W25Q64'}), ('r', -2.75, 1.4, 0, {}), ('r', -2.75, 0.8, 0, {}), ('c', 2.8, 1.4, 0, {}), ('led', 2.8, 0.75, 90, {'c': 'green'})],
    [('W25Q64', 0, -1.48, 0.22), ('8 MB SPI FLASH', 0, -1.9, 0.17)], holes=[(-3.3800000000000003, -1.9799999999999998, 0.14), (-3.3800000000000003, 1.9799999999999998, 0.14), (3.3800000000000003, -1.9799999999999998, 0.14), (3.3800000000000003, 1.9799999999999998, 0.14)])
BOARDS['mq4'] = small(5.8, 5.0, 'blue', P('vcc gnd do ao', -1.5), [('soic', 1.25, 1.55, 90, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'LM393'}), ('trim', -1.65, 1.55, 0, {}), ('led', 2.1, 1.55, 90, {'c': 'red'}), ('led', -2.2, 1.55, 90, {'c': 'green'}), ('r', 0.35, 1.55, 90, {})],
    [('MQ-4', 0, -2.05, 0.3)], holes=[(-2.6, -2.2, 0.14), (-2.6, 2.2, 0.14), (2.6, -2.2, 0.14), (2.6, 2.2, 0.14)])
BOARDS['mq5'] = small(5.8, 5.0, 'blue', P('vcc gnd do ao', -1.5), [('soic', 1.25, 1.55, 90, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'LM393'}), ('trim', -1.65, 1.55, 0, {}), ('led', 2.1, 1.55, 90, {'c': 'red'}), ('led', -2.2, 1.55, 90, {'c': 'green'}), ('r', 0.35, 1.55, 90, {})],
    [('MQ-5', 0, -2.05, 0.3)], holes=[(-2.6, -2.2, 0.14), (-2.6, 2.2, 0.14), (2.6, -2.2, 0.14), (2.6, 2.2, 0.14)])
BOARDS['mq8'] = small(5.8, 5.0, 'blue', P('vcc gnd do ao', -1.5), [('soic', 1.25, 1.55, 90, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'LM393'}), ('trim', -1.65, 1.55, 0, {}), ('led', 2.1, 1.55, 90, {'c': 'red'}), ('led', -2.2, 1.55, 90, {'c': 'green'}), ('r', 0.35, 1.55, 90, {})],
    [('MQ-8', 0, -2.05, 0.3)], holes=[(-2.6, -2.2, 0.14), (-2.6, 2.2, 0.14), (2.6, -2.2, 0.14), (2.6, 2.2, 0.14)])
BOARDS['sharp'] = small(6.2, 4.4, 'blue', P('vcc gnd out', -1.0), [('soic', 0.15, 1.45, 0, {'n': 6, 'w': 0.55, 'd': 0.75, 't': 'IR'}), ('r', -2.3, 1.35, 0, {}), ('c', 2.35, 1.35, 0, {}), ('c', 2.35, 0.75, 0, {})],
    [('GP2Y0A21', 0, -1.45, 0.21), ('10-80 cm', 0, -1.85, 0.17)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['us100'] = small(8.8, 5.2, 'blue', P('vcc gnd trig echo', -1.5), [('soic', 0, 1.3, 0, {'n': 8, 'w': 0.7, 'd': 0.95, 't': 'MCU'}), ('r', -0.35, 2.25, 0, {}), ('c', 0.45, 2.25, 0, {}), ('led', 0, -1.15, 0, {'c': 'green'})],
    [('US-100', 0, -2.0, 0.24)], holes=[(-4.05, -2.25, 0.14), (-4.05, 2.25, 0.14), (4.05, -2.25, 0.14), (4.05, 2.25, 0.14)])
BOARDS['pms5003'] = small(7.6, 6.2, 'black', P('vcc gnd txd rxd set', -2.0), [('soic', 2.35, 1.65, 0, {'n': 8, 'w': 0.65, 'd': 0.9, 't': 'MCU'}), ('r', -2.8, 1.6, 0, {}), ('r', -2.8, 0.95, 0, {}), ('c', 2.9, 0.95, 0, {}), ('led', 2.9, 0.4, 90, {'c': 'green'})],
    [('PMS5003', -0.5, -2.5, 0.24), ('PM2.5', -0.5, -2.9, 0.18)], holes=[(-3.46, -2.7600000000000002, 0.14), (-3.46, 2.7600000000000002, 0.14), (3.46, -2.7600000000000002, 0.14), (3.46, 2.7600000000000002, 0.14)])
BOARDS['scd30'] = small(7.2, 5.2, 'green', P('vcc gnd sda scl', -1.5), [('soic', 2.45, 1.55, 0, {'n': 8, 'w': 0.62, 'd': 0.9, 't': 'MCU'}), ('r', -2.6, 1.5, 0, {}), ('c', 2.75, 0.9, 0, {}), ('led', 2.75, 0.35, 90, {'c': 'green'})],
    [('SCD30', -0.5, -2.0, 0.24), ('NDIR CO2', -0.5, -2.4, 0.18)], holes=[(-3.2800000000000002, -2.2800000000000002, 0.14), (-3.2800000000000002, 2.2800000000000002, 0.14), (3.2800000000000002, -2.2800000000000002, 0.14), (3.2800000000000002, 2.2800000000000002, 0.14)])
BOARDS['max6675'] = small(7.4, 4.6, 'blue', P('gnd vcc sck cs so', -2.0), [('soic', 0.1, 1.55, 0, {'n': 8, 'w': 0.68, 'd': 0.95, 't': 'MAX6675'}), ('r', -2.75, 1.45, 0, {}), ('c', 2.8, 1.45, 0, {}), ('c', 2.8, 0.85, 0, {}), ('term', 2.75, -0.55, 0, {'n': 2})],
    [('MAX6675', -0.4, -1.5, 0.22), ('K-THERMOCOUPLE', -0.4, -1.9, 0.17)], holes=[(-3.3800000000000003, -1.9799999999999998, 0.14), (-3.3800000000000003, 1.9799999999999998, 0.14), (3.3800000000000003, -1.9799999999999998, 0.14), (3.3800000000000003, 1.9799999999999998, 0.14)])
BOARDS['max31865'] = small(8.2, 4.8, 'blue', P('vin gnd sck sdo sdi cs', -2.5), [('soic', 0.2, 1.55, 0, {'n': 8, 'w': 0.72, 'd': 1.0, 't': 'MAX31865'}), ('r', -3.1, 1.45, 0, {}), ('c', 3.15, 1.45, 0, {}), ('c', 3.15, 0.85, 0, {}), ('term', 3.15, -0.5, 0, {'n': 2, 'g': True})],
    [('MAX31865', -0.7, -1.55, 0.22), ('PT100 / PT1000', -0.7, -1.95, 0.17)], holes=[(-3.78, -2.08, 0.14), (-3.78, 2.08, 0.14), (3.78, -2.08, 0.14), (3.78, 2.08, 0.14)])
BOARDS['mpu9250'] = small(9.8, 4.6, 'purple', P('vcc gnd scl sda xda xcl ad0 int', -3.5), [('qfp', 0.15, 1.55, 0, {'n': 6, 's': 0.95, 't': 'MPU'}), ('r', -4.1, 1.4, 0, {}), ('c', 4.15, 1.4, 0, {}), ('c', 4.15, 0.8, 0, {}), ('c', -4.1, 0.8, 0, {}), ('led', 4.15, 0.3, 90, {'c': 'green'})],
    [('MPU9250', 0.15, -1.5, 0.22), ('9-AXIS IMU', 0.15, -1.9, 0.17)], holes=[(-4.5600000000000005, -1.9599999999999997, 0.14), (-4.5600000000000005, 1.9599999999999997, 0.14), (4.5600000000000005, -1.9599999999999997, 0.14), (4.5600000000000005, 1.9599999999999997, 0.14)])
BOARDS['icm20948'] = small(9.8, 4.6, 'purple', P('vcc gnd sda scl int fsync ad0 ncs', -3.5), [('qfp', 0.15, 1.55, 0, {'n': 6, 's': 0.95, 't': 'ICM'}), ('r', -4.1, 1.4, 0, {}), ('c', 4.15, 1.4, 0, {}), ('c', 4.15, 0.8, 0, {}), ('c', -4.1, 0.8, 0, {}), ('led', 4.15, 0.3, 90, {'c': 'green'})],
    [('ICM-20948', 0.15, -1.5, 0.22), ('9-AXIS IMU', 0.15, -1.9, 0.17)], holes=[(-4.5600000000000005, -1.9599999999999997, 0.14), (-4.5600000000000005, 1.9599999999999997, 0.14), (4.5600000000000005, -1.9599999999999997, 0.14), (4.5600000000000005, 1.9599999999999997, 0.14)])
BOARDS['ms5611'] = small(6.2, 4.4, 'blue', P('vcc gnd sda scl', -1.5), [('soic', 0.15, 1.5, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'MS5611'}), ('r', -2.3, 1.4, 0, {}), ('c', 2.35, 1.4, 0, {}), ('c', 2.35, 0.8, 0, {})],
    [('MS5611', 0, -1.45, 0.22), ('BAROMETER', 0, -1.85, 0.17)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['bmp390'] = small(6.2, 4.4, 'purple', P('vcc gnd sda scl int', -2.0), [('soic', 0.15, 1.5, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'BMP390'}), ('r', -2.3, 1.4, 0, {}), ('c', 2.35, 1.4, 0, {}), ('c', 2.35, 0.8, 0, {})],
    [('BMP390', 0, -1.45, 0.22), ('BAROMETER', 0, -1.85, 0.17)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['bme680'] = small(6.2, 4.4, 'blue', P('vcc gnd sda scl', -1.5), [('soic', 0.15, 1.5, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'BME680'}), ('r', -2.3, 1.4, 0, {}), ('c', 2.35, 1.4, 0, {}), ('c', 2.35, 0.8, 0, {})],
    [('BME680', 0, -1.45, 0.22), ('ENV SENSOR', 0, -1.85, 0.17)], holes=[(-2.8000000000000003, -1.9000000000000001, 0.14), (-2.8000000000000003, 1.9000000000000001, 0.14), (2.8000000000000003, -1.9000000000000001, 0.14), (2.8000000000000003, 1.9000000000000001, 0.14)])
BOARDS['aht20'] = small(6.0, 4.2, 'blue', P('vcc gnd sda scl', -1.5), [('r', -2.2, 1.35, 0, {}), ('c', 2.25, 1.35, 0, {}), ('c', 2.25, 0.75, 90, {}), ('led', -2.5, 0.7, 90, {'c': 'green'})],
    [('AHT20', 0, -1.4, 0.22)], holes=[(-2.7199999999999998, -1.82, 0.14), (-2.7199999999999998, 1.82, 0.14), (2.7199999999999998, -1.82, 0.14), (2.7199999999999998, 1.82, 0.14)])
BOARDS['sht40'] = small(6.0, 4.2, 'purple', P('vcc gnd sda scl', -1.5), [('r', -2.2, 1.35, 0, {}), ('c', 2.25, 1.35, 0, {}), ('c', 2.25, 0.75, 90, {}), ('led', -2.5, 0.7, 90, {'c': 'green'})],
    [('SHT40', 0, -1.4, 0.22)], holes=[(-2.7199999999999998, -1.82, 0.14), (-2.7199999999999998, 1.82, 0.14), (2.7199999999999998, -1.82, 0.14), (2.7199999999999998, 1.82, 0.14)])
BOARDS['tmp117'] = small(5.8, 4.2, 'purple', P('vcc gnd sda scl', -1.5), [('r', -2.1, 1.35, 0, {}), ('c', 2.15, 1.35, 0, {}), ('c', 2.15, 0.75, 90, {}), ('led', -2.4, 0.7, 90, {'c': 'green'})],
    [('TMP117', 0, -1.4, 0.22)], holes=[(-2.62, -1.82, 0.14), (-2.62, 1.82, 0.14), (2.62, -1.82, 0.14), (2.62, 1.82, 0.14)])
BOARDS['tsl2591'] = small(6.6, 4.6, 'purple', P('vcc gnd sda scl int', -2.0), [('soic', 0.2, 1.55, 0, {'n': 6, 'w': 0.6, 'd': 0.8, 't': 'TSL'}), ('r', -2.5, 1.45, 0, {}), ('c', 2.55, 1.45, 0, {}), ('c', 2.55, 0.85, 0, {}), ('led', 2.55, 0.35, 90, {'c': 'green'})],
    [('TSL2591', 0, -1.5, 0.22), ('LUX SENSOR', 0, -1.9, 0.17)], holes=[(-3.0, -1.9999999999999998, 0.14), (-3.0, 1.9999999999999998, 0.14), (3.0, -1.9999999999999998, 0.14), (3.0, 1.9999999999999998, 0.14)])
BOARDS['adxl345'] = small(7.4, 4.6, 'blue', P('vcc gnd sda scl cs int', -2.5), [('qfp', 0.1, 1.55, 0, {'n': 4, 's': 0.8, 't': 'ADXL'}), ('r', -2.75, 1.45, 0, {}), ('c', 2.8, 1.45, 0, {}), ('c', 2.8, 0.85, 0, {}), ('led', -2.75, 0.85, 90, {'c': 'green'})],
    [('ADXL345', 0, -1.5, 0.22), ('3-AXIS', 0, -1.9, 0.17)], holes=[(-3.3800000000000003, -1.9799999999999998, 0.14), (-3.3800000000000003, 1.9799999999999998, 0.14), (3.3800000000000003, -1.9799999999999998, 0.14), (3.3800000000000003, 1.9799999999999998, 0.14)])
BOARDS['vl53l1x'] = small(7.4, 4.8, 'purple', P('vcc gnd sda scl xshut int', -2.5), [('r', -2.6, 1.45, 0, {}), ('c', -2.6, 0.85, 0, {}), ('c', 2.85, 1.35, 0, {}), ('led', 3.1, 0.7, 90, {'c': 'red'})],
    [('VL53L1X', 0.4, -1.55, 0.22), ('TOF 4M', 0.4, -1.95, 0.17)], holes=[(-3.3800000000000003, -2.08, 0.14), (-3.3800000000000003, 2.08, 0.14), (3.3800000000000003, -2.08, 0.14), (3.3800000000000003, 2.08, 0.14)])
BOARDS['as5600'] = small(7.6, 4.8, 'purple', P('vcc gnd sda scl out dir', -2.5), [('qfp', 0.2, 1.55, 0, {'n': 4, 's': 0.8, 't': 'AS5600'}), ('r', -2.85, 1.45, 0, {}), ('c', 2.9, 1.45, 0, {}), ('c', 2.9, 0.85, 0, {}), ('led', -2.85, 0.85, 90, {'c': 'green'})],
    [('AS5600', 0, -1.55, 0.22), ('MAGNETIC ENCODER', 0, -1.95, 0.17)], holes=[(-3.48, -2.08, 0.14), (-3.48, 2.08, 0.14), (3.48, -2.08, 0.14), (3.48, 2.08, 0.14)])
BOARDS['rcwl0516'] = small(7.6, 4.8, 'red', P('vcc gnd out cds v33', -2.0), [('soic', 0.3, 1.55, 0, {'n': 8, 'w': 0.68, 'd': 0.9, 't': 'RCWL'}), ('r', -2.85, 1.45, 0, {}), ('c', 2.9, 1.45, 0, {}), ('led', 2.9, 0.85, 90, {'c': 'red'})],
    [('RCWL-0516', 0, -1.55, 0.22), ('RADAR MOTION', 0, -1.95, 0.17)], holes=[(-3.48, -2.08, 0.14), (-3.48, 2.08, 0.14), (3.48, -2.08, 0.14), (3.48, 2.08, 0.14)])
BOARDS['knock'] = small(5.6, 4.2, 'blue', P('vcc gnd out', -1.0), [('soic', 0.15, 1.5, 0, {'n': 8, 'w': 0.62, 'd': 0.82, 't': 'LM393'}), ('trim', -1.9, 1.45, 0, {}), ('r', 2.1, 1.4, 0, {}), ('led', 2.1, 0.8, 90, {'c': 'green'})],
    [('KNOCK', 0, -1.4, 0.22)], holes=[(-2.5199999999999996, -1.82, 0.14), (-2.5199999999999996, 1.82, 0.14), (2.5199999999999996, -1.82, 0.14), (2.5199999999999996, 1.82, 0.14)])
BOARDS['max4466'] = small(5.8, 4.2, 'blue', P('vcc gnd out', -1.0), [('soic', 0.15, 1.5, 0, {'n': 6, 'w': 0.58, 'd': 0.78, 't': 'MAX4466'}), ('trim', -1.95, 1.45, 0, {}), ('r', 2.15, 1.4, 0, {}), ('c', 2.15, 0.8, 0, {})],
    [('MAX4466', 0, -1.4, 0.22), ('MIC AMP', 0, -1.8, 0.17)], holes=[(-2.62, -1.82, 0.14), (-2.62, 1.82, 0.14), (2.62, -1.82, 0.14), (2.62, 1.82, 0.14)])
BOARDS['ad8232'] = small(8.6, 4.8, 'blue', P('gnd vcc out lom lop sdn', -2.5), [('soic', 0.2, 1.55, 0, {'n': 20, 'w': 0.72, 'd': 1.05, 't': 'AD8232'}), ('r', -3.3, 1.45, 0, {}), ('r', -3.3, 0.85, 0, {}), ('c', 3.35, 1.45, 0, {}), ('led', 3.35, 0.85, 90, {'c': 'green'})],
    [('AD8232', 0, -1.55, 0.22), ('ECG FRONT END', 0, -1.95, 0.17)], holes=[(-3.98, -2.08, 0.14), (-3.98, 2.08, 0.14), (3.98, -2.08, 0.14), (3.98, 2.08, 0.14)])
BOARDS['tfmini'] = small(6.8, 4.6, 'blue', P('vcc gnd txd rxd', -1.5), [('soic', 0.15, 1.55, 0, {'n': 8, 'w': 0.65, 'd': 0.88, 't': 'TF-LUNA'}), ('r', -2.45, 1.45, 0, {}), ('c', 2.5, 1.45, 0, {}), ('c', 2.5, 0.85, 0, {}), ('led', 2.5, 0.35, 90, {'c': 'green'})],
    [('TF-LUNA', 0, -1.5, 0.22), ('LIDAR', 0, -1.9, 0.17)], holes=[(-3.1, -1.9999999999999998, 0.14), (-3.1, 1.9999999999999998, 0.14), (3.1, -1.9999999999999998, 0.14), (3.1, 1.9999999999999998, 0.14)])
BOARDS['lcd1602_3v3'] = small(8.4, 5.0, 'green', P('vcc gnd sda scl', -1.5), [('soic', 0.3, 1.6, 0, {'n': 16, 'w': 0.72, 'd': 1.0, 't': 'LCD'}), ('r', -3.25, 1.5, 0, {}), ('c', 3.3, 1.5, 0, {}), ('trim', 3.2, 0.9, 0, {})],
    [('LCD 1602 3V3', 0, -1.7, 0.22)], holes=[(-3.8800000000000003, -2.18, 0.14), (-3.8800000000000003, 2.18, 0.14), (3.8800000000000003, -2.18, 0.14), (3.8800000000000003, 2.18, 0.14)])
BOARDS['a4988'] = {'w': 9.4, 'd': 4.8, 'cx': 0, 'cy': 0, 'ink': 'red', 'pins': [(-3.5, -1.5, 'en'), (-2.5, -1.5, 'ms1'), (-1.5, -1.5, 'ms2'), (-0.5, -1.5, 'ms3'), (0.5, -1.5, 'rst'), (1.5, -1.5, 'slp'), (2.5, -1.5, 'step'), (3.5, -1.5, 'dir'), (-3.5, 1.5, 'vmot'), (-2.5, 1.5, 'gnd'), (-1.5, 1.5, '2b'), (-0.5, 1.5, '2a'), (0.5, 1.5, '1a'), (1.5, 1.5, '1b'), (2.5, 1.5, 'vdd'), (3.5, 1.5, 'gnd2')], 'comps': [('qfp', 0.2, 0.25, 0, {'n': 5, 's': 1.1, 't': 'A4988'}), ('trim', 2.75, 0.7, 0, {}), ('trim', 3.55, 0.7, 0, {}), ('r', -2.6, 0.7, 0, {}), ('r', -3.25, 0.7, 0, {}), ('c', -4.0, 0.7, 90, {}), ('c', 4.0, 0.7, 90, {})], 'silk': [('A4988', -0.2, -0.85, 0.26), ('STEPPER DRIVER', -0.2, -1.2, 0.17)], 'holes': [(-4.38, -2.08, 0.14), (-4.38, 2.08, 0.14), (4.38, -2.08, 0.14), (4.38, 2.08, 0.14)], 'names': 0.34}
BOARDS['tb6612'] = {'w': 9.4, 'd': 4.6, 'cx': 0, 'cy': 0, 'ink': 'purple', 'pins': [(-3.5, -1.5, 'vm'), (-2.5, -1.5, 'vcc'), (-1.5, -1.5, 'gnd'), (-0.5, -1.5, 'ao1'), (0.5, -1.5, 'ao2'), (1.5, -1.5, 'bo2'), (2.5, -1.5, 'bo1'), (3.5, -1.5, 'gnd2'), (-3.5, 1.5, 'pwma'), (-2.5, 1.5, 'ain2'), (-1.5, 1.5, 'ain1'), (-0.5, 1.5, 'stby'), (0.5, 1.5, 'bin1'), (1.5, 1.5, 'bin2'), (2.5, 1.5, 'pwmb'), (3.5, 1.5, 'gnd3')], 'comps': [('soic', 0.2, 0.25, 0, {'n': 24, 'w': 0.72, 'd': 1.0, 't': 'TB6612FNG'}), ('c', -3.1, 0.75, 0, {}), ('c', -3.1, 0.15, 0, {}), ('c', 3.0, 0.75, 0, {}), ('c', 3.0, 0.15, 0, {}), ('r', 3.7, 0.45, 0, {})], 'silk': [('TB6612FNG', -0.1, -0.85, 0.24), ('DUAL MOTOR DRIVER', -0.1, -1.2, 0.16)], 'holes': [(-4.38, -1.9799999999999998, 0.14), (-4.38, 1.9799999999999998, 0.14), (4.38, -1.9799999999999998, 0.14), (4.38, 1.9799999999999998, 0.14)], 'names': 0.34}
BOARDS['esp01'] = {'w': 4.8, 'd': 4.8, 'cx': 0, 'cy': 0, 'ink': 'blue', 'pins': [(-1.5, -1.5, 'txd'), (-0.5, -1.5, 'rxd'), (0.5, -1.5, 'chpd'), (1.5, -1.5, 'rst'), (-1.5, 1.5, 'vcc'), (-0.5, 1.5, 'gnd'), (0.5, 1.5, 'io0'), (1.5, 1.5, 'io2')], 'comps': [('r', -1.55, 0.6, 90, {}), ('r', 1.55, 0.6, 90, {}), ('led', -1.35, -0.6, 90, {'c': 'red'}), ('led', -0.75, -0.6, 90, {'c': 'blue'})], 'silk': [('ESP-01', 0.0, 0.98, 0.2)], 'holes': [], 'names': 0.34}


# upright display boards for the 300-part catalogue
BOARDS["lcd12864"] = up(8.8, 6.0, "blue", P("VCC GND SCK SDA RST DC CS", -3),
    [("r", -3.7, 2.0, 0, {}), ("r", -3.0, 2.0, 0, {}), ("c", 3.7, 2.0, 0, {}), ("c", 3.0, 2.0, 0, {}), ("soic", 0.25, 1.75, 0, dict(n=8, w=0.7, d=1.0, t="ST7920"))],
    [("128x64 LCD", 0, 5.35, 0.26)], holes=corners(8.8, 6.0, 0.34, 0, 3.0, 0.17))
BOARDS["lcd1602_3v3"] = up(8.4, 5.0, "green", P("VCC GND SDA SCL", -1.5),
    [("soic", 0.3, 1.75, 0, dict(n=16, w=0.72, d=1.0, t="LCD")), ("r", -3.25, 1.6, 0, {}), ("c", 3.3, 1.6, 0, {}), ("trim", 3.2, 2.4, 0, {})],
    [("LCD 1602 3V3", 0, 4.35, 0.26)], holes=corners(8.4, 5.0, 0.32, 0, 2.5, 0.17))


# ---------------------------------------------------------------- 400-part catalogue boards
BOARDS['usba_breakout'] = small(6.4, 4.0, 'blue', P(['vbus', 'dm', 'dp', 'gnd'], -1.5), [('r', -2.1, 1.35, 0, {}), ('r', -1.45, 1.35, 0, {}), ('c', 2.25, 1.35, 0, {})],
    [('USB-A 5V', 0, -1.4, 0.22)])
BOARDS['microusb_breakout'] = small(6.8, 4.0, 'blue', P(['vbus', 'dm', 'dp', 'id', 'gnd'], -2.0), [('r', -2.4, 1.35, 0, {}), ('r', -1.75, 1.35, 0, {}), ('c', 2.55, 1.35, 0, {})],
    [('MICRO-USB', 0, -1.4, 0.22)])
BOARDS['sma_breakout'] = small(4.6, 3.8, 'blue', P(['sig', 'gnd'], -1.0), [('r', -1.4, 1.2, 0, {}), ('c', 1.45, 1.2, 0, {})],
    [('SMA', 0, -1.25, 0.22)])
BOARDS['bnc_breakout'] = small(5.0, 4.2, 'blue', P(['sig', 'gnd'], -1.0), [('r', -1.5, 1.35, 0, {}), ('c', 1.55, 1.35, 0, {})],
    [('BNC', 0, -1.4, 0.22)])
BOARDS['tvs_array'] = small(9.0, 3.8, 'purple', P(['io1', 'gnd', 'io2', 'io3', 'vcc', 'io4'], -2.5), [('soic', 0.2, 1.35, 0, {'n': 6, 'w': 0.55, 'd': 0.65, 't': 'USBLC6'}), ('r', -2.9, 1.2, 0, {}), ('c', 3.1, 1.2, 0, {})],
    [('USBLC6-4', 0, -1.35, 0.22)])
BOARDS['seg2'] = small(11.8, 4.4, 'black', P(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp', 'com1', 'com2'], -4.5), [('soic', -2.6, 1.55, 0, {'n': 16, 'w': 0.62, 'd': 0.9, 't': 'DRIVER'}), ('c', 2.9, 1.55, 0, {}), ('r', 2.9, 1.0, 0, {})],
    [('2-DIGIT', 0, -1.55, 0.22)])
BOARDS['hc12'] = small(6.6, 4.2, 'green', P(['vcc', 'gnd', 'txd', 'rxd'], -1.5), [('soic', 1.9, 1.35, 0, {'n': 8, 'w': 0.6, 'd': 0.8, 't': 'SI4463'}), ('r', -1.9, 1.3, 0, {}), ('c', -1.9, 0.7, 0, {}), ('led', 2.35, 0.6, 90, {'c': 'green'})],
    [('HC-12 433MHz', 0, -1.35, 0.22)])
BOARDS['fram'] = small(6.8, 4.4, 'purple', P(['vcc', 'gnd', 'sda', 'scl', 'wp'], -2.0), [('soic', 0.2, 1.45, 0, {'n': 8, 'w': 0.66, 'd': 0.86, 't': 'MB85RC'}), ('r', -2.4, 1.35, 0, {}), ('r', -2.4, 0.75, 0, {}), ('c', 2.65, 1.35, 0, {}), ('led', 2.9, 0.7, 90, {'c': 'green'})],
    [('FRAM 256K', 0, -1.4, 0.22)])
BOARDS['sim7600'] = small(7.4, 5.6, 'red', P(['vcc', 'gnd', 'txd', 'rxd', 'pwr', 'ri'], -2.5), [('soic', 2.0, 1.5, 0, {'n': 16, 'w': 0.65, 'd': 0.9, 't': 'SIM7600'}), ('r', -2.6, 1.45, 0, {}), ('c', -2.6, 0.85, 0, {}), ('led', 2.4, 0.65, 90, {'c': 'green'})],
    [('SIM7600 4G', 0, -1.95, 0.24), ('LTE + GNSS', 0, -2.35, 0.18)], holes=[(-3.3800000000000003, -2.48, 0.14), (-3.3800000000000003, 2.48, 0.14), (3.3800000000000003, -2.48, 0.14), (3.3800000000000003, 2.48, 0.14)])
BOARDS['e32'] = small(8.6, 4.8, 'blue', P(['vcc', 'gnd', 'txd', 'rxd', 'm0', 'm1', 'aux'], -3.0), [('soic', -0.2, 1.45, 0, {'n': 16, 'w': 0.65, 'd': 0.92, 't': 'SX1276'}), ('r', -2.8, 1.35, 0, {}), ('c', 2.9, 1.35, 0, {}), ('c', 2.9, 0.75, 0, {})],
    [('E32 433MHz', 0, -1.55, 0.22), ('1 W LoRa UART', 0, -1.95, 0.18)])
BOARDS['rtc_pcf8523'] = small(6.6, 4.4, 'purple', P(['vcc', 'gnd', 'sda', 'scl', 'int'], -2.0), [('soic', 2.0, 1.45, 0, {'n': 8, 'w': 0.6, 'd': 0.82, 't': 'PCF8523'}), ('r', -2.3, 1.35, 0, {}), ('c', -2.3, 0.75, 0, {}), ('led', 2.4, 0.7, 90, {'c': 'red'})],
    [('PCF8523 RTC', 0, -1.4, 0.22)])
BOARDS['mq9'] = small(5.8, 5.0, 'blue', P(['vcc', 'gnd', 'do', 'ao'], -1.5), [('soic', 1.25, 1.55, 90, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'LM393'}), ('trim', -1.65, 1.55, 0, {}), ('led', 2.1, 1.55, 90, {'c': 'red'}), ('led', -2.2, 1.55, 90, {'c': 'green'}), ('r', 0.35, 1.55, 90, {})],
    [('MQ-9', 0, -2.05, 0.3)], holes=[(-2.6, -2.2, 0.14), (-2.6, 2.2, 0.14), (2.6, -2.2, 0.14), (2.6, 2.2, 0.14)])
BOARDS['mq131'] = small(5.8, 5.0, 'blue', P(['vcc', 'gnd', 'do', 'ao'], -1.5), [('soic', 1.25, 1.55, 90, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'LM393'}), ('trim', -1.65, 1.55, 0, {}), ('led', 2.1, 1.55, 90, {'c': 'red'}), ('led', -2.2, 1.55, 90, {'c': 'green'}), ('r', 0.35, 1.55, 90, {})],
    [('MQ-131', 0, -2.05, 0.3)], holes=[(-2.6, -2.2, 0.14), (-2.6, 2.2, 0.14), (2.6, -2.2, 0.14), (2.6, 2.2, 0.14)])
BOARDS['mpx5010'] = small(6.4, 4.4, 'blue', P(['vcc', 'gnd', 'out'], -1.0), [('soic', 0.15, 1.5, 0, {'n': 8, 'w': 0.62, 'd': 0.86, 't': 'MPX5010'}), ('r', -2.35, 1.4, 0, {}), ('c', 2.4, 1.4, 0, {}), ('c', 2.4, 0.8, 0, {})],
    [('MPX5010', 0, -1.45, 0.22), ('0-10 kPa', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['acs758'] = small(9.0, 5.2, 'blue', P(['vcc', 'gnd', 'out'], -1.0), [('soic', 0.2, 1.55, 0, {'n': 8, 'w': 0.9, 'd': 1.0, 't': 'ACS758'}), ('c', -3.0, 1.4, 0, {}), ('c', 3.0, 1.4, 0, {}), ('led', 3.2, 0.75, 90, {'c': 'red'})],
    [('ACS758 50A', 0, -2.05, 0.24)], holes=[(-4.16, -2.2600000000000002, 0.14), (-4.16, 2.2600000000000002, 0.14), (4.16, -2.2600000000000002, 0.14), (4.16, 2.2600000000000002, 0.14)])
BOARDS['ina226'] = small(9.4, 4.8, 'purple', P(['vcc', 'gnd', 'sda', 'scl', 'inp', 'inn', 'alert'], -3.0), [('soic', 0.1, 1.5, 0, {'n': 10, 'w': 0.64, 'd': 0.85, 't': 'INA226'}), ('r', -3.7, 1.4, 0, {}), ('c', 3.8, 1.4, 0, {}), ('c', 3.8, 0.8, 0, {}), ('led', 3.9, 0.3, 90, {'c': 'green'})],
    [('INA226', 0, -1.55, 0.22)], holes=[(-4.36, -2.06, 0.14), (-4.36, 2.06, 0.14), (4.36, -2.06, 0.14), (4.36, 2.06, 0.14)])
BOARDS['zmpt101b'] = small(6.8, 4.8, 'blue', P(['vcc', 'gnd', 'out'], -1.0), [('soic', 2.0, 1.55, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'AMP'}), ('r', -2.2, 1.4, 0, {}), ('c', -2.2, 0.8, 0, {})],
    [('ZMPT101B', 0, -1.65, 0.22), ('AC VOLTAGE', 0, -2.05, 0.18)], holes=[(-3.08, -2.08, 0.14), (-3.08, 2.08, 0.14), (3.08, -2.08, 0.14), (3.08, 2.08, 0.14)])
BOARDS['sct013'] = small(6.4, 4.4, 'blue', P(['vcc', 'gnd', 'out'], -1.0), [('r', -2.2, 1.35, 0, {}), ('r', -1.4, 1.35, 0, {}), ('c', 2.3, 1.35, 0, {}), ('r', 2.3, 0.75, 0, {})],
    [('SCT-013', 0, -1.45, 0.22), ('100A AC', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['pzem004t'] = small(7.8, 5.6, 'black', P(['vcc', 'gnd', 'txd', 'rxd'], -1.5), [('soic', 2.1, 1.5, 0, {'n': 16, 'w': 0.68, 'd': 0.95, 't': 'V9881'}), ('r', -2.8, 1.4, 0, {}), ('c', -2.8, 0.8, 0, {}), ('led', 2.4, 0.65, 90, {'c': 'green'})],
    [('PZEM-004T', 0, -1.95, 0.24), ('AC ENERGY METER', 0, -2.35, 0.18)], holes=[(-3.58, -2.48, 0.14), (-3.58, 2.48, 0.14), (3.58, -2.48, 0.14), (3.58, 2.48, 0.14)])
BOARDS['as7341'] = small(6.4, 4.4, 'purple', P(['vcc', 'gnd', 'sda', 'scl', 'int'], -2.0), [('r', -2.3, 1.4, 0, {}), ('c', 2.4, 1.4, 0, {}), ('c', 2.4, 0.8, 0, {}), ('led', -2.45, 0.75, 90, {'c': 'green'})],
    [('AS7341', 0, -1.45, 0.22), ('11-CH SPECTRAL', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['pmw3901'] = small(8.6, 4.4, 'blue', P(['vcc', 'gnd', 'cs', 'sck', 'mosi', 'miso', 'int'], -3.0), [('soic', 1.9, 1.4, 0, {'n': 8, 'w': 0.62, 'd': 0.82, 't': 'PMW3901'}), ('r', -2.3, 1.35, 0, {}), ('c', 2.4, 0.75, 0, {})],
    [('PMW3901', 0, -1.45, 0.22), ('OPTICAL FLOW', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['linearray8'] = small(12.8, 3.8, 'black', P(['vcc', 'gnd', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'], -4.5), [('soic', -5.3, 1.35, 0, {'n': 16, 'w': 0.64, 'd': 0.92, 't': 'MUX'}), ('r', 5.5, 1.25, 0, {}), ('c', 5.5, 0.65, 0, {})],
    [('LINE ARRAY 8', 0, -1.4, 0.22)], holes=[(-6.08, -1.5799999999999998, 0.14), (-6.08, 1.5799999999999998, 0.14), (6.08, -1.5799999999999998, 0.14), (6.08, 1.5799999999999998, 0.14)])
BOARDS['emg'] = small(6.4, 4.4, 'red', P(['vcc', 'gnd', 'out'], -1.0), [('soic', 0.6, 1.45, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'AD8226'}), ('r', -2.3, 1.35, 0, {}), ('c', 2.4, 1.35, 0, {}), ('led', 2.4, 0.75, 90, {'c': 'green'})],
    [('EMG SENSOR', 0, -1.45, 0.22), ('MUSCLE SIGNAL', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['gsr'] = small(6.4, 4.4, 'blue', P(['vcc', 'gnd', 'out'], -1.0), [('soic', 1.9, 1.4, 0, {'n': 8, 'w': 0.62, 'd': 0.82, 't': 'MCP6002'}), ('r', -2.3, 1.35, 0, {}), ('c', 2.4, 0.75, 0, {}), ('led', -2.4, 0.75, 90, {'c': 'green'})],
    [('GSR SENSOR', 0, -1.45, 0.22), ('SKIN RESPONSE', 0, -1.85, 0.18)], holes=[(-2.9000000000000004, -1.9000000000000001, 0.14), (-2.9000000000000004, 1.9000000000000001, 0.14), (2.9000000000000004, -1.9000000000000001, 0.14), (2.9000000000000004, 1.9000000000000001, 0.14)])
BOARDS['ld2410'] = small(6.6, 4.8, 'blue', P(['vcc', 'gnd', 'txd', 'rxd', 'out'], -2.0), [('soic', 2.1, 1.45, 0, {'n': 16, 'w': 0.62, 'd': 0.9, 't': 'MCU'}), ('r', -2.4, 1.35, 0, {}), ('c', 2.4, 0.75, 0, {}), ('led', -2.45, 0.7, 90, {'c': 'green'})],
    [('LD2410', 0, -1.6, 0.22), ('24 GHz RADAR', 0, -2.0, 0.18)], holes=[(-2.98, -2.08, 0.14), (-2.98, 2.08, 0.14), (2.98, -2.08, 0.14), (2.98, 2.08, 0.14)])
BOARDS['mlx90640'] = small(6.6, 4.6, 'purple', P(['vcc', 'gnd', 'sda', 'scl', 'int'], -2.0), [('soic', 2.1, 1.35, 0, {'n': 8, 'w': 0.62, 'd': 0.82, 't': 'MLX'}), ('r', -2.4, 1.3, 0, {}), ('c', 2.4, 0.7, 0, {})],
    [('MLX90640', 0, -1.5, 0.22), ('32x24 THERMAL', 0, -1.9, 0.18)], holes=[(-2.98, -1.9799999999999998, 0.14), (-2.98, 1.9799999999999998, 0.14), (2.98, -1.9799999999999998, 0.14), (2.98, 1.9799999999999998, 0.14)])
BOARDS['usbpd'] = small(6.2, 4.2, 'blue', P(['pos', 'neg'], -1.0), [('soic', 1.7, 1.4, 0, {'n': 6, 'w': 0.55, 'd': 0.72, 't': 'PD'}), ('r', -2.0, 1.3, 0, {}), ('c', -2.0, 0.7, 0, {})],
    [('USB-C PD', 0, -1.4, 0.22), ('5/9/12/15/20V', 0, -1.8, 0.17)], holes=[(-2.8000000000000003, -1.8, 0.14), (-2.8000000000000003, 1.8, 0.14), (2.8000000000000003, -1.8, 0.14), (2.8000000000000003, 1.8, 0.14)])
BOARDS['ubec5v'] = small(7.4, 4.6, 'blue', P(['inp', 'inn', 'outp', 'outn'], -1.5), [('ecap', -2.4, 1.5, 0, {'r': 0.45, 'h': 1.0}), ('soic', 2.2, 1.45, 0, {'n': 8, 'w': 0.68, 'd': 0.9, 't': 'REG'}), ('c', 1.1, 0.85, 0, {})],
    [('5V 3A UBEC', 0, -1.5, 0.22), ('SWITCH-MODE BEC', 0, -1.9, 0.17)], holes=[(-3.3800000000000003, -1.9799999999999998, 0.14), (-3.3800000000000003, 1.9799999999999998, 0.14), (3.3800000000000003, -1.9799999999999998, 0.14), (3.3800000000000003, 1.9799999999999998, 0.14)])
BOARDS['l9110s'] = {'w': 8.4, 'd': 5.8, 'cx': 0, 'cy': 0, 'ink': 'red', 'pins': [(-2.5, -1.5, 'vcc'), (-1.5, -1.5, 'gnd'), (-0.5, -1.5, 'ia1'), (0.5, -1.5, 'ib1'), (1.5, -1.5, 'ia2'), (2.5, -1.5, 'ib2'), (-1.5, 1.5, 'oa1'), (-0.5, 1.5, 'ob1'), (0.5, 1.5, 'oa2'), (1.5, 1.5, 'ob2')], 'comps': [('soic', -2.0, 0.15, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'L9110'}), ('soic', 2.0, 0.15, 0, {'n': 8, 'w': 0.62, 'd': 0.85, 't': 'L9110'}), ('led', 0.0, 2.15, 90, {'c': 'red'}), ('c', -3.4, 2.0, 0, {}), ('c', 3.4, 2.0, 0, {})], 'silk': [('L9110S 2-CH', 0, -0.85, 0.22)], 'holes': [(-3.8800000000000003, -2.58, 0.14), (-3.8800000000000003, 2.58, 0.14), (3.8800000000000003, -2.58, 0.14), (3.8800000000000003, 2.58, 0.14)], 'names': 0.34}
BOARDS['drv8825'] = {'w': 9.4, 'd': 4.8, 'cx': 0, 'cy': 0, 'ink': 'purple', 'pins': [(-3.5, -1.5, 'en'), (-2.5, -1.5, 'ms1'), (-1.5, -1.5, 'ms2'), (-0.5, -1.5, 'ms3'), (0.5, -1.5, 'rst'), (1.5, -1.5, 'slp'), (2.5, -1.5, 'step'), (3.5, -1.5, 'dir'), (-3.5, 1.5, 'vmot'), (-2.5, 1.5, 'gnd'), (-1.5, 1.5, '2b'), (-0.5, 1.5, '2a'), (0.5, 1.5, '1a'), (1.5, 1.5, '1b'), (2.5, 1.5, 'fault'), (3.5, 1.5, 'gnd2')], 'comps': [('qfp', 0.2, 0.25, 0, {'n': 5, 's': 1.1, 't': 'DRV8825'}), ('trim', 2.75, 0.7, 0, {}), ('trim', 3.55, 0.7, 0, {}), ('r', -2.6, 0.7, 0, {}), ('r', -3.25, 0.7, 0, {}), ('c', -4.0, 0.7, 90, {}), ('c', 4.0, 0.7, 90, {})], 'silk': [('DRV8825', -0.2, -0.85, 0.26), ('2.5A STEPPER', -0.2, -1.2, 0.17)], 'holes': [(-4.38, -2.08, 0.14), (-4.38, 2.08, 0.14), (4.38, -2.08, 0.14), (4.38, 2.08, 0.14)], 'names': 0.34}
BOARDS['oled128x32'] = up(4.8, 3.0, 'blue', P(['vcc', 'gnd', 'sda', 'scl'], -1.5), [('r', -1.5, 1.2, 0, {}), ('c', 1.55, 1.2, 0, {}), ('c', 1.9, 0.8, 0, {})],
    [('128x32 OLED', 0, 2.55, 0.24)], holes=[(-2.1, 0.30000000000000004, 0.17), (-2.1, 2.7, 0.17), (2.1, 0.30000000000000004, 0.17), (2.1, 2.7, 0.17)])
BOARDS['tft144'] = up(8.8, 4.8, 'blue', P(['vcc', 'gnd', 'cs', 'rst', 'dc', 'mosi', 'sck', 'led'], -3.5), [('r', -1.6, 1.3, 0, {}), ('c', 1.65, 1.3, 0, {}), ('c', 2.0, 0.8, 0, {})],
    [('1.44 TFT', 0, 4.1, 0.24)], holes=[(-2.2, 0.2999999999999998, 0.17), (-2.2, 4.5, 0.17), (2.2, 0.2999999999999998, 0.17), (2.2, 4.5, 0.17)])
BOARDS['tft18'] = up(8.8, 5.4, 'red', P(['vcc', 'gnd', 'cs', 'rst', 'dc', 'mosi', 'sck', 'led'], -3.5), [('r', -1.8, 1.3, 0, {}), ('c', 1.85, 1.3, 0, {}), ('c', 2.2, 0.8, 0, {})],
    [('1.8 TFT', 0, 4.6, 0.24)], holes=[(-2.3800000000000003, 0.31999999999999984, 0.17), (-2.3800000000000003, 5.08, 0.17), (2.3800000000000003, 0.31999999999999984, 0.17), (2.3800000000000003, 5.08, 0.17)])
BOARDS['lcd1602_par'] = up(18.0, 5.6, 'green', P(['vss', 'vdd', 'v0', 'rs', 'rw', 'e', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'A', 'K'], -7.5), [('r', -7.8, 1.4, 0, {}), ('r', -7.3, 1.4, 0, {}), ('c', 8.1, 1.4, 0, {}), ('trim', 8.0, 2.2, 0, {})],
    [('LCD 1602', 0, 4.85, 0.24)], holes=[(-8.66, 0.33999999999999986, 0.17), (-8.66, 5.26, 0.17), (8.66, 0.33999999999999986, 0.17), (8.66, 5.26, 0.17)])
