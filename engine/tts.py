"""Voice-over for a reel with ElevenLabs: one request per line from reel.json,
then silence-trimmed 48 kHz mono WAVs  <reel>/vo/t1.wav ...

The API key is NOT read from a file or variable: in the cloud session the network
proxy adds it to requests to api.elevenlabs.io (Network secrets of the environment).
Locally, set ELEVENLABS_API_KEY and it is sent in the xi-api-key header.

Usage: python3 engine/tts.py reels/<slug> [line numbers to redo, e.g. 2 5]
"""
import json
import os
import subprocess
import sys
from pathlib import Path

reel = Path(sys.argv[1])
only = {int(x) for x in sys.argv[2:]}
cfg = json.loads((reel / "reel.json").read_text())
v = cfg["voice"]
texts = [l["text"] for l in cfg["lines"]]
vo = reel / "vo"
vo.mkdir(exist_ok=True)

for i, text in enumerate(texts, 1):
    if only and i not in only:
        continue
    body = {
        "text": text, "model_id": v["model_id"], "language_code": v.get("language_code", "ru"),
        "voice_settings": {"stability": v["stability"], "similarity_boost": v["similarity_boost"],
                           "style": v["style"], "use_speaker_boost": True, "speed": v.get("speed", 1.0)},
    }
    prev, nxt = " ".join(texts[:i - 1])[-300:], " ".join(texts[i:])[:300]
    if prev:
        body["previous_text"] = prev
    if nxt:
        body["next_text"] = nxt
    mp3 = vo / f"l{i}.mp3"
    cmd = ["curl", "-s", "-o", str(mp3), "-w", "%{http_code}", "-X", "POST",
           f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}?output_format=mp3_44100_128",
           "-H", "Content-Type: application/json", "-d", json.dumps(body, ensure_ascii=False)]
    if os.environ.get("ELEVENLABS_API_KEY"):
        cmd[1:1] = ["-H", f"xi-api-key: {os.environ['ELEVENLABS_API_KEY']}"]
    code = subprocess.check_output(cmd).decode()
    if code != "200":
        sys.exit(f"line {i}: HTTP {code}: {mp3.read_text(errors='replace')[:300]}")
    subprocess.check_call([
        "ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-af",
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse",
        "-ar", "48000", "-ac", "1", str(vo / f"t{i}.wav")])
    print(f"line {i} ok: {text}")
