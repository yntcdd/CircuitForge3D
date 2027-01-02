"""Import a Tinkercad Circuits design exported as an Eagle board file (.brd). No AI.

In Tinkercad Circuits: Export (top right) -> "Download for Eagle (.brd)". That file is XML
that lists every part (<element>) and every connection (<signal> with <contactref>s), so
the circuit can be rebuilt exactly, without reading any picture.

Which Circuit Dynamix part each Tinkercad part becomes is decided from its name (R1, LED1,
BAT1 ...), its package/library and its value. Parts Circuit Dynamix doesn't have (an Arduino,
a motor ...) are listed as "not built" instead of being guessed.
"""
import re
import xml.etree.ElementTree as ET

from schematic_reader import SchematicError
from schematic_generic import parse_value

CHIP_NUMBERS = {"00": "7400", "02": "7402", "04": "7404", "08": "7408", "32": "7432", "86": "7486", "47": "74LS47"}
LED_COLORS = ("red", "yellow", "green", "blue", "white")


def _pads_of_packages(root):
    pads = {}
    for lib in root.iter("library"):
        lname = lib.get("name", "")
        for pkg in lib.iter("package"):
            names = [p.get("name") for p in pkg if p.tag in ("pad", "smd") and p.get("name")]
            pads[(lname, pkg.get("name", ""))] = names
    return pads


def _classify(name, library, package, value, npads):
    n = re.sub(r"[^A-Z0-9]", "", name.upper())
    text = f"{library} {package} {value}".upper()
    if "ARDUINO" in text or "MICROBIT" in text or "ATTINY" in text:
        return None, "a microcontroller board"
    m = re.search(r"74[A-Z]*?(00|02|04|08|32|86|47)\b", text)
    if m:
        return {"kind": "ic", "part": CHIP_NUMBERS[m.group(1)]}, None
    if "7SEG" in text or "SEVEN" in text or n.startswith(("DIS", "SEG")):
        return {"kind": "seven_segment", "common": "cathode" if "CATHODE" in text else "anode"}, None
    if "LED" in text or n.startswith("LED") or (n.startswith("D") and any(c.upper() in value.upper() for c in LED_COLORS)):
        color = next((c for c in LED_COLORS if c.upper() in text), "red")
        return {"kind": "led", "color": color}, None
    if "PIEZO" in text or "BUZZ" in text or n.startswith(("PZ", "BZ", "BUZ", "PIEZO")):
        return {"kind": "buzzer"}, None
    if "POT" in text or "TRIM" in text or (n.startswith("R") and npads == 3):
        return {"kind": "potentiometer"}, None
    if n.startswith(("BAT", "VCC", "PS", "PWR")) or "BATTERY" in text or (n.startswith("V") and npads == 2):
        return {"kind": "battery"}, None
    if n.startswith(("S", "BTN", "PB", "KEY")) or "SWITCH" in text or "BUTTON" in text:
        if npads == 3:
            return {"kind": "switch"}, None
        return {"kind": "pushbutton"}, None
    if n.startswith("R") and "RGB" not in text:
        return {"kind": "resistor"}, None
    if n.startswith("C"):
        return {"kind": "capacitor"}, None
    if n.startswith("D"):
        return {"kind": "diode"}, None
    return None, f"“{value or package or library}”"


def _pin(kind, pad, pads):
    p = pad.strip().upper().replace("TERMINAL", "").strip()
    if kind in ("led", "diode"):
        if p in ("A", "ANODE", "+", "1", "P"):
            return "anode"
        if p in ("C", "K", "CATHODE", "-", "2", "N"):
            return "cathode"
    if kind in ("battery", "buzzer", "capacitor"):
        if p in ("+", "POS", "POSITIVE", "VCC"):
            return "+"
        if p in ("-", "NEG", "NEGATIVE", "GND"):
            return "-"
        order = sorted(pads)
        if pad in order and len(order) == 2:
            return "+" if order.index(pad) == 0 else "-"
    if kind == "resistor":
        order = sorted(pads)
        return str(order.index(pad) + 1) if pad in order else pad
    if kind == "potentiometer":
        if p in ("W", "WIPER", "S", "2"):
            return "wiper"
        order = [q for q in sorted(pads) if q.strip().upper() not in ("W", "WIPER", "S", "2")]
        return "end1" if order and pad == order[0] else "end2"
    return pad.strip().lower()


def read_brd(text):
    """Netlist for a Tinkercad / Eagle .brd file."""
    if "<!ENTITY" in text or "<!DOCTYPE" in text and "[" in text.split("<!DOCTYPE", 1)[1].split(">", 1)[0]:
        raise SchematicError("That file has XML features I don't open, for safety.")
    try:
        root = ET.fromstring(text)
    except ET.ParseError:
        raise SchematicError("That isn't an Eagle .brd file I can read. In Tinkercad use Export → \"Download for Eagle (.brd)\".")
    elements = list(root.iter("element"))
    if not elements:
        raise SchematicError("No parts were found in that .brd file.")
    pads = _pads_of_packages(root)
    components, unsupported, kinds, padlists = [], [], {}, {}
    for el in elements:
        name = el.get("name", "").strip()
        lib, pkg, value = el.get("library", ""), el.get("package", ""), el.get("value", "") or ""
        plist = pads.get((lib, pkg), [])
        info, why = _classify(name, lib, pkg, value, len(plist))
        if not info:
            unsupported.append(f"{name}: {why}")
            continue
        val = parse_value(value) if value else None
        comp = {"id": name, "kind": info["kind"], "part": info.get("part", ""), "value": 0,
                "color": info.get("color", "none"), "common": info.get("common", "none")}
        if val:
            comp["value"] = val[0]
        if info["kind"] == "battery" and not comp["value"]:
            comp["value"] = 9
        components.append(comp)
        kinds[name] = info["kind"]
        padlists[name] = plist
    nets = []
    for sig in root.iter("signal"):
        refs = []
        for cr in sig.iter("contactref"):
            el, pad = cr.get("element", ""), cr.get("pad", "")
            if el in kinds:
                refs.append(f"{el}.{_pin(kinds[el], pad, padlists[el])}")
        if len(refs) < 2:
            continue
        sname = sig.get("name", "")
        role = "ground" if re.fullmatch(r"(?i)gnd|0v|ground|vss", sname) else \
            "power" if re.fullmatch(r"(?i)vcc|vdd|\+?5v|\+?3v3|\+?9v|v\+", sname) else "signal"
        nets.append({"name": sname if role != "signal" else "", "role": role, "pins": list(dict.fromkeys(refs))})
    if not components:
        raise SchematicError("None of the parts in that file are ones Circuit Dynamix has yet: " + ", ".join(unsupported[:6]))
    return {
        "title": "Tinkercad circuit (from .brd)",
        "notes": f"Imported {len(components)} parts and {len(nets)} connections from the Tinkercad export.",
        "unsupported": unsupported,
        "components": components,
        "nets": nets,
    }
