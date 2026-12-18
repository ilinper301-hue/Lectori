"""Estudio local de Lectori. Solo la orden instalar modifica la aplicación."""
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.error import HTTPError

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DATA = ROOT.parent / ".lectori-studio"
HOST = "127.0.0.1:8765"
KEY = os.getenv("ELEVENLABS_API_KEY")
DEFAULT_VOICE = "KHCvMklQZZo0O30ERnVn"  # Sara Martin - Gentle and Layered
LETTERS = "a e i o u l m s n h d f p t r rr b v ñ y c z q g j ll ch k w x".split()
# Convención probada con la voz del proyecto. No es IPA estricto.
WORDS = dict(cara="ˈkara", carro="ˈkarro", pero="ˈpero", perro="ˈperro",
             mariposa="mariˈposa", ratón="rraˈton", casa="ˈkasa", caza="ˈkaθa",
             mesa="ˈmesa", pelota="peˈlota", mamá="maˈma")
SOUNDS = dict(ch="tʃ", ll="ʝ", y="ʝ", ñ="ɲ", c="k", q="k", g="ɡ", j="x",
              v="b", x="ks", z="θ", h="", w="w")


def phonetic(kind, text):
    if kind == "palabra":
        return WORDS.get(text, "")
    if kind in ("letra", "letra_larga"):
        symbol = text[0] if kind == "letra_larga" else text
        sound = SOUNDS.get(symbol, symbol)
        return sound + ("ː" if kind == "letra_larga" else "")
    if kind != "silaba":
        return ""
    s = re.sub("c(?=[ei])", "θ", text)
    s = re.sub("g(?=[ei])", "j", s)
    s = re.sub("gu(?=[ei])", "ɡ", s).replace("gü", "ɡw").replace("qu", "k")
    s = re.sub("y$", "i", s)
    s = re.sub("ch|ll|.", lambda m: SOUNDS.get(m[0], m[0]), s)
    if s == "ui":
        return "wi"
    s = re.sub("i(?=[aeou])", "j", s)
    return re.sub("u(?=[aeio])", "w", s)


def inventory():
    rows = {}
    with (ROOT / "lista-audios.csv").open(encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        next(reader)
        items = list(reader)
    for letter in LETTERS:
        items.append(("letra", "audio/letras/" + letter.replace("ñ", "ny") + ".wav", letter))
    for kind, filename, *parts in items:
        text = ",".join(parts)  # La lectura 224 contiene una coma sin comillas.
        name = Path(filename).with_suffix(".wav").as_posix()
        if not re.fullmatch(r"audio/[a-z]+/[a-zA-Z0-9_-]+\.wav", name) or name in rows:
            raise ValueError(filename)
        rows[name] = dict(kind=kind, text=text, ipa=phonetic(kind, text),
                          original=(ROOT / name).is_file())
    return rows


ROWS = inventory()


def read(file):
    return json.loads(file.read_text()) if file.exists() else {}


def save(file, obj):
    tmp = file.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False))
    tmp.replace(file)


def catalog():
    takes = read(DATA / "takes.json")
    chosen = read(DATA / "chosen.json")
    rows = {k: dict(v, takes=[], chosen=chosen.get(k)) for k, v in ROWS.items()}
    for uid, take in takes.items():
        if take["name"] in rows:
            rows[take["name"]]["takes"].append(dict(id=uid, **take))
    return dict(rows=rows, connected=bool(KEY), voice=os.getenv("ELEVENLABS_VOICE_ID") or DEFAULT_VOICE,
                defaultVoice=DEFAULT_VOICE)


def api(path, body=None):
    if not KEY:
        raise ValueError("Falta ELEVENLABS_API_KEY en el servidor.")
    req = urllib.request.Request("https://api.elevenlabs.io" + path,
                                 data=json.dumps(body).encode() if body else None,
                                 headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=90) as response:
            return response.read(), response.headers.get("character-cost")
    except HTTPError as e:
        raise ValueError(f"ElevenLabs respondió {e.code}. Revisa permisos, voz y saldo.") from e


def normalize(data):
    # Decodificar solo audio MP3 o WAV en memoria, sin admitir listas de reproducción.
    fmt = "wav" if data.startswith(b"RIFF") else "mp3"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-f", fmt, "-i", "pipe:0",
                          "-t", "301", "-ac", "1", "-ar", "24000", "-f", "s16le", "-"],
                         input=data, capture_output=True, timeout=25, check=True).stdout
    import array
    import io
    import wave
    samples = array.array("h", raw)
    peak = max(map(abs, samples), default=0)
    if peak < 100 or len(samples) > 300 * 24000:
        raise ValueError("Audio vacío, demasiado bajo o superior a cinco minutos.")
    def silence(seq):
        return max(0, next(i for i, x in enumerate(seq) if abs(x) > peak * .002) - 2400)
    start, end = silence(samples), len(samples) - silence(reversed(samples))
    pcm = array.array("h", (round(x * 26000 / peak) for x in samples[start:end]))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setparams((1, 2, 24000, 0, "NONE", "NONE"))
        w.writeframes(pcm.tobytes())
    return out.getvalue()


def generate(d, upload=None):
    name = d["name"]
    row = ROWS[name]
    takes = read(DATA / "takes.json")
    if upload is None:
        voice, speed = d["voice"], float(d["speed"])
        if not re.fullmatch("[a-zA-Z0-9_-]{1,100}", voice) or not .7 <= speed <= 1.2:
            raise ValueError("Revisa la voz y la velocidad.")
        ipa = d.get("ipa", "").strip()
        if len(ipa) > 80 or "/" in ipa or (ipa and not row["ipa"] and row["kind"] != "palabra"):
            raise ValueError("Introduce los sonidos sin barras. Para textos usa lectura natural.")
        text = f'"/{ipa}/"' if ipa else row["text"]
        if name == "audio/letras/h.wav":
            text = "Hache. Esta letra no suena."
        meta = dict(name=name, voice=voice, speed=speed, text=text, model="eleven_v4")
        if not d.get("repeat") and any(meta.items() <= t.items() for t in takes.values()):
            return {"message": "Ya existe esa toma. Usa Repetir para generar otra."}
        body = dict(text=text, model_id="eleven_v4", language_code="es",
                    voice_settings=dict(speed=speed))
        audio, cost = api(f"/v1/text-to-speech/{voice}?output_format=mp3_44100_128", body)
        meta["cost"] = cost
    else:
        audio = upload
        meta = dict(name=name, text="Importación manual")
    uid = secrets.token_hex(12)
    (DATA / (uid + ".wav")).write_bytes(normalize(audio))
    takes[uid] = meta
    save(DATA / "takes.json", takes)
    return {"message": "Toma lista para revisar."}


def choose(name, uid):
    chosen = read(DATA / "chosen.json")
    if uid:
        if read(DATA / "takes.json")[uid]["name"] != name:
            raise ValueError("La toma pertenece a otra entrada.")
        chosen[name] = uid
    else:
        chosen.pop(name, None)
    save(DATA / "chosen.json", chosen)
    return {"message": "Selección guardada."}


def install():
    selected = read(DATA / "chosen.json")
    takes = read(DATA / "takes.json")
    changes = {}
    for name, uid in selected.items():
        if name not in ROWS or takes[uid]["name"] != name:
            raise ValueError(name)
        src = DATA / (uid + ".wav")
        dest = ROOT / name
        if not dest.exists() or dest.read_bytes() != src.read_bytes():
            changes[dest] = src
    if not changes:
        print("Sin cambios.")
        return
    page, worker = ROOT / "index.html", ROOT / "sw.js"
    names = {p.relative_to(ROOT / "audio").with_suffix("").as_posix()
             for p in list((ROOT / "audio").glob("*/*.wav")) + list(changes)}
    html, n = re.subn(r"^AUDX='wav',AUDL=.*$", "AUDX='wav',AUDL=new Set(" +
                      json.dumps(sorted(names)) + ");", page.read_text(), flags=re.M)
    js, m = re.subn(r"const C='lectori-v(\d+)'",
                    lambda match: f"const C='lectori-v{int(match[1])+1}'", worker.read_text())
    if (n, m) != (1, 1):
        raise ValueError("Revisa el inventario y la versión de caché.")
    for dest, src in changes.items():
        dest.parent.mkdir(exist_ok=True)
        if dest.exists():
            old = dest.read_bytes()
            (DATA / (hashlib.sha256(old).hexdigest()+".bak")).write_bytes(old)
        dest.write_bytes(src.read_bytes())
        print(dest.relative_to(ROOT))
    page.write_text(html)
    worker.write_text(js)


class Handler(BaseHTTPRequestHandler):
    def answer(self, data, mime="application/json", status=200):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def serve(self):
        if self.headers.get("Host") != HOST:
            return self.send_error(403)
        if self.command == "GET":
            if self.path == "/":
                return self.answer((HERE / "studio.html").read_bytes(), "text/html;charset=utf-8")
            if self.path == "/catalog":
                return self.answer(catalog())
            if self.path[1:] in ROWS:
                return self.answer((ROOT / self.path[1:]).read_bytes(), "audio/wav")
            if re.fullmatch("/[0-9a-f]{24}.wav", self.path):
                return self.answer((DATA / self.path[1:]).read_bytes(), "audio/wav")
            return self.send_error(404)
        if (self.headers.get("Origin") != "http://" + HOST or
                self.headers.get("X-Studio") != "1"):
            return self.send_error(403)
        size = int(self.headers["Content-Length"])
        if not 0 < size <= 32000000:
            return self.send_error(413)
        body = self.rfile.read(size)
        if self.path.startswith("/import/"):
            return self.answer(generate({"name": self.path[8:]}, body))
        d = json.loads(body)
        if self.path == "/generate":
            return self.answer(generate(d))
        if self.path == "/choose":
            return self.answer(choose(d["name"], d["id"]))
        if self.path == "/voices":
            voices = json.loads(api("/v1/voices")[0])["voices"]
            return self.answer([dict(id=v["voice_id"], name=v["name"]) for v in voices])
        self.send_error(404)

    def handle_request_safe(self):
        try:
            self.serve()
        except ValueError as exc:
            self.answer({"error": str(exc)}, status=400)
        except (OSError, KeyError, TypeError, subprocess.SubprocessError):
            self.answer({"error": "Revisa conexión, archivo y FFmpeg. Comprueba el consumo antes de repetir."}, status=400)

    do_GET = do_POST = handle_request_safe


if __name__ == "__main__":
    DATA.mkdir(mode=0o700, exist_ok=True)
    if sys.argv[1:] == ["instalar"]:
        install()
    else:
        print("Abre http://" + HOST, flush=True)
        HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
