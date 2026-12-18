"""AI Teacher speech helper.

A very small web service. The teacher page sends a short recording of the child's answer,
this turns it into text with the open-source Whisper model, and sends the text back.
Nothing is saved: the recording is dropped as soon as it has been turned into text.

It protects the rest of the server in four ways:
  1. It rests during market hours (see schedule.py). While resting it does no speech work
     and the model is removed from memory.
  2. It only answers callers who know the secret key.
  3. It only accepts short clips, one at a time, and only so many per minute.
  4. Docker caps its processor and memory share (see docker-compose.yml).
"""
import gc
import hmac
import io
import os
import threading
import time as clock
import wave
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

import schedule

CONFIG = Path(os.environ.get("CONFIG_DIR", "/config"))
MODEL_DIR = os.environ.get("MODEL_DIR", "/models/whisper")
DEFAULTS = {
    "TIMEZONE": "Asia/Kolkata",
    "WEEKDAY_OPEN_FROM": "16:00",
    "WEEKDAY_OPEN_UNTIL": "04:00",
    "WEEKENDS_OPEN_ALL_DAY": "yes",
    "ALLOWED_ORIGINS": "https://reddyamith.github.io, https://getdelegra.com, https://www.getdelegra.com",
    "MAX_CLIP_SECONDS": "10",
    "MAX_CLIPS_PER_MINUTE": "30",
    "CPU_THREADS": "2",
}

try:
    os.nice(15)  # always let the trading app go first
except Exception:
    pass


# ---------- settings and holidays: re-read when the files change, no restart needed ----------
class Files:
    def __init__(self):
        self.stamp = None
        self.settings = dict(DEFAULTS)
        self.holidays = set()
        self.key = ""
        self.lock = threading.Lock()

    def _stamp(self):
        out = []
        for name in ("settings.txt", "holidays.txt", "secret.key"):
            try:
                st = (CONFIG / name).stat()
                out.append((st.st_mtime_ns, st.st_size))
            except OSError:
                out.append(None)
        return out

    def load(self):
        stamp = self._stamp()
        if stamp == self.stamp:
            return self
        with self.lock:
            settings = dict(DEFAULTS)
            try:
                for line in (CONFIG / "settings.txt").read_text().splitlines():
                    line = line.split("#", 1)[0].strip()
                    if "=" in line:
                        k, v = line.split("=", 1)
                        if k.strip().upper() in DEFAULTS and v.strip():
                            settings[k.strip().upper()] = v.strip()
            except OSError:
                pass
            try:
                holidays = schedule.parse_holidays((CONFIG / "holidays.txt").read_text())
            except OSError:
                holidays = set()
            try:
                key = (CONFIG / "secret.key").read_text().strip()
            except OSError:
                key = ""
            self.settings, self.holidays, self.key, self.stamp = settings, holidays, key, stamp
        return self

    def num(self, name):
        try:
            return float(self.settings[name])
        except ValueError:
            return float(DEFAULTS[name])


FILES = Files()


def now_local(f):
    try:
        tz = ZoneInfo(f.settings["TIMEZONE"])
    except Exception:
        tz = ZoneInfo("Asia/Kolkata")
    return datetime.now(tz)


def window(f):
    return dict(
        open_from=schedule.parse_hhmm(f.settings["WEEKDAY_OPEN_FROM"], schedule.time(16, 0)),
        open_until=schedule.parse_hhmm(f.settings["WEEKDAY_OPEN_UNTIL"], schedule.time(4, 0)),
        weekends_open=f.settings["WEEKENDS_OPEN_ALL_DAY"].lower() in ("yes", "true", "1", "on"),
    )


def status(f=None):
    f = f or FILES.load()
    now = now_local(f)
    w = window(f)
    awake = schedule.is_open(now, f.holidays, **w)
    out = {"open": awake, "now": now.strftime("%a %H:%M")}
    if not awake:
        nxt = schedule.next_open(now, f.holidays, **w)
        out["opens"] = schedule.label(nxt.time())
        out["opens_at"] = nxt.isoformat()
    return out


# ---------- the model: loaded on first use, removed from memory while resting ----------
_model = None
_model_lock = threading.Lock()   # one clip at a time
_load_lock = threading.Lock()


def get_model():
    global _model
    with _load_lock:
        if _model is None:
            from faster_whisper import WhisperModel
            _model = WhisperModel(MODEL_DIR, device="cpu", compute_type="int8",
                                  cpu_threads=max(1, int(FILES.num("CPU_THREADS"))), num_workers=1)
        return _model


def drop_model():
    global _model
    with _load_lock:
        if _model is not None:
            _model = None
            gc.collect()
            try:  # hand the freed memory back to the server straight away
                import ctypes
                ctypes.CDLL("libc.so.6").malloc_trim(0)
            except Exception:
                pass


def sleeper():
    while True:
        clock.sleep(60)
        try:
            if not status()["open"] and _model is not None and _model_lock.acquire(blocking=False):
                try:
                    drop_model()
                finally:
                    _model_lock.release()
        except Exception:
            pass


threading.Thread(target=sleeper, daemon=True).start()


def read_wav(data, max_seconds):
    """Returns 16 kHz mono float samples, or raises ValueError with a short reason."""
    try:
        with wave.open(io.BytesIO(data), "rb") as w:
            rate, ch, width, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
            if width != 2 or ch not in (1, 2) or not 8000 <= rate <= 48000:
                raise ValueError("format")
            if n / rate > max_seconds:
                raise ValueError("too long")
            pcm = np.frombuffer(w.readframes(n), dtype="<i2").astype(np.float32) / 32768.0
    except (wave.Error, EOFError):
        raise ValueError("not a wav file")
    if ch == 2:
        pcm = pcm.reshape(-1, 2).mean(axis=1)
    if rate != 16000:
        want = int(len(pcm) * 16000 / rate)
        pcm = np.interp(np.linspace(0, len(pcm) - 1, want), np.arange(len(pcm)), pcm).astype(np.float32)
    if len(pcm) < 16000 * 0.2:
        raise ValueError("too short")
    return pcm


def transcribe(pcm, hint):
    model = get_model()
    segments, _info = model.transcribe(
        pcm, language="en", beam_size=1, temperature=0.0, condition_on_previous_text=False,
        initial_prompt=hint or None, vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 400, "speech_pad_ms": 200},
        no_speech_threshold=0.6, without_timestamps=True)
    return " ".join(s.text.strip() for s in segments).strip()


# ---------- the web part ----------
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
_recent = []
_recent_lock = threading.Lock()


def cors(request, f):
    origin = request.headers.get("origin", "")
    allowed = [o.strip().rstrip("/") for o in f.settings["ALLOWED_ORIGINS"].split(",") if o.strip()]
    if origin and (origin in allowed or "*" in allowed):
        return {"Access-Control-Allow-Origin": origin, "Vary": "Origin",
                "Access-Control-Allow-Headers": "content-type, x-teacher-key",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "86400"}
    return {}


def reply(request, f, body, code=200):
    headers = cors(request, f)
    headers["Cache-Control"] = "no-store"
    return JSONResponse(body, status_code=code, headers=headers)


@app.options("/{path:path}")
def preflight(path: str, request: Request):
    return reply(request, FILES.load(), {})


@app.get("/status")
def get_status(request: Request):
    f = FILES.load()
    st = status(f)
    # The page asks for the status when a lesson starts: get the model ready so the first answer is not slow.
    if st["open"] and _model is None and request.headers.get("origin"):
        threading.Thread(target=get_model, daemon=True).start()
    return reply(request, f, st)


@app.post("/transcribe")
async def post_transcribe(request: Request):
    f = FILES.load()
    st = status(f)
    # Resting: answer straight away, before reading the recording or checking anything else.
    if not st["open"]:
        return reply(request, f, {"resting": True, "opens": st.get("opens", "")})
    given = request.headers.get("x-teacher-key", "")
    if not f.key or not hmac.compare_digest(given.encode(), f.key.encode()):
        return reply(request, f, {"error": "key"}, 401)

    max_seconds = min(30.0, max(2.0, f.num("MAX_CLIP_SECONDS")))
    max_bytes = int(max_seconds * 48000 * 2 * 2) + 4096
    try:
        if int(request.headers.get("content-length", "0")) > max_bytes:
            return reply(request, f, {"error": "too big"}, 413)
    except ValueError:
        pass
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > max_bytes:
            return reply(request, f, {"error": "too big"}, 413)

    now = clock.monotonic()
    with _recent_lock:
        _recent[:] = [t for t in _recent if now - t < 60]
        if len(_recent) >= f.num("MAX_CLIPS_PER_MINUTE"):
            return reply(request, f, {"error": "busy"}, 429)
        _recent.append(now)

    try:
        pcm = read_wav(bytes(data), max_seconds)
    except ValueError as e:
        return reply(request, f, {"error": str(e)}, 400)
    hint = " ".join(request.query_params.get("hint", "").split())[:120]

    from starlette.concurrency import run_in_threadpool

    def work():
        if not _model_lock.acquire(timeout=6):
            return None
        try:
            return transcribe(pcm, hint)
        finally:
            _model_lock.release()

    started = clock.monotonic()
    text = await run_in_threadpool(work)
    if text is None:
        return reply(request, f, {"error": "busy"}, 429)
    return reply(request, f, {"text": text, "ms": int((clock.monotonic() - started) * 1000)})
