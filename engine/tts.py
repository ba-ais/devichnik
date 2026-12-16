"""Voice-over for a reel with ElevenLabs: one request per line from reel.json,
then trimmed 48 kHz mono WAVs  <reel>/vo/t1.wav ... and word timings <reel>/vo/t1.json

The API key is NOT read from a file or variable: in the cloud session the network
proxy adds it to requests to api.elevenlabs.io (Network secrets of the environment).
Locally, set ELEVENLABS_API_KEY and it is sent in the xi-api-key header.

Usage: python3 engine/tts.py reels/<slug> [line numbers to redo, e.g. 2 5]
"""
import base64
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
    meta = vo / f"t{i}.json"
    if not only and meta.exists() and json.loads(meta.read_text()).get("text") == text and (vo / f"t{i}.wav").exists():
        continue  # unchanged line: keep it (saves credits)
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
    resp = vo / f"l{i}.json"
    cmd = ["curl", "-s", "-o", str(resp), "-w", "%{http_code}", "-X", "POST",
           f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}/with-timestamps?output_format=mp3_44100_128",
           "-H", "Content-Type: application/json", "-d", json.dumps(body, ensure_ascii=False)]
    if os.environ.get("ELEVENLABS_API_KEY"):
        cmd[1:1] = ["-H", f"xi-api-key: {os.environ['ELEVENLABS_API_KEY']}"]
    code = subprocess.check_output(cmd).decode()
    if code != "200":
        sys.exit(f"line {i}: HTTP {code}: {resp.read_text(errors='replace')[:300]}")
    data = json.loads(resp.read_text())
    mp3.write_bytes(base64.b64decode(data["audio_base64"]))
    al = data.get("normalized_alignment") or data["alignment"]
    chars, cs, ce = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    resp.unlink()
    # trim to the speech itself (by the alignment), keep word times relative to the trimmed file
    nz = [k for k, c in enumerate(chars) if c.strip()]
    a0 = max(0.0, cs[nz[0]] - 0.03)
    a1 = ce[nz[-1]] + 0.12
    words, cur = [], None
    for c, s0, s1 in zip(chars, cs, ce):
        if c.strip():
            if cur is None:
                cur = [c, s0, s1]
            else:
                cur[0] += c; cur[2] = s1
        elif cur is not None:
            words.append(cur); cur = None
    if cur is not None:
        words.append(cur)
    words = [[w, round(s0 - a0, 3), round(s1 - a0, 3)] for w, s0, s1 in words]
    (vo / f"t{i}.json").write_text(json.dumps({"text": text, "words": words}, ensure_ascii=False))
    subprocess.check_call([
        "ffmpeg", "-v", "error", "-y", "-ss", f"{a0:.3f}", "-to", f"{a1:.3f}", "-i", str(mp3),
        "-af", "afade=t=out:st=%.3f:d=0.06" % max(0, a1 - a0 - 0.06),
        "-ar", "48000", "-ac", "1", str(vo / f"t{i}.wav")])
    print(f"line {i} ok: {text}")
