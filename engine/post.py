"""House-style edit of a reel (@itaalaybekov): hook stickers, one-word captions, handle,
end card, punch-in zooms on cuts, voice-over, synthesized music + sound effects, -14 LUFS.

Usage: python3 engine/post.py reels/<slug>
Reads <reel>/reel.json, <reel>/timeline.json, <reel>/frames/f_*.jpg, <reel>/vo/t*.wav
Writes <reel>/<reel.json "out">
"""
import json
import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REEL = Path(sys.argv[1])
CFG = json.loads((REEL / "reel.json").read_text())
TL = json.loads((REEL / "timeline.json").read_text())
TL.setdefault("s1", 0.0)
FR, VO, OUT, WORK = REEL / "frames", REEL / "vo", str(REEL / CFG["out"]), REEL / "work"
WORK.mkdir(parents=True, exist_ok=True)
W, H, FPS = 1080, 1920, 30
BLACK = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
LORA = str(Path(__file__).parent / "fonts" / "Lora-Bold.ttf")
COLORS = {"ink": (18, 18, 18), "orange": (255, 122, 0), "blue": (46, 107, 255),
          "red": (229, 38, 43), "green": (22, 163, 74), "purple": (124, 58, 237),
          # Melek Tash brand
          "cream": (239, 233, 223), "gold": (201, 164, 92), "forest": (22, 33, 26)}
THEME = CFG.get("theme", "itaalaybekov")  # "itaalaybekov" (house) or "melek" (Melek Tash brand)
ORANGE = COLORS["orange"]
HANDLE = CFG.get("handle", "@itaalaybekov")
END, CARD = TL["end"], TL["card"]
SCENES = sorted((k for k in TL if k[0] == "s" and k[1:].isdigit()), key=lambda k: int(k[1:]))
CUTS = [TL[k] for k in SCENES if TL[k] > 0]


def at(expr):
    """'s5', 's5+0.95', 'card', 1.25, 'snap' (a mark from reel.json "marks")  ->  seconds"""
    if isinstance(expr, (int, float)):
        return float(expr)
    for op in ("+", "-"):
        if op in expr[1:]:
            a, b = expr.split(op, 1)
            return at(a) + (float(b) if op == "+" else -float(b))
    return TL[expr] if expr in TL else TL["marks"][expr]


LINES = [(f"t{i + 1}.wav", TL["lines"][i], l["text"]) for i, l in enumerate(CFG["lines"])]
HOOKS = []
for h in CFG.get("hooks", []):
    st = at(h["from"]) + 0.08
    en = at(h["to"]) - 0.1 if h.get("to") else st + 3.0
    HOOKS.append((max(0.1, st), en, [(t, COLORS[c]) for t, c in h["lines"]]))


def wav_dur(p):
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


# ------------------------------------------------------------ word timings
WORDS = []  # (start, end, word)
CAPS = CFG.get("captions", {})
EXPLAINER = CAPS.get("style") == "explainer"
for fn, st, text in LINES:
    meta = VO / fn.replace(".wav", ".json")
    if meta.exists():
        m = json.loads(meta.read_text())
        if m.get("text") == text:
            for w, a, b in m["words"]:
                w = w.strip("«»\"()—–-")
                if not w:
                    continue
                w = w.rstrip(",.;:") if EXPLAINER else w.strip(",.").upper()
                WORDS.append((st + a, st + b, w))
            continue
    d = wav_dur(VO / fn)
    words = [w for w in text.replace("—", " ").split() if w.strip()]
    weights = [len(w.strip(",.?!")) + 2 for w in words]
    tot = sum(weights)
    t = st
    for w, k in zip(words, weights):
        dt = d * k / tot
        WORDS.append((t, t + dt, w.strip(",.").upper()))
        t += dt
if EXPLAINER:  # 1-2 words per caption, like the reference explainers
    grp, i = [], 0
    while i < len(WORDS):
        a = WORDS[i]
        if (i + 1 < len(WORDS) and len(a[2]) + len(WORDS[i + 1][2]) <= CAPS.get("pair_chars", 13)
                and a[2][-1] not in "?!" and WORDS[i + 1][0] - a[1] < 0.25 and len(a[2]) <= 9):
            b = WORDS[i + 1]
            grp.append((a[0], b[1], a[2] + " " + b[2])); i += 2
        else:
            grp.append(a); i += 1
    WORDS = grp
# keep each word on screen until the next one starts (unless a long gap)
for i in range(len(WORDS) - 1):
    s, e, w = WORDS[i]
    ns = WORDS[i + 1][0]
    if ns - e < 0.45:
        WORDS[i] = (s, ns, w)


# ------------------------------------------------------------ graphics
def sticker(lines):
    if THEME == "melek":
        return sticker_melek(lines)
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


def sticker_melek(lines):
    """Melek Tash: deep-green card, thin gold frame, Lora caps in cream + gold, no tilt."""
    sizes = [70] + [92] * (len(lines) - 1)   # first line small, the rest big; any number of lines
    pad_x, pad_y, gap = 60, 38, 10
    while True:   # shrink until the card fits the frame width
        fonts = [ImageFont.truetype(LORA, z) for z in sizes]
        boxes = [f.getbbox(t) for (t, _), f in zip(lines, fonts)]
        tw = max(b[2] - b[0] for b in boxes)
        if tw <= 860 or sizes[-1] < 40:
            break
        sizes = [int(z * 0.93) for z in sizes]
    th = sum(b[3] - b[1] for b in boxes) + gap * (len(lines) - 1)
    bw, bh = tw + 2 * pad_x, th + 2 * pad_y
    m = 40
    img = Image.new("RGBA", (bw + 2 * m, bh + 2 * m), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((m + 4, m + 12, m + bw + 4, m + bh + 12), 26, fill=(0, 0, 0, 120))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((m, m, m + bw, m + bh), 26, fill=COLORS["forest"] + (245,))
    d.rounded_rectangle((m + 10, m + 10, m + bw - 10, m + bh - 10), 20, outline=COLORS["gold"] + (255,), width=3)
    y = m + pad_y
    for (t, col), f, b in zip(lines, fonts, boxes):
        d.text((m + (bw - (b[2] - b[0])) / 2 - b[0], y - b[1]), t, font=f, fill=col)
        y += b[3] - b[1] + gap
    return img


def corner_logo():
    f = ImageFont.truetype(LORA, 40)
    text = "M E L E K   T A S H"
    b = f.getbbox(text)
    img = Image.new("RGBA", (b[2] - b[0] + 30, b[3] - b[1] + 30), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((15 - b[0], 15 - b[1]), text, font=f, fill=COLORS["cream"] + (235,),
                             stroke_width=2, stroke_fill=(0, 0, 0, 90))
    return img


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


HL = [h.lower() for h in CAPS.get("highlight", [])]
HL_COLOR = tuple(CAPS.get("hl_color", [242, 193, 78]))
EX_FONT = ImageFont.truetype(CAPS.get("font", str(Path(__file__).parent / "fonts" / "Montserrat-ExtraBold.ttf")), CAPS.get("size", 76))


def caption_ex(text):
    """White words with a black outline; words starting with a highlight stem are gold."""
    if text in _cap_cache:
        return _cap_cache[text]
    sw = CAPS.get("stroke", 8)
    words = text.split(" ")
    space = EX_FONT.getlength(" ")
    widths = [EX_FONT.getlength(w) for w in words]
    asc, desc = EX_FONT.getmetrics()
    tw = int(sum(widths) + space * (len(words) - 1)) + 2 * sw + 40
    th = asc + desc + 2 * sw + 40
    img = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x = 20 + sw
    for w, wd in zip(words, widths):
        lw = w.lower()
        col = HL_COLOR if any(lw.startswith(h) for h in HL) else (255, 255, 255)
        d.text((x, 20 + sw), w, font=EX_FONT, fill=col, stroke_width=sw, stroke_fill=(0, 0, 0))
        x += wd + space
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sh.putalpha(img.getchannel("A").filter(ImageFilter.GaussianBlur(7)).point(lambda v: v // 2))
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (0, 5))
    out.alpha_composite(img)
    _cap_cache[text] = out
    return out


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
    txt, txt2 = CFG.get("end_card", ["ПОДПИШИСЬ — БУДЕТ ЕЩЁ", "ИНТЕРЕСНЕЕ"])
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


def end_card_melek():
    """Full-screen deep-green card: MELEK TASH in gold Lora, gold rule, tagline + handle in cream."""
    card = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    f1, f2, f3 = ImageFont.truetype(LORA, 128), ImageFont.truetype(BOLD, 44), ImageFont.truetype(BOLD, 46)
    tag, handle = CFG.get("end_card", ["НАТУРАЛЬНЫЕ КАМНИ", HANDLE])
    tag = " ".join(tag)  # letter-spaced
    for text, f, y, col in (("MELEK TASH", f1, 800, COLORS["gold"]), (tag, f2, 975, COLORS["cream"]), (handle, f3, 1060, COLORS["cream"])):
        b = f.getbbox(text)
        d.text(((W - (b[2] - b[0])) / 2 - b[0], y - b[1]), text, font=f, fill=col + (255,))
    d.line((W / 2 - 160, 935, W / 2 + 160, 935), fill=COLORS["gold"] + (255,), width=3)
    return card


STICKERS = [sticker(l) for _, _, l in HOOKS]
CORNER = corner_logo() if THEME == "melek" else None
MELEK_CARD = end_card_melek() if THEME == "melek" else None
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
NFR = int(round(END * FPS))
F0, FOOT = 1e9, []
if CFG.get("footage"):  # real product footage after a cut (e.g. the brand's own video)
    F0 = at(CFG["footage"]["from"])
    fdir = WORK / "footage"
    if fdir.exists():
        for old in fdir.glob("*.jpg"):
            old.unlink()
    fdir.mkdir(exist_ok=True)
    for ci, c in enumerate(CFG["footage"]["clips"]):
        subprocess.check_call([
            "ffmpeg", "-v", "error", "-y", "-ss", str(c["ss"]), "-t", str(c["dur"]), "-i", str(REEL / c["src"]),
            "-vf", (f"crop={c['crop']}," if c.get("crop") else "") + f"fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},"
                   "eq=contrast=1.04:saturation=1.08,unsharp=5:5:0.6",
            "-q:v", "2", str(fdir / f"c{ci:02d}_%05d.jpg")])
    FOOT = sorted(fdir.glob("c*_*.jpg"))
silent = WORK / "video.mp4"
enc = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-vf", "noise=alls=3:allf=t", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", str(silent)],
    stdin=subprocess.PIPE)
for i in range(NFR):
    t = i / FPS
    if t >= F0 and FOOT:
        fp = FOOT[min(len(FOOT) - 1, int((t - F0) * FPS))]
    else:
        fp = frames[min(len(frames) - 1, i)]
    img = Image.open(fp).convert("RGB")
    if img.size != (W, H):
        img = img.resize((W, H), Image.LANCZOS)
    z = zoom_for(t)
    if z > 1.0:
        cw, ch = W / z, H / z
        img = img.transform((W, H), Image.EXTENT, ((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2), Image.BICUBIC)
    img = img.convert("RGBA")

    if CORNER is not None and t < CARD:
        img.alpha_composite(CORNER, (40, 190))
    if t >= CARD and MELEK_CARD is not None:
        k = min(1.0, (t - CARD) / 0.45)
        img.alpha_composite(Image.new("RGBA", (W, H), COLORS["forest"] + (int(225 * k),)))
        kk = easeo = min(1.0, max(0.0, (t - CARD - 0.15) / 0.5))
        card = MELEK_CARD.copy()
        card.putalpha(card.getchannel("A").point(lambda v: int(v * kk)))
        img.alpha_composite(card, (0, int(30 * (1 - kk))))
    elif t >= CARD:  # end card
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
                cap = caption_ex(w) if EXPLAINER else caption(w)
                sc = min(1.0, 980 / cap.width) * s
                paste_scaled(img, cap, W / 2, CAPS.get("y", 1340), sc)
                break
        img.alpha_composite(HANDLE_IMG, ((W - HANDLE_IMG.width) // 2, 1500))
    enc.stdin.write(img.convert("RGB").tobytes())
enc.stdin.close()
enc.wait()
print("frames:", NFR, "(3D:", len(frames), "footage:", len(FOOT), ")")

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


MUS = CFG.get("music", {})
BPM = MUS.get("bpm", 116)
NIGHT = at(MUS["night_from"]) if MUS.get("night_from") else 1e9
beat = 60 / BPM
day = [(60, [60, 64, 67, 72]), (57, [57, 60, 64, 69]), (53, [53, 57, 60, 65]), (55, [55, 59, 62, 67])]
night = [(57, [69, 72, 76, 81]), (53, [65, 69, 72, 77]), (48, [64, 67, 72, 76]), (55, [67, 71, 74, 79])]
t = 0.0
bar = 0
while t < END - 0.2:
    is_night = t >= NIGHT - 0.05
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
SFX = CFG.get("sfx", {})
for p_ in SFX.get("pops", []):  # objects popping in
    put(sfx, pop(), at(p_) + 0.02, 0.22)
if "sparkles" in SFX:  # e.g. stars eaten one by one
    sp = SFX["sparkles"]
    for i in range(sp["count"]):
        put(sfx, sparkle(), at(sp["from"]) + i * sp["step"], 0.10)
def tick(f=2600):
    """hard little click: a stone bead hitting tile"""
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) * 0.6 + rng.standard_normal(n) * 0.4) * np.exp(-t * 90)


def snap():
    """elastic cord snapping: noise crack + falling twang"""
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    crack = rng.standard_normal(n) * np.exp(-t * 60)
    tw = np.sin(2 * np.pi * np.cumsum(220 * np.exp(-t * 6) + 90) / SR) * np.exp(-t * 9)
    return crack * 0.7 + tw * 0.6


def drip():
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(700 + 1400 * t / 0.18) / SR) * np.exp(-t * 30)


def water(dur):
    """shower hiss"""
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(6) / 6, mode="same")
    e = np.ones(n)
    k = int(0.3 * SR)
    e[:k] = np.linspace(0, 1, k)
    e[-k:] = np.linspace(1, 0, k)
    return x * e


for t_ in SFX.get("ticks", []):  # beads bouncing: {"from": expr, "count": n, "step": s}
    R_ = np.random.default_rng(7)
    for i in range(t_["count"]):
        put(sfx, tick(2000 + R_.random() * 1800), at(t_["from"]) + i * t_["step"] * (0.6 + 0.8 * R_.random()), 0.16 * (1 - 0.5 * i / t_["count"]))
for e_ in SFX.get("events", []):  # [kind, expr, volume]
    kind, ex, vol = e_
    put(sfx, {"pop": pop, "snap": snap, "drip": drip, "sparkle": sparkle, "whoosh": whoosh, "tick": tick}[kind](), at(ex), vol)
if "water" in SFX:  # [from, to, volume]
    a_, b_, v_ = SFX["water"]
    put(sfx, water(at(b_) - at(a_)), at(a_), v_)
if "shimmer" in SFX:  # magical reveal
    put(sfx, shimmer(), at(SFX["shimmer"]), 0.35)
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
