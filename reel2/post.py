"""Edit of the rendered frames: hooks, word captions, handle, end card, zooms,
voice-over, synthesized music and sound effects.

Usage: python3 post.py <frames_dir> <vo_dir> <out.mp4> <workdir>   (reads timeline.json)
"""
import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FR, VO, OUT, WORK = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], Path(sys.argv[4])
WORK.mkdir(parents=True, exist_ok=True)
W, H, FPS = 1080, 1920, 30
BLACK = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
ORANGE, BLUE, INK = (255, 122, 0), (46, 107, 255), (18, 18, 18)
HANDLE = "@itaalaybekov"

# timeline (timeline.json, built by make_timeline.py from the voice lines)
import json
TL = json.loads(Path("timeline.json").read_text())
S2, S3, S4, S5, S6, END, CARD = (TL[k] for k in ("s2", "s3", "s4", "s5", "s6", "end", "card"))
CUTS = [S2, S3, S4, S5, S6]
TEXTS = [
    "Если корова ест только морковку — молоко станет оранжевым?",
    "Смотри!",
    "Почти нет. Но каротин из морковки уходит в молочный жир,",
    "поэтому сливочное масло становится жёлтым.",
    "А если корова будет есть звёзды?",
    "Получится Млечный Путь!",
]
LINES = [(f"t{i + 1}.wav", TL["lines"][i], TEXTS[i]) for i in range(6)]
HOOKS = [
    (0.10, S2 - 0.12, [("МОЛОКО СТАНЕТ", INK), ("ОРАНЖЕВЫМ?", ORANGE)]),
    (S5 + 0.05, S6 - 0.08, [("А ЕСЛИ ЕСТЬ", INK), ("ЗВЁЗДЫ?", BLUE)]),
]


def wav_dur(p):
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


# ------------------------------------------------------------ word timings
WORDS = []  # (start, end, word)
for fn, st, text in LINES:
    d = wav_dur(VO / fn)
    words = [w for w in text.replace("—", " ").split() if w.strip()]
    weights = [len(w.strip(",.?!")) + 2 for w in words]
    tot = sum(weights)
    t = st
    for w, k in zip(words, weights):
        dt = d * k / tot
        WORDS.append((t, t + dt, w.strip(",.").upper()))
        t += dt
# keep each word on screen until the next one starts (unless a long gap)
for i in range(len(WORDS) - 1):
    s, e, w = WORDS[i]
    ns = WORDS[i + 1][0]
    if ns - e < 0.45:
        WORDS[i] = (s, ns, w)


# ------------------------------------------------------------ graphics
def sticker(lines):
    fonts = [ImageFont.truetype(BLACK, 78), ImageFont.truetype(BLACK, 104)]
    pad_x, pad_y, gap = 48, 30, 6
    boxes = [f.getbbox(t) for (t, _), f in zip(lines, fonts)]
    tw = max(b[2] - b[0] for b in boxes)
    th = sum(b[3] - b[1] for b in boxes) + gap
    bw, bh = tw + 2 * pad_x, th + 2 * pad_y
    m = 40
    img = Image.new("RGBA", (bw + 2 * m, bh + 2 * m), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((m + 6, m + 14, m + bw + 6, m + bh + 14), 34, fill=(0, 0, 0, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((m, m, m + bw, m + bh), 34, fill=(255, 255, 255, 255))
    y = m + pad_y
    for (t, col), f, b in zip(lines, fonts, boxes):
        d.text((m + (bw - (b[2] - b[0])) / 2 - b[0], y - b[1]), t, font=f, fill=col)
        y += b[3] - b[1] + gap
    return img.rotate(-2.5, resample=Image.BICUBIC, expand=True)


CAP_FONT = ImageFont.truetype(BLACK, 96)
_cap_cache = {}


def caption(word):
    if word not in _cap_cache:
        b = CAP_FONT.getbbox(word, stroke_width=10)
        img = Image.new("RGBA", (b[2] - b[0] + 40, b[3] - b[1] + 40), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.text((20 - b[0], 20 - b[1]), word, font=CAP_FONT, fill=(255, 255, 255),
               stroke_width=10, stroke_fill=(0, 0, 0))
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        sh.putalpha(img.getchannel("A").filter(ImageFilter.GaussianBlur(8)).point(lambda v: v // 2))
        out = Image.new("RGBA", img.size, (0, 0, 0, 0))
        out.alpha_composite(sh, (0, 6))
        out.alpha_composite(img)
        _cap_cache[word] = out
    return _cap_cache[word]


def handle_img():
    f = ImageFont.truetype(BOLD, 38)
    b = f.getbbox(HANDLE)
    img = Image.new("RGBA", (b[2] - b[0] + 30, b[3] - b[1] + 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text((15 - b[0], 15 - b[1]), HANDLE, font=f, fill=(255, 255, 255, 225), stroke_width=3, stroke_fill=(0, 0, 0, 120))
    return img


def end_card_imgs():
    f1 = ImageFont.truetype(BLACK, 104)
    b = f1.getbbox(HANDLE)
    name = Image.new("RGBA", (b[2] - b[0] + 40, b[3] - b[1] + 40), (0, 0, 0, 0))
    ImageDraw.Draw(name).text((20 - b[0], 20 - b[1]), HANDLE, font=f1, fill=(255, 255, 255))
    f2 = ImageFont.truetype(BLACK, 58)
    txt = "ПОДПИШИСЬ — БУДЕТ ЕЩЁ"
    txt2 = "ИНТЕРЕСНЕЕ"
    b1, b2 = f2.getbbox(txt), f2.getbbox(txt2)
    tw = max(b1[2] - b1[0], b2[2] - b2[0])
    th = (b1[3] - b1[1]) + (b2[3] - b2[1]) + 18
    pill = Image.new("RGBA", (tw + 100, th + 70), (0, 0, 0, 0))
    d = ImageDraw.Draw(pill)
    d.rounded_rectangle((0, 0, pill.width - 1, pill.height - 1), 40, fill=ORANGE + (255,))
    y = 35
    for t, bb in ((txt, b1), (txt2, b2)):
        d.text(((pill.width - (bb[2] - bb[0])) / 2 - bb[0], y - bb[1]), t, font=f2, fill=(255, 255, 255))
        y += bb[3] - bb[1] + 18
    return name.rotate(-2, resample=Image.BICUBIC, expand=True), pill.rotate(-2, resample=Image.BICUBIC, expand=True)


STICKERS = [sticker(l) for _, _, l in HOOKS]
HANDLE_IMG = handle_img()
CARD_NAME, CARD_PILL = end_card_imgs()


def ease_back(x):
    x = min(1.0, max(0.0, x))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def paste_scaled(base, img, cx, cy, s, a=1.0):
    if s <= 0.01 or a <= 0:
        return
    w, h = max(1, int(img.width * s)), max(1, int(img.height * s))
    layer = img.resize((w, h), Image.BICUBIC)
    if a < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * a)))
    base.alpha_composite(layer, (int(cx - w / 2), int(cy - h / 2)))


def zoom_for(t):
    z = 1.0
    for c in CUTS:
        if c <= t < c + 0.3:
            k = 1 - (t - c) / 0.3
            z = max(z, 1 + 0.07 * k * k)
    return z


# ------------------------------------------------------------ video
frames = sorted(FR.glob("f_*.jpg"))
silent = WORK / "video.mp4"
enc = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-vf", "noise=alls=3:allf=t", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", str(silent)],
    stdin=subprocess.PIPE)
for i, fp in enumerate(frames):
    t = i / FPS
    img = Image.open(fp).convert("RGB")
    z = zoom_for(t)
    if z > 1.0:
        cw, ch = W / z, H / z
        img = img.transform((W, H), Image.EXTENT, ((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2), Image.BICUBIC)
    img = img.convert("RGBA")

    if t >= CARD:  # end card
        k = min(1.0, (t - CARD) / 0.4)
        dark = Image.new("RGBA", (W, H), (5, 10, 35, int(150 * k)))
        img.alpha_composite(dark)
        paste_scaled(img, CARD_NAME, W / 2, 820, ease_back((t - CARD - 0.1) / 0.35))
        paste_scaled(img, CARD_PILL, W / 2, 1010, ease_back((t - CARD - 0.35) / 0.35))
    else:
        for (st, en, _), stk in zip(HOOKS, STICKERS):
            if st <= t <= en:
                s = ease_back((t - st) / 0.28)
                a = 1.0
                if en - t < 0.18:
                    kk = (en - t) / 0.18
                    s *= 0.6 + 0.4 * kk
                    a = kk
                paste_scaled(img, stk, W / 2, 250 + stk.height / 2, s, a)
        for ws, we, w in WORDS:
            if ws <= t < we:
                s = 0.75 + 0.25 * ease_back((t - ws) / 0.12)
                cap = caption(w)
                sc = min(1.0, 980 / cap.width) * s
                paste_scaled(img, cap, W / 2, 1340, sc)
                break
        img.alpha_composite(HANDLE_IMG, ((W - HANDLE_IMG.width) // 2, 1500))
    enc.stdin.write(img.convert("RGB").tobytes())
enc.stdin.close()
enc.wait()
print("frames:", len(frames))

# ------------------------------------------------------------ audio
SR = 48000
N = int(END * SR) + SR
rng = np.random.default_rng(3)


def load_vo(fn):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(VO / fn), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


voice = np.zeros(N)
for fn, st, _ in LINES:
    v = load_vo(fn)
    s = int(st * SR)
    voice[s:s + len(v)] += v[:N - s]


def note_freq(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def marimba(f, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * 9)
    sig = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t * 30)
    att = np.minimum(1, t / 0.004)
    return sig * env * att


def bell(f, dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 3) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 6)
    return sig * np.exp(-t * 2.2) * np.minimum(1, t / 0.003)


def bass(f, dur=0.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 5) * np.minimum(1, t / 0.01)


def shaker(dur=0.06):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # crude high-pass
    return x * np.exp(-np.arange(n) / SR * 60)


music = np.zeros(N)


def put(buf, sig, at, gain=1.0):
    s = int(at * SR)
    if s < 0:
        sig, s = sig[-s:], 0
    e = min(len(buf), s + len(sig))
    if e > s:
        buf[s:e] += gain * sig[:e - s]


BPM = 116
beat = 60 / BPM
day = [(60, [60, 64, 67, 72]), (57, [57, 60, 64, 69]), (53, [53, 57, 60, 65]), (55, [55, 59, 62, 67])]
night = [(57, [69, 72, 76, 81]), (53, [65, 69, 72, 77]), (48, [64, 67, 72, 76]), (55, [67, 71, 74, 79])]
t = 0.0
bar = 0
while t < END - 0.2:
    is_night = t >= S5 - 0.05
    root, arp = (night if is_night else day)[bar % 4]
    for b8 in range(8):
        tt = t + b8 * beat / 2
        if tt >= END:
            break
        n = arp[[0, 1, 2, 3, 2, 1, 2, 3][b8]]
        if is_night:
            if b8 % 2 == 0:
                put(music, bell(note_freq(n + 12)), tt, 0.10)
        else:
            put(music, marimba(note_freq(n)), tt, 0.16)
            put(music, shaker(), tt + beat / 4, 0.05)
    for b4 in (0, 2):
        put(music, bass(note_freq(root - 12)), t + b4 * beat, 0.30 if not is_night else 0.18)
    t += 4 * beat
    bar += 1
fade = np.ones(N)
fs, fe = int((END - 1.2) * SR), int(END * SR)
fade[fs:fe] = np.linspace(1, 0, fe - fs)
fade[fe:] = 0
music *= fade

# duck music under the voice
env = np.abs(voice)
win = int(0.08 * SR)
env = np.convolve(env, np.ones(win) / win, mode="same")
duck = 1 - 0.55 * np.clip(env / (env.max() * 0.25 + 1e-9), 0, 1)
duck = np.convolve(duck, np.ones(win) / win, mode="same")
music *= duck

# sound effects
sfx = np.zeros(N)


def whoosh():
    n = int(0.4 * SR)
    x = rng.standard_normal(n)
    y = np.zeros(n)
    y1 = y2 = 0.0
    for k in range(n):
        f = 500 + 2800 * k / n
        r = 0.985
        th = 2 * math.pi * f / SR
        yk = (1 - r) * x[k] + 2 * r * math.cos(th) * y1 - r * r * y2
        y2, y1 = y1, yk
        y[k] = yk
    y /= np.abs(y).max() + 1e-9
    return y * np.sin(np.linspace(0, np.pi, n)) ** 2


def pop():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(900 * np.exp(-t * 18) + 380) / SR
    return np.sin(ph) * np.exp(-t * 38)


def sparkle():
    out = np.zeros(int(0.5 * SR))
    for j, f in enumerate([2093, 2637, 3136]):
        b = bell(f, 0.45)
        s = int(j * 0.05 * SR)
        out[s:s + len(b)] += b[:len(out) - s]
    return out / 3


def shimmer(dur=2.2):
    out = np.zeros(int(dur * SR))
    for j in range(16):
        f = note_freq(76 + [0, 3, 7, 12, 15, 19, 24, 27][j % 8])
        b = bell(f, 0.8)
        s = int(j * dur / 18 * SR)
        out[s:s + len(b)] += b[:len(out) - s] * (0.4 + 0.6 * j / 16)
    return out / 4


W_ = whoosh()
for c in CUTS:
    put(sfx, W_, c - 0.24, 0.22)
for st, _, _ in HOOKS:
    put(sfx, pop(), st, 0.30)
for at in (S2, S4, S4 + 0.12, S3):
    put(sfx, pop(), at + 0.02, 0.22)
for i in range(9):  # stars eaten (scene.js: t0 = S5 + 0.15 + i*0.22, 0.9 s flight)
    put(sfx, sparkle(), S5 + 0.15 + i * 0.22 + 0.8, 0.10)
put(sfx, shimmer(), S6 + 0.1, 0.35)
put(sfx, pop(), CARD + 0.1, 0.30)
put(sfx, pop(), CARD + 0.35, 0.25)


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((x * 32767).astype(np.int16).tobytes())


write_wav(WORK / "voice.wav", voice / (np.abs(voice).max() + 1e-9) * 0.9)
write_wav(WORK / "bed.wav", (music + sfx) * 0.8)

af = ("[0:a]highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2,"
      "acompressor=threshold=-18dB:ratio=3:attack=5:release=100:makeup=3[v];"
      "[1:a]volume=0.85[b];"
      "[v][b]amix=inputs=2:duration=longest:normalize=0,"
      f"atrim=0:{END},acompressor=threshold=-14dB:ratio=4:attack=3:release=80:makeup=4,"
      "alimiter=limit=0.6:attack=2:release=50,loudnorm=I=-14:TP=-1.5:LRA=7[a]")
subprocess.check_call([
    "ffmpeg", "-v", "error", "-y", "-i", str(WORK / "voice.wav"), "-i", str(WORK / "bed.wav"), "-i", str(silent),
    "-filter_complex", af, "-map", "2:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
    "-ar", "48000", "-shortest", "-movflags", "+faststart", OUT])
print("done:", OUT)
