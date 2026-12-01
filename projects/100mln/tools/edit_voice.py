#!/usr/bin/env python3
"""Assemble the best takes from voice/raw.wav into voice/edit.wav and write voice/edl.json
(source ranges -> output times). Long pauses inside a kept range are shortened."""
import json, re, subprocess
import numpy as np, soundfile as sf
from pathlib import Path
V = Path(__file__).resolve().parent.parent / "voice"
KEEP = [  # (src_start, src_end, gap_after) — best take of each line
    (7.45, 13.95, 0.30), (14.40, 18.35, 0.45), (18.50, 22.75, 0.25), (27.70, 29.75, 0.25),
    (30.15, 40.35, 0.55), (41.95, 46.80, 0.25), (57.60, 62.00, 0.25), (73.35, 75.75, 0.25),
    (76.30, 80.20, 0.40), (80.90, 84.30, 0.55), (84.95, 87.60, 0.25), (87.90, 91.55, 0.25),
    (96.88, 104.72, 0.45), (105.35, 111.60, 0.30), (111.85, 118.30, 0.30), (118.72, 122.35, 0.55),
    (122.95, 131.98, 0.35), (132.48, 136.10, 0.0),
]
MAXPAUSE = 0.42
x, sr = sf.read(V / "raw.wav")
log = subprocess.run(["ffmpeg", "-i", str(V / "raw.wav"), "-af", "silencedetect=noise=-40dB:d=0.25", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
st = [float(v) for v in re.findall(r"silence_start: ([0-9.]+)", log)]
en = [float(v) for v in re.findall(r"silence_end: ([0-9.]+)", log)]
sil = list(zip(st, en))
out, edl, t = [], [], 0.0
fade = int(0.008 * sr)
def piece(a, b):
    global t
    seg = x[int(a * sr):int(b * sr)].copy()
    if len(seg) > 2 * fade:
        seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    out.append(seg); edl.append({"src": [round(a, 3), round(b, 3)], "out": [round(t, 3), round(t + (b - a), 3)]})
    t += b - a
for a, b, gap in KEEP:
    cur = a
    for s0, s1 in sil:
        if s0 > a and s1 < b and s1 - s0 > MAXPAUSE:
            keep = MAXPAUSE / 2
            piece(cur, s0 + keep); cur = s1 - keep
    piece(cur, b)
    if gap:
        out.append(np.zeros(int(gap * sr))); t += gap
y = np.concatenate(out)
sf.write(V / "edit.wav", y, sr)
json.dump(edl, open(V / "edl.json", "w"), indent=0)
print("edited duration", round(len(y) / sr, 2))
