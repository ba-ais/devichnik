#!/usr/bin/env python3
"""Сборка рилса «Сөйкө + фонарик» для MELEK TASH.

  python3 build.py preview  — аниматик: планы-заглушки + озвучка + субтитры (проверка таймингов и текста)
  python3 build.py final    — финал: clips/shot_XX.mp4 (сгенерированные видео) + оверлеи + озвучка + субтитры

Все тайминги берутся из edl.json (его делает tools/layout.py по script.json и shots.json).
"""
import json, os, subprocess, sys, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1080, 1920, 30
EDL = json.load(open(f"{HERE}/edl.json"))
VO_DIR = os.environ.get("VO_DIR", f"{HERE}/vo")
OUT = f"{HERE}/out"; TMP = f"{HERE}/out/tmp"
os.makedirs(TMP, exist_ok=True)

SUB_FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"   # близко к Verdana Bold референса
INTER = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
INTER_B = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
LORA = f"{HERE}/assets/fonts/Lora.ttf"; LORA_I = f"{HERE}/assets/fonts/Lora-Italic.ttf"
GREEN, GOLD, CREAM = (22, 33, 26), (201, 164, 92), (239, 233, 223)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr[-2000:])


# ---------- субтитры: как в референсе ----------
# белый жирный гротеск, тонкая тёмная обводка + мягкая тень, центр строки на 77.5% высоты, ширина «Turn on a flashlight» = 67.5% кадра
def render_sub(text, path, size=67):
    font = ImageFont.truetype(SUB_FONT, size)
    while font.getlength(text) > W * 0.9:
        size -= 2; font = ImageFont.truetype(SUB_FONT, size)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cx, cy = W // 2, int(H * 0.775)
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((cx + 3, cy + 4), text, font=font, anchor="mm", fill=(0, 0, 0, 170),
                            stroke_width=4, stroke_fill=(0, 0, 0, 170))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4)))
    ImageDraw.Draw(img).text((cx, cy), text, font=font, anchor="mm", fill=(255, 255, 255, 255),
                             stroke_width=3, stroke_fill=(20, 20, 22, 255))
    img.save(path)


# ---------- финальная карточка бренда ----------
def end_card(path, photo=None):
    img = Image.new("RGB", (W, H), GREEN)
    # мягкая виньетка/свет
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse((-200, 250, W + 200, 1350), fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    img = Image.composite(Image.new("RGB", (W, H), (44, 64, 50)), img, glow)
    d = ImageDraw.Draw(img)
    cx = W // 2
    if photo and os.path.exists(photo):
        p = Image.open(photo).convert("RGB")
        s = 640; p = p.resize((s, int(p.height * s / p.width)))
        p = p.crop((0, (p.height - s) // 2, s, (p.height - s) // 2 + s)) if p.height > s else p
        m = Image.new("L", p.size, 0); ImageDraw.Draw(m).ellipse((0, 0, *p.size), fill=255)
        img.paste(p, (cx - p.width // 2, 330), m)
        d.ellipse((cx - p.width // 2 - 6, 324, cx + p.width // 2 + 6, 336 + p.height), outline=GOLD, width=3)
    else:  # заглушка: нить из табигый таш-бусин (заменить на фото браслета)
        import math
        R, n = 250, 18
        cols = [(120, 88, 150), (196, 160, 110), (90, 120, 100), (160, 110, 80), (220, 205, 190), (70, 70, 80)]
        for i in range(n):
            a = 2 * math.pi * i / n; x = cx + R * math.cos(a); y = 640 + R * 0.92 * math.sin(a); r = 44
            c = cols[i % len(cols)]
            bead = Image.new("RGBA", (2 * r, 2 * r), (0, 0, 0, 0)); bd = ImageDraw.Draw(bead)
            for k in range(r, 0, -1):
                t = k / r; cc = tuple(int(v * (0.55 + 0.6 * (1 - t))) for v in c)
                bd.ellipse((r - k - (1 - t) * 10, r - k - (1 - t) * 10, r + k - (1 - t) * 10, r + k - (1 - t) * 10), fill=cc + (255,))
            img.paste(bead, (int(x - r), int(y - r)), bead)
    f_title = ImageFont.truetype(LORA, 118); f_title.set_variation_by_axes([600])
    title = "MELEK TASH"; sp = 14
    tw = sum(f_title.getlength(ch) for ch in title) + sp * (len(title) - 1); x = cx - tw / 2
    for ch in title:
        d.text((x, 1060), ch, font=f_title, fill=CREAM, anchor="ls"); x += f_title.getlength(ch) + sp
    f_it = ImageFont.truetype(LORA_I, 62)
    d.text((cx, 1150), "табигый таштар", font=f_it, fill=GOLD, anchor="ms")
    d.line((cx - 160, 1195, cx + 160, 1195), fill=GOLD, width=2)
    f_s = ImageFont.truetype(INTER, 40)
    d.text((cx, 1260), "Колго жасалган  ·  Табигый минералдар", font=f_s, fill=CREAM, anchor="ms")
    # CTA-пилюля над субтитрами
    f_c = ImageFont.truetype(INTER_B, 42); t = "Профиль  ·  Директ  →"
    tw = f_c.getlength(t); d.rounded_rectangle((cx - tw / 2 - 44, 1310, cx + tw / 2 + 44, 1394), 42, outline=GOLD, width=3)
    d.text((cx, 1366), t, font=f_c, fill=GOLD, anchor="ms")
    # знак в углу, как в фирменном стиле
    d.text((W - 60, 110), "MELEK TASH", font=ImageFont.truetype(INTER_B, 30), fill=GOLD, anchor="rs")
    img.save(path)


# ---------- дорожка озвучки ----------
def build_vo(path):
    ins, flt = [], []
    for i, v in enumerate(EDL["vo"]):
        ins += ["-i", f"{VO_DIR}/{v['id']}.mp3"]
        flt.append(f"[{i}:a]areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse,"
                   f"atempo={v['tempo']},adelay={int(v['start'] * 1000)}:all=1[a{i}]")
    n = len(EDL["vo"])
    flt.append("".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0,apad,atrim=0:{EDL['total']},"
               "loudnorm=I=-14:TP=-1.5:LRA=7[out]")
    run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(flt), "-map", "[out]", "-ar", "48000", path])


# ---------- оверлей субтитров поверх видео ----------
def burn_subs(video_in, audio_in, out):
    ins, chain, last = ["-i", video_in, "-i", audio_in], [], "0:v"
    for i, s in enumerate(EDL["subs"]):
        p = f"{TMP}/sub_{i:02d}.png"; render_sub(s["text"], p); ins += ["-i", p]
        chain.append(f"[{last}][{i + 2}:v]overlay=0:0:enable='between(t,{s['start']},{s['end'] - 0.001})'[v{i}]")
        last = f"v{i}"
    run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(chain), "-map", f"[{last}]", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS),
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", str(EDL["total"]), out])


def shot_card(s, path):
    night = s["n"] >= 16 and s["n"] <= 27
    img = Image.new("RGB", (W, H), (24, 32, 58) if night else (92, 112, 128))
    d = ImageDraw.Draw(img)
    d.text((60, 120), f"ПЛАН {s['n']:02d}", font=ImageFont.truetype(INTER_B, 64), fill=(255, 255, 255))
    d.text((60, 200), f"{s['start']:.2f}–{s['end']:.2f} c  ({s['end'] - s['start']:.2f} c)",
           font=ImageFont.truetype(INTER, 40), fill=(220, 225, 235))
    f = ImageFont.truetype(INTER, 40); y = 300; line = ""
    for w_ in s["shot"].split():
        if f.getlength(line + " " + w_) > W - 120:
            d.text((60, y), line, font=f, fill=(235, 238, 242)); y += 54; line = w_
        else:
            line = (line + " " + w_).strip()
    d.text((60, y), line, font=f, fill=(235, 238, 242))
    if s.get("fx"):
        d.text((60, y + 90), "FX: " + s["fx"], font=f, fill=(140, 255, 150))
    d.text((W // 2, H - 120), "АНИМАТИК — проверка таймингов", font=ImageFont.truetype(INTER, 34),
           fill=(200, 200, 200), anchor="ms")
    img.save(path)


def concat_segments(paths_durs, out):
    lst = f"{TMP}/concat.txt"
    with open(lst, "w") as fh:
        for p, _ in paths_durs:
            fh.write(f"file '{p}'\n")
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", out])


def seg_from_image(img, dur, out):
    run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", img, "-t", f"{dur:.3f}", "-r", str(FPS),
         "-vf", f"scale={W}:{H},format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", out])


def find_clip(n):
    """Клип для плана n: clips/shot_NN.mp4, иначе кусок общей генерации clips/gen_GG.mp4 (см. gen_scenes.json)."""
    own = f"{HERE}/clips/shot_{n:02d}.mp4"
    if os.path.exists(own):
        return own, 0.0
    for g in json.load(open(f"{HERE}/gen_scenes.json"))["scenes"]:
        if n in g["covers"]:
            k, m = g["covers"].index(n), len(g["covers"])
            return f"{HERE}/clips/gen_{g['g']:02d}.mp4", round(k * g["dur"] / m + 0.15 * (k > 0), 2)
    return None, 0.0


def seg_from_clip(clip, dur, out, ss=0.0):
    # клип подгоняем под длительность плана: обрезка (если длиннее) или замедление до 0.8x и стоп-кадр
    probe = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clip],
                                 capture_output=True, text=True).stdout)
    probe -= ss
    pts = "" if probe >= dur else f"setpts={max(dur / probe, 1.0):.4f}*PTS,"
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{ss:.3f}", "-i", clip, "-an", "-t", f"{dur:.3f}", "-r", str(FPS),
         "-vf", f"{pts}scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},tpad=stop_mode=clone:stop_duration=2,format=yuv420p",
         "-t", f"{dur:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "16", out])


def main(mode):
    vo = f"{TMP}/vo.wav"; build_vo(vo)
    end_card(f"{TMP}/endcard.png", photo=f"{HERE}/assets/bracelet.jpg")
    segs = []
    for s in EDL["shots"]:
        dur = s["end"] - s["start"]; seg = f"{TMP}/seg_{s['n']:02d}.mp4"
        clip, ss = find_clip(s["n"])
        if s["n"] == 28:
            seg_from_image(f"{TMP}/endcard.png", dur, seg)
        elif mode == "final" and clip and os.path.exists(clip):
            seg_from_clip(clip, dur, seg, ss)
        else:
            if mode == "final":
                print(f"нет клипа для плана {s['n']} — ставлю карточку-заглушку")
            p = f"{TMP}/card_{s['n']:02d}.png"; shot_card(s, p); seg_from_image(p, dur, seg)
        segs.append((seg, dur))
    concat_segments(segs, f"{TMP}/video.mp4")
    out = f"{OUT}/melek_soyko_{mode}.mp4"; burn_subs(f"{TMP}/video.mp4", vo, out)
    print(out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "preview")
