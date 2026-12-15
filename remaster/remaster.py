"""Remaster of the 'cow + strawberries' reel.

Usage: python3 remaster.py <input.mp4> <output.mp4> <workdir>

What it does:
  * 720x1280 -> 1080x1920, light denoise, sharpen, a bit more contrast/colour
  * big hook headline at the top (0-2.8 s and 12.5-16.1 s), pop-in animation
  * punch-in zoom on hard cuts, camera shake on the final gun burst
  * audio: clean-up EQ, compression, loudness -14 LUFS / -1.5 dBTP,
    whooshes on cuts, pops on headlines, low thump under the gun burst
"""
import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT, WORK = sys.argv[1], sys.argv[2], Path(sys.argv[3])
WORK.mkdir(parents=True, exist_ok=True)

W, H, FPS = 1080, 1920, 30
FONT = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
RED = (229, 38, 43)
INK = (18, 18, 18)

dur = float(subprocess.check_output([
    "ffprobe", "-v", "error", "-show_entries", "format=duration",
    "-of", "default=nw=1:nk=1", SRC]).decode())
NFRAMES = int(round(dur * FPS))

# ---------------------------------------------------------------- timeline
CUTS = [4.233, 13.033, 16.133]           # punch-in zoom on these cuts
WHOOSH = [2.83, 4.233, 13.033, 16.133]   # whoosh centred on these cuts
SHAKE = (16.62, 17.45)                    # gun burst
HOOKS = [
    # start, end, lines [(text, colour)]
    (0.05, 2.78, [("МОЛОКО", INK), ("ПОКРАСНЕЕТ?", RED)]),
    (12.50, 16.10, [("А ЕСЛИ СЪЕСТ", INK), ("ПУЛИ?", RED)]),
]


# ---------------------------------------------------------------- stickers
def make_sticker(lines):
    sizes = [78, 104]
    fonts = [ImageFont.truetype(FONT, s) for s in sizes]
    pad_x, pad_y, gap = 48, 30, 6
    boxes = [f.getbbox(t) for (t, _), f in zip(lines, fonts)]
    tw = max(b[2] - b[0] for b in boxes)
    th = sum(b[3] - b[1] for b in boxes) + gap
    bw, bh = tw + 2 * pad_x, th + 2 * pad_y
    m = 40  # margin for shadow / rotation
    img = Image.new("RGBA", (bw + 2 * m, bh + 2 * m), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle(
        (m + 6, m + 14, m + bw + 6, m + bh + 14), 34, fill=(0, 0, 0, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    img.alpha_composite(sh)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((m, m, m + bw, m + bh), 34, fill=(255, 255, 255, 255))
    y = m + pad_y
    for (t, col), f, b in zip(lines, fonts, boxes):
        w = b[2] - b[0]
        d.text((m + (bw - w) / 2 - b[0], y - b[1]), t, font=f, fill=col)
        y += b[3] - b[1] + gap
    return img.rotate(-2.5, resample=Image.BICUBIC, expand=True)


STICKERS = [make_sticker(lines) for _, _, lines in HOOKS]
STICKER_TOP = 250  # below the Reels top bar


def ease_out_back(x):
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def sticker_state(t, start, end):
    """scale, alpha"""
    if t < start or t > end:
        return 0, 0
    a = min(1.0, (t - start) / 0.06)
    s = ease_out_back(min(1.0, (t - start) / 0.28))
    if end - t < 0.18:  # shrink away
        k = (end - t) / 0.18
        s *= 0.6 + 0.4 * k
        a *= k
    return s, a


# ---------------------------------------------------------------- camera
def camera(t):
    """zoom factor, dx, dy (pixels in output space)"""
    z, dx, dy = 1.0, 0.0, 0.0
    for c in CUTS:
        if c <= t < c + 0.35:
            k = 1 - (t - c) / 0.35
            z = max(z, 1 + 0.09 * k * k)
    a, b = SHAKE
    if a <= t <= b:
        k = 1 - (t - a) / (b - a)
        amp = 16 * (0.35 + 0.65 * k)
        z = max(z, 1.045)
        dx = amp * math.sin(t * 2 * math.pi * 13.0)
        dy = amp * 0.7 * math.sin(t * 2 * math.pi * 17.0 + 1.3)
    return z, dx, dy


def apply_camera(img, t):
    z, dx, dy = camera(t)
    if z == 1.0 and dx == 0 and dy == 0:
        return img
    cw, ch = W / z, H / z
    x0 = (W - cw) / 2 - dx / z
    y0 = (H - ch) / 2 - dy / z
    return img.transform((W, H), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch),
                         resample=Image.BICUBIC)


# ---------------------------------------------------------------- video
vf = ("hqdn3d=1.2:1.2:2.5:2.5,"
      f"scale={W}:{H}:flags=lanczos,"
      "cas=0.45,"
      "eq=contrast=1.05:saturation=1.06:gamma=0.98,"
      "vibrance=intensity=0.12")
dec = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-i", SRC, "-vf", vf, "-r", str(FPS),
     "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
silent = WORK / "video.mp4"
enc = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
     "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-c:v", "libx264", "-preset", "slow", "-crf", "18",
     "-pix_fmt", "yuv420p", str(silent)], stdin=subprocess.PIPE)

fsize = W * H * 3
i = 0
while True:
    buf = dec.stdout.read(fsize)
    if len(buf) < fsize:
        break
    t = i / FPS
    img = Image.frombuffer("RGB", (W, H), buf, "raw", "RGB", 0, 1)
    img = apply_camera(img, t).convert("RGBA")
    for (start, end, _), st in zip(HOOKS, STICKERS):
        s, a = sticker_state(t, start, end)
        if s <= 0.01 or a <= 0:
            continue
        sw, sh = max(1, int(st.width * s)), max(1, int(st.height * s))
        layer = st.resize((sw, sh), Image.BICUBIC)
        if a < 1:
            al = layer.getchannel("A").point(lambda v: int(v * a))
            layer.putalpha(al)
        cy = STICKER_TOP + st.height / 2
        img.alpha_composite(layer, (int(W / 2 - sw / 2), int(cy - sh / 2)))
    enc.stdin.write(img.convert("RGB").tobytes())
    i += 1
enc.stdin.close()
enc.wait()
dec.wait()
print(f"video frames: {i}")

# ---------------------------------------------------------------- sfx
SR = 48000
rng = np.random.default_rng(7)
total = np.zeros(int((dur + 1) * SR))


def put(sig, at):
    s = int(at * SR)
    if s < 0:
        sig, s = sig[-s:], 0
    e = min(len(total), s + len(sig))
    total[s:e] += sig[:e - s]


def bandpass_sweep(n, f0, f1):
    """noise through a moving resonant band-pass (simple 2-pole)"""
    x = rng.standard_normal(n)
    y = np.zeros(n)
    y1 = y2 = 0.0
    for k in range(n):
        f = f0 + (f1 - f0) * k / n
        r = 0.985
        th = 2 * math.pi * f / SR
        a1, a2 = -2 * r * math.cos(th), r * r
        yk = (1 - r) * x[k] - a1 * y1 - a2 * y2
        y2, y1 = y1, yk
        y[k] = yk
    return y / (np.abs(y).max() + 1e-9)


def whoosh():
    n = int(0.42 * SR)
    sig = bandpass_sweep(n, 400, 3200)
    env = np.sin(np.linspace(0, math.pi, n)) ** 2.2
    return sig * env


def pop():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 900 * np.exp(-t * 18) + 380
    ph = 2 * math.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 38)


def thump():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 95 * np.exp(-t * 6) + 42
    ph = 2 * math.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7)


for c in WHOOSH:
    put(0.30 * whoosh(), c - 0.26)
for start, _, _ in HOOKS:
    put(0.35 * pop(), start)
put(0.55 * thump(), SHAKE[0])

total = np.clip(total, -1, 1)
sfx = WORK / "sfx.wav"
with wave.open(str(sfx), "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes((total * 32767).astype(np.int16).tobytes())

# ---------------------------------------------------------------- mux
af = ("[0:a]aresample=48000,highpass=f=70,"
      "equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=2.5,"
      "acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=2[v];"
      "[1:a]aresample=48000,volume=0.9[s];"
      "[v][s]amix=inputs=2:duration=first:normalize=0,"
      "loudnorm=I=-14:TP=-1.5:LRA=7[a]")
subprocess.check_call([
    "ffmpeg", "-v", "error", "-y", "-i", SRC, "-i", str(sfx), "-i", str(silent),
    "-filter_complex", af, "-map", "2:v", "-map", "[a]",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-shortest", "-movflags", "+faststart", OUT])
print("done:", OUT)
