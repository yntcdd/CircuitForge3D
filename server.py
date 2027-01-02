"""
Circuit Dynamix local server.

  * serves the web app from ./web (same as `python -m http.server`)
  * POST /api/diagram  {data: <base64 image>, media_type: "image/jpeg"}
      -> reads the circuit diagram into a netlist (which parts, and which pins
         are connected) -> {netlist: {...}}
         The web app then lays the netlist out on breadboards (web/js/autobuild.js).

Run:  python server.py        (then open http://localhost:8000)
Diagram reading uses the built-in Python image parser (schematic_reader.py) by
default: no AI model, no account, no tokens. Needs: pip install opencv-python-headless
"""
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "web")
PORT = int(os.environ.get("PORT", "8000"))
# 127.0.0.1 = only this PC can open it (start.bat). A cloud server sets HOST=0.0.0.0 to accept visitors.
HOST = os.environ.get("HOST", "127.0.0.1")
MODEL = "claude-opus-5-5"
MAX_IMAGE_BYTES = 8 * 1024 * 1024

# Diagram reading backends:
#   script - built-in Python image parser (default). No AI, no tokens.
#   local  - an optional vision model served by Ollama on this PC.
#   claude - the optional Anthropic API (needs a key with credits).
# DIAGRAM_BACKEND = script (default), local or claude.
DIAGRAM_BACKEND = os.environ.get("DIAGRAM_BACKEND", "script").strip().lower()
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
LOCAL_MODEL = os.environ.get("DIAGRAM_MODEL", "qwen2.5vl:3b")
LOCAL_TIMEOUT = int(os.environ.get("DIAGRAM_TIMEOUT", "300"))

CHIP_PARTS = ["74LS47", "7400", "7402", "7404", "7408", "7432", "7486"]

# The JSON the app's auto-builder understands. Structured outputs make Claude's
# answer match this schema exactly.
NETLIST_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string", "description": "Short name for the circuit"},
        "notes": {"type": "string", "description": "Assumptions you made (e.g. values you picked), one or two sentences"},
        "unsupported": {"type": "array", "items": {"type": "string"},
                        "description": "Parts on the diagram that are not in the supported list (left out)"},
        "components": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Designator from the diagram, e.g. R1, U1, DS1, D1, S1"},
                    "kind": {"type": "string", "enum": ["resistor", "led", "switch", "ic", "seven_segment", "battery", "power_supply"]},
                    "part": {"type": "string", "enum": [""] + CHIP_PARTS,
                             "description": "Chip part number for kind=ic (use 74LS47 for 7447/74LS47), otherwise empty"},
                    "value": {"type": "number", "description": "Ohms for resistors, volts for batteries / supplies, 0 if not given"},
                    "color": {"type": "string", "enum": ["red", "orange", "amber", "yellow", "green", "cyan", "blue", "violet", "pink", "warmwhite", "white", "coolwhite", "ir", "uv", "none"]},
                    "common": {"type": "string", "enum": ["anode", "cathode", "none"],
                               "description": "For seven_segment: common anode or common cathode"},
                },
                "required": ["id", "kind", "part", "value", "color", "common"],
                "additionalProperties": False,
            },
        },
        "nets": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "Label from the diagram (+5V, 0V, GND, A, B...) or a short made-up name"},
                    "role": {"type": "string", "enum": ["power", "ground", "input", "signal"]},
                    "pins": {"type": "array", "items": {"type": "string"},
                             "description": "Pins on this net as ID.PIN, e.g. U1.16, R3.1, DS1.a, D1.anode, S1.common"},
                },
                "required": ["name", "role", "pins"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["title", "notes", "unsupported", "components", "nets"],
    "additionalProperties": False,
}

SYSTEM_PROMPT = f"""You read electronic circuit diagrams (schematics) and turn them into a netlist for Circuit Dynamix, \
a breadboard simulator used for a school science fair. The app lays the parts out on breadboards and adds the jumper \
wires itself, so you only describe which parts exist and which pins are connected to each other.

Supported parts and their pin names:
- resistor: pins 1 and 2. value = ohms. If the diagram gives no value (e.g. "Rx"), use 0.
- led: pins anode and cathode. color if shown, else "red".
- switch (a slide switch, SPDT): pins left, common, right.
- ic: logic chips {", ".join(CHIP_PARTS)}. Pins are the DIP pin NUMBERS ("1".."16"), exactly as printed on the \
diagram next to the chip. Treat 7447 / 74LS47 / SN74LS47 as "74LS47", and 74LS00 / 74HC00 as "7400" (same for the others).
- seven_segment: a 10-pin 7-segment LED display. Pins a, b, c, d, e, f, g, dp and com. Set common to anode or cathode.
- battery (9 V) and power_supply: pins pos and neg. Only include them if the diagram actually draws one.

Nets:
- A net is a set of pins that are wired together. Every connection on the diagram must appear in exactly one net, and \
a pin appears in at most one net. Include pins joined by a junction dot or a straight wire in the same net.
- Supply rails like +5V / VCC go in ONE net with role "power"; 0V / GND in ONE net with role "ground". Include the \
chip power pins that the diagram shows (e.g. 74LS47 pin 16 = VCC, pin 8 = GND).
- Labelled inputs that come from outside the circuit (e.g. A, B, C, D on a decoder, or "IN") get their own net with \
role "input" containing the pin(s) they drive. The app adds a slide switch for each one.
- Pins that the diagram ties together but connects to nothing else (e.g. pins 3, 4, 5 joined) are one "signal" net.
- Everything else is role "signal".

Use the designators printed on the diagram (R1, U1...). If parts are unlabelled, invent sensible ones \
(R1..Rn, U1, DS1, D1, S1). If the diagram shows "x7" or a repeated resistor (one per segment), list every resistor \
separately. Put any part you cannot represent in "unsupported" instead of guessing, and note assumptions in "notes"."""


NO_CREDENTIALS = ("No diagram reader is set up. For a free reader that runs on this PC, install Ollama and run "
                  "`ollama pull qwen2.5vl:3b` (see the README). Or to use Claude, sign in with `ant auth login` or set "
                  "the ANTHROPIC_API_KEY environment variable, then restart start.bat. (Try the sample diagram meanwhile.)")


def read_diagram_claude(image_b64: str, media_type: str) -> dict:
    """Ask Claude to read the circuit diagram. Returns the netlist dict, or raises DiagramError."""
    try:
        import anthropic
    except ImportError:
        raise DiagramError("The Anthropic Python library isn't installed. Run:  pip install anthropic", 500)

    client = anthropic.Anthropic()   # finds ANTHROPIC_API_KEY or an `ant auth login` profile

    try:
        # streamed so a long think about a busy schematic can't hit an HTTP timeout
        with client.beta.messages.stream(
            model=MODEL,
            max_tokens=64000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",                       # if a safety check declines, retry on the recommended model
            thinking={"type": "adaptive"},
            output_config={
                "effort": "high",                      # reading every wire on a schematic deserves care
                "format": {"type": "json_schema", "schema": NETLIST_SCHEMA},
            },
            system=SYSTEM_PROMPT,
            messages=[{
                "role": "user",
                "content": [
                    {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": image_b64}},
                    {"type": "text", "text": "Read this circuit diagram and return its netlist."},
                ],
            }],
        ) as stream:
            response = stream.get_final_message()
    except anthropic.AuthenticationError:
        raise DiagramError("Claude rejected the API credentials. Check your key, or run `ant auth login` again.", 401)
    except anthropic.PermissionDeniedError as exc:
        raise DiagramError(f"This API key isn't allowed to do that: {exc.message}", 403)
    except anthropic.RateLimitError:
        raise DiagramError("Claude is busy right now (rate limit). Wait a minute and try again.", 429)
    except anthropic.BadRequestError as exc:
        raise DiagramError(f"Claude couldn't use that request: {exc.message}", 400)
    except anthropic.APIStatusError as exc:
        if "credit balance" in str(exc.message).lower():
            raise DiagramError("The Claude account has no API credits left. Add credits in the Claude Console.", 402)
        raise DiagramError(f"Claude API error {exc.status_code}: {exc.message}", 502)
    except anthropic.APIConnectionError:
        raise DiagramError("Couldn't reach Claude. Reading a diagram needs an internet connection.", 503)
    except TypeError as exc:
        if "authentication" in str(exc).lower():   # the SDK found no API key or `ant auth login` profile
            raise DiagramError(NO_CREDENTIALS, 401)
        raise

    if response.stop_reason == "refusal":
        raise DiagramError("Claude declined to read this image.", 422)
    if response.stop_reason == "max_tokens":
        raise DiagramError("The diagram was too big to read in one go. Try cropping it to just the circuit.", 422)
    text = next((b.text for b in response.content if b.type == "text"), None)
    if not text:
        raise DiagramError("Claude didn't return a netlist. Try a clearer picture.", 502)
    try:
        netlist = json.loads(text)
    except json.JSONDecodeError:
        raise DiagramError("Claude's answer wasn't valid JSON. Please try again.", 502)
    print(f"[diagram] {netlist.get('title')!r}: {len(netlist.get('components', []))} parts, "
          f"{len(netlist.get('nets', []))} nets (request {response._request_id})", flush=True)
    return netlist


class DiagramError(Exception):
    def __init__(self, message, status=500):
        super().__init__(message)
        self.status = status


# ---------------------------------------------------------- built-in image reader
def script_reader():
    import importlib.util
    ready = importlib.util.find_spec("cv2") is not None
    letters = importlib.util.find_spec("PIL") is not None
    note = "runs on this PC, no tokens" if ready else "needs opencv-python-headless"
    if ready and not letters:
        note += " (install pillow too, or short labels like 4A won't be read)"
    return {"ready": ready, "model": "python-opencv", "note": note, "letters": letters}


def read_diagram_script(image_b64: str) -> dict:
    """Read the diagram with plain Python image processing. No AI, no network, no tokens."""
    try:
        import schematic_reader
    except ImportError as exc:
        raise DiagramError(f"The built-in reader isn't ready ({exc}). Install it with: "
                           "pip install opencv-python-headless", 503)
    try:
        netlist = schematic_reader.read_netlist(base64.b64decode(image_b64, validate=True))
    except schematic_reader.SchematicError as exc:
        raise DiagramError(str(exc), 422)
    except Exception as exc:
        print(f"[diagram] built-in reader failed: {exc!r}", flush=True)
        raise DiagramError("The built-in image reader hit a problem with this picture. "
                           "Try a cleaner, straight-on scan.", 500)
    if not isinstance(netlist, dict) or not isinstance(netlist.get("components"), list) \
            or not isinstance(netlist.get("nets"), list):
        raise DiagramError("The built-in reader didn't produce a netlist.", 500)
    print(f"[diagram] built-in: {netlist.get('title')!r}: "
          f"{len(netlist['components'])} parts, {len(netlist['nets'])} nets", flush=True)
    return netlist


def read_brd_file(text: str) -> dict:
    """A Tinkercad circuit exported as an Eagle .brd file: exact parts and connections, no picture reading."""
    try:
        import tinkercad_import
        from schematic_reader import SchematicError
    except ImportError as exc:
        raise DiagramError(f"The Tinkercad importer isn't ready ({exc}). Install: pip install opencv-python-headless", 503)
    try:
        netlist = tinkercad_import.read_brd(text)
    except SchematicError as exc:
        raise DiagramError(str(exc), 422)
    print(f"[diagram] tinkercad .brd: {len(netlist['components'])} parts, {len(netlist['nets'])} nets", flush=True)
    return netlist


# ------------------------------------------------------------------ local reader (Ollama)
def ollama_models():
    """Model names Ollama has installed, or None when Ollama isn't running."""
    try:
        with urllib.request.urlopen(OLLAMA_URL + "/api/tags", timeout=0.8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return {m.get("name", "") for m in data.get("models", [])}
    except Exception:
        return None


def claude_creds_present():
    """Cheap local check for a Claude API key or an `ant auth login` profile (no SDK import)."""
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"):
        return True
    base = os.environ.get("ANTHROPIC_CONFIG_DIR")
    if not base:
        appdata = os.environ.get("APPDATA") or os.path.join(os.path.expanduser("~"), "AppData", "Roaming")
        base = os.path.join(appdata, "Anthropic")
    for sub in ("configs", "credentials"):
        folder = os.path.join(base, sub)
        if os.path.isdir(folder) and any(name.endswith(".json") for name in os.listdir(folder)):
            return True
    return False


def local_reader():
    names = ollama_models()
    if names is None:
        return {"ready": False, "model": LOCAL_MODEL, "note": "Ollama isn't running"}
    if LOCAL_MODEL in names:
        return {"ready": True, "model": LOCAL_MODEL, "note": "runs on this PC, no tokens"}
    return {"ready": False, "model": LOCAL_MODEL, "note": f"model not installed (run: ollama pull {LOCAL_MODEL})"}


def claude_reader():
    if claude_creds_present():
        return {"ready": True, "model": MODEL, "note": "uses API credits"}
    return {"ready": False, "model": MODEL, "note": "needs an API key with credits"}


def reader_info():
    script = script_reader()
    local = local_reader() if DIAGRAM_BACKEND == "local" else None
    claude = claude_reader() if DIAGRAM_BACKEND == "claude" else None
    ready = {"script": script["ready"], "local": bool(local and local["ready"]),
             "claude": bool(claude and claude["ready"])}
    backend = DIAGRAM_BACKEND if DIAGRAM_BACKEND in ready else "script"
    if not ready[backend]:
        backend = "none"
    info = {"backend": backend, "mode": DIAGRAM_BACKEND, "script": script,
            "model": {"script": script["model"], "local": LOCAL_MODEL, "claude": MODEL}.get(backend, "")}
    if local:
        info["local"] = local
    if claude:
        info["claude"] = claude
    return info


def parse_netlist_json(text):
    t = re.sub(r"^```[a-zA-Z0-9_-]*\s*", "", (text or "").strip())
    t = re.sub(r"\s*```$", "", t)
    candidates = [t]
    start, end = t.find("{"), t.rfind("}")
    if start >= 0 and end > start:
        candidates.append(t[start:end + 1])
    for candidate in candidates:
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            continue
    raise DiagramError("The diagram reader's answer wasn't valid JSON. Try a clearer picture.", 502)


def _ollama_chat(payload):
    req = urllib.request.Request(OLLAMA_URL + "/api/chat",
                                 data=json.dumps(payload).encode("utf-8"),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=LOCAL_TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def read_diagram_local(image_b64: str) -> dict:
    """Read the diagram with a vision model running in Ollama. No tokens, works offline."""
    payload = {
        "model": LOCAL_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": "Read this circuit diagram and return its netlist as JSON.",
             "images": [image_b64]},
        ],
        "stream": False,
        "format": NETLIST_SCHEMA,       # structured output: Ollama 0.5+
        "options": {"temperature": 0, "num_ctx": 8192, "num_predict": 4096},
    }
    try:
        body = _ollama_chat(payload)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        if exc.code == 404:
            raise DiagramError(f"The local model “{LOCAL_MODEL}” isn't installed. Run:  ollama pull {LOCAL_MODEL}", 503)
        if exc.code == 400 and "format" in detail.lower():
            payload["format"] = "json"  # older Ollama without JSON-schema support
            try:
                body = _ollama_chat(payload)
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
                raise DiagramError(f"The local reader rejected the request: {detail[:300]}", 502)
        else:
            raise DiagramError(f"Local reader error {exc.code}: {detail[:300]}", 502)
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError) or "timed out" in str(exc.reason).lower():
            raise DiagramError("The local model took too long to read the diagram. Try a smaller picture.", 504)
        raise DiagramError("The local diagram reader isn't running. Open the Ollama app (or run `ollama serve`), "
                           "then try again.", 503)
    except TimeoutError:
        raise DiagramError("The local model took too long to read the diagram. Try a smaller picture.", 504)

    netlist = parse_netlist_json((body.get("message") or {}).get("content", ""))
    if not isinstance(netlist, dict) or not isinstance(netlist.get("components"), list) \
            or not isinstance(netlist.get("nets"), list):
        raise DiagramError("The local model didn't return a netlist. Try a clearer picture, or a bigger model "
                           "(set DIAGRAM_MODEL, e.g. qwen2.5vl:7b).", 502)
    print(f"[diagram] local {body.get('model', LOCAL_MODEL)}: {netlist.get('title')!r}: "
          f"{len(netlist['components'])} parts, {len(netlist['nets'])} nets", flush=True)
    return netlist


def read_diagram(image_b64: str, media_type: str) -> dict:
    info = reader_info()
    if info["backend"] == "script":
        return read_diagram_script(image_b64)
    if info["backend"] == "local":
        return read_diagram_local(image_b64)
    if info["backend"] == "claude":
        return read_diagram_claude(image_b64, media_type)
    if DIAGRAM_BACKEND == "script":
        raise DiagramError(f"The built-in reader isn't ready: {info['script']['note']}. "
                           "Install it with: pip install opencv-python-headless", 503)
    if DIAGRAM_BACKEND == "local":
        raise DiagramError(f"The local diagram reader isn't ready: {info['local']['note']}. "
                           f"Install/start it and try again (ollama pull {LOCAL_MODEL}).", 503)
    raise DiagramError(NO_CREDENTIALS, 401)


class Handler(SimpleHTTPRequestHandler):
    # Keep the connection open between the editor's many small requests (models,
    # thumbnails, scripts). Over a remote connection this removes a full round
    # trip from almost every file the first screen needs.
    protocol_version = "HTTP/1.1"
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript",
                      ".glb": "model/gltf-binary", ".json": "application/json", ".wasm": "application/wasm"}

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if path.startswith(("/assets/", "/vendor/")):
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if status >= 400:
            self.close_connection = True
            self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.rstrip("/") == "/api/reader":
            self.send_json(200, reader_info())
            return
        super().do_GET()

    def do_POST(self):
        if self.path.rstrip("/") != "/api/diagram":
            self.send_json(404, {"error": "Unknown endpoint"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_IMAGE_BYTES * 2:
                raise DiagramError("The image is missing or too large (keep it under about 8 MB).", 413)
            req = json.loads(self.rfile.read(length))
            if isinstance(req.get("brd"), str):            # a Tinkercad "Download for Eagle (.brd)" export
                self.send_json(200, {"netlist": read_brd_file(req["brd"])})
                return
            data, media_type = req.get("data"), req.get("media_type", "image/jpeg")
            if not data or media_type not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
                raise DiagramError("Send a JPEG, PNG, GIF or WebP image.", 400)
            self.send_json(200, {"netlist": read_diagram(data, media_type)})
        except DiagramError as exc:
            print(f"[diagram] error: {exc}", flush=True)
            self.send_json(exc.status, {"error": str(exc)})
        except json.JSONDecodeError:
            self.send_json(400, {"error": "Bad request body."})
        except Exception as exc:  # never leave the browser hanging
            import traceback
            traceback.print_exc()
            self.send_json(500, {"error": f"Something went wrong on the server: {exc}"})


def main():
    handler = partial(Handler, directory=WEB)
    ThreadingHTTPServer.request_queue_size = 128      # a page asks for many files at once; the default of 5 turns some away
    server = ThreadingHTTPServer((HOST, PORT), handler)
    shown = "localhost" if HOST in ("127.0.0.1", "0.0.0.0") else HOST
    print(f"Circuit Dynamix running at http://{shown}:{PORT}  (Ctrl+C to stop)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    sys.exit(main())
