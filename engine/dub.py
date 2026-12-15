"""Dub a finished vertical video into another language (e.g. Kyrgyz).

    python3 engine/dub.py reels/<slug> [tts|video|all]

Input: <reel>/dub.json (source video, voice, sentences with original start time `t` and new text `ky`),
       <reel>/source/instrumental.flac (music + effects without the old voice, made with audio-separator).
Steps:
  tts   — one ElevenLabs request per sentence (/with-timestamps, so we know when every word is said);
          a sentence longer than its slot is sped up (atempo) to fit before the next one.
  video — old burned-in captions are found by their dark outline and inpainted (OpenCV),
          the frame is upscaled to 1080x1920 and new one/two-word captions are drawn in the same place;
          audio = instrumental + new voice, loudness -14 LUFS.
"""
import base64
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

REEL = Path(sys.argv[1])
STEP = sys.argv[2] if len(sys.argv) > 2 else "all"
CFG = json.loads((REEL / "dub.json").read_text())
WORK = REEL / "work"
VO = REEL / "vo"
WORK.mkdir(exist_ok=True)
VO.mkdir(exist_ok=True)
SRC = REEL / CFG["src"]
W, H, FPS = 1080, 1920, 30
SENT = CFG["sentences"]
DUR = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(SRC)]))


def sh(*a):
    subprocess.check_call(list(a))


# ------------------------------------------------------------------ TTS
def tts():
    v = CFG["voice"]
    texts = [s["ky"] for s in SENT]
    for i, s in enumerate(SENT, 1):
        meta = VO / f"s{i:02d}.json"
        if meta.exists() and json.loads(meta.read_text()).get("text") == s["ky"]:
            continue
        body = {"text": s["ky"], "model_id": v["model_id"], "language_code": v["language_code"],
                "voice_settings": {"stability": v["stability"], "similarity_boost": v["similarity_boost"],
                                   "style": v.get("style", 0), "use_speaker_boost": True, "speed": v.get("speed", 1.0)}}
        if i > 1:
            body["previous_text"] = " ".join(texts[:i - 1])[-300:]
        if i < len(texts):
            body["next_text"] = " ".join(texts[i:])[:300]
        cmd = ["curl", "-s", "-X", "POST",
               f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}/with-timestamps?output_format=mp3_44100_128",
               "-H", "Content-Type: application/json", "-d", json.dumps(body, ensure_ascii=False)]
        if os.environ.get("ELEVENLABS_API_KEY"):
            cmd[1:1] = ["-H", f"xi-api-key: {os.environ['ELEVENLABS_API_KEY']}"]
        r = json.loads(subprocess.check_output(cmd))
        if "audio_base64" not in r:
            sys.exit(f"sentence {i}: {str(r)[:300]}")
        (VO / f"s{i:02d}.mp3").write_bytes(base64.b64decode(r["audio_base64"]))
        al = r.get("normalized_alignment") or r["alignment"]
        meta.write_text(json.dumps({"text": s["ky"], "chars": al["characters"],
                                    "start": al["character_start_times_seconds"],
                                    "end": al["character_end_times_seconds"]}, ensure_ascii=False))
        print(f"tts {i}: {s['ky']}")
    fit()


def words_of(meta):
    """[(word, start, end)] from character alignment."""
    out, cur, ws, we = [], "", None, None
    for c, a, b in zip(meta["chars"], meta["start"], meta["end"]):
        if c.isspace():
            if cur:
                out.append((cur, ws, we))
            cur, ws = "", None
            continue
        if ws is None:
            ws = a
        cur += c
        we = b
    if cur:
        out.append((cur, ws, we))
    return [(w, a, b) for w, a, b in out if re.search(r"\w", w)]


EARLY, SPILL, GAP, MAX_TEMPO = 0.25, 0.45, 0.12, 1.22


def fit():
    """Place every sentence at its original time; speed up the ones that do not fit their slot."""
    plan, prev_end = [], -1.0
    for i, s in enumerate(SENT, 1):
        meta = json.loads((VO / f"s{i:02d}.json").read_text())
        ws = words_of(meta)
        sp0, sp1 = ws[0][1], ws[-1][2]
        # may start up to EARLY s before the original line and run up to SPILL s into the next one
        start = max(s["t"] - EARLY, prev_end + GAP, 0.0)
        nxt = SENT[i]["t"] + SPILL if i < len(SENT) else DUR - 0.25
        slot = nxt - start
        tempo = max(1.0, (sp1 - sp0) / slot)
        if tempo > MAX_TEMPO:
            print(f"!! sentence {i} needs x{tempo:.2f}: shorten the text")
        tempo = min(tempo, MAX_TEMPO)
        prev_end = start + (sp1 - sp0) / tempo
        wav = VO / f"s{i:02d}.wav"
        sh("ffmpeg", "-v", "error", "-y", "-ss", f"{sp0:.3f}", "-to", f"{sp1 + 0.05:.3f}", "-i", str(VO / f"s{i:02d}.mp3"),
           "-af", f"atempo={tempo:.4f},afade=t=out:st={max(0, (sp1 - sp0) / tempo - 0.03):.3f}:d=0.05",
           "-ar", "48000", "-ac", "1", str(wav))
        plan.append({"t": start, "wav": wav.name, "tempo": tempo,
                     "words": [(w, start + (a - sp0) / tempo, start + (b - sp0) / tempo) for w, a, b in ws]})
        print(f"s{i:02d} orig={s['t']:.2f} start={start:.2f} speech={(sp1 - sp0):.2f}s slot={slot:.2f}s tempo={tempo:.2f}")
    (WORK / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1))


# ------------------------------------------------------------------ captions
def chunks(plan):
    """One or two words per caption, like the original."""
    out = []
    for p in plan:
        ws = p["words"]
        i = 0
        while i < len(ws):
            take = 2 if i + 1 < len(ws) and len(ws[i][0]) + len(ws[i + 1][0]) <= 15 and not ws[i][0][-1] in ",.!?—:" else 1
            grp = ws[i:i + take]
            out.append({"words": [g[0] for g in grp], "t0": grp[0][1], "t1": grp[-1][2]})
            i += take
    for a, b in zip(out, out[1:]):  # hold each caption until the next one (short gaps only)
        if b["t0"] - a["t1"] < 0.6:
            a["t1"] = b["t0"]
        else:
            a["t1"] += 0.25
    out[-1]["t1"] += 0.6
    return out


def video():
    import cv2
    from PIL import Image, ImageDraw, ImageFont

    plan = json.loads((WORK / "plan.json").read_text())
    caps = chunks(plan)
    font = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf", 70)
    COL = {"red": (238, 66, 66), "yellow": (255, 196, 40), "green": (64, 205, 110), "white": (255, 255, 255)}
    HL = CFG.get("highlight", {})

    def color_of(w):
        lw = w.lower()
        for k, c in HL.items():
            if lw.startswith(k):
                return COL[c]
        return COL["white"]

    def cap_img(words):
        f = font
        sp = f.getlength(" ")
        widths = [f.getlength(w) for w in words]
        tw = sum(widths) + sp * (len(words) - 1)
        img = Image.new("RGBA", (int(tw) + 40, 110), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        x = 20
        for w, ww in zip(words, widths):
            d.text((x, 18), w, font=f, fill=color_of(w), stroke_width=4, stroke_fill=(12, 12, 12))
            x += ww + sp
        return img

    probe = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(SRC)]).decode().strip().split(",")
    sw, shh = int(probe[0]), int(probe[1])
    b0, b1 = CFG["caption"]["band"]
    capy = int(CFG["caption"]["y"] * H / shh)
    sc = W / sw
    k3 = np.ones((3, 3), np.uint8)
    from PIL import ImageFilter
    state = {"plate": 0.0, "pw": 0.0}

    # old caption width limit from the original words (captions show 1-2 words, ~CH px per letter)
    ru = [w for seg in json.loads((REEL / "source" / "transcript_ru.json").read_text()) for w in seg["words"]]
    CH = CFG["caption"].get("char_px", 23)

    def old_limit(t):
        i = max([k for k, w in enumerate(ru) if w[0] - 0.15 <= t] or [0])
        if t > ru[i][1] + 1.0:
            return 0
        wd = lambda k: len(ru[k][2].strip()) if 0 <= k < len(ru) else 0
        chars = max(wd(i) + 1 + wd(i + 1), wd(i - 1) + 1 + wd(i))
        return CH * chars + 24

    def remove_old(fr, t):
        """Inpaint the old caption; returns its width in source pixels (0 if none)."""
        lim = old_limit(t)
        if lim == 0:
            return 0
        band = fr[b0:b1].astype(np.int16)
        mx, mn = band.max(2), band.min(2)
        white = mn > 200
        vivid = (mx - mn > 110) & (mx > 190)
        near_dark = cv2.dilate((mx < 70).astype(np.uint8), k3, iterations=3) > 0
        text = (white | vivid) & near_dark
        rows = text.sum(1) > 6
        if not rows.any():
            return 0
        text &= rows[:, None]
        cols = np.where(text.any(0))[0]
        # the caption is centred: keep the run of text columns around the centre (gaps < 40 px)
        c = cols[np.argmin(np.abs(cols - sw // 2))]
        runs = np.split(cols, np.where(np.diff(cols) > 40)[0] + 1)
        run = next(r for r in runs if r[0] <= c <= r[-1])
        x0, x1 = max(sw // 2 - lim // 2, run[0] - 6), min(sw // 2 + lim // 2, run[-1] + 7)
        ys = np.where(text[:, run[0]:run[-1] + 1].any(1))[0]
        y0, y1 = max(0, ys.min() - 5), min(b1 - b0, ys.max() + 6)
        cand = (white | vivid | (mx < 90)).astype(np.uint8)
        cand[:y0] = 0; cand[y1:] = 0; cand[:, :x0] = 0; cand[:, x1:] = 0
        fr[b0:b1] = cv2.inpaint(fr[b0:b1], cv2.dilate(cand, k3, iterations=2), 6, cv2.INPAINT_TELEA)
        return x1 - x0

    def frame_out(fr, t, ci_list):
        oldw = remove_old(fr, t)
        img = Image.fromarray(cv2.resize(fr, (W, H), interpolation=cv2.INTER_LANCZOS4)).convert("RGBA")
        cap = next((c for c in ci_list if c["t0"] <= t < c["t1"]), None)
        if cap is not None and "img" not in cap:
            cap["img"] = cap_img(cap["words"])
        neww = cap["img"].width if cap is not None else 0
        want = 1.0 if (cap is not None or oldw > 0) else 0.0
        state["plate"] += (want - state["plate"]) * (0.6 if want > state["plate"] else 0.25)
        target_w = min(W - 40, max(neww + 70, oldw * sc + 60))
        state["pw"] = target_w if state["pw"] == 0 else state["pw"] + (target_w - state["pw"]) * 0.35
        if state["plate"] > 0.02:
            # frosted plate: blurred background + soft dark tint, feathered rounded edges
            pw, ph = int(state["pw"]), 118
            x0, y0 = (W - pw) // 2, capy - ph // 2
            region = img.crop((x0, y0, x0 + pw, y0 + ph)).filter(ImageFilter.GaussianBlur(16))
            tint = Image.new("RGBA", region.size, (10, 14, 12, 95))
            region = Image.alpha_composite(region, tint)
            m = Image.new("L", (pw, ph), 0)
            ImageDraw.Draw(m).rounded_rectangle((6, 6, pw - 6, ph - 6), 36, fill=int(255 * min(1, state["plate"])))
            m = m.filter(ImageFilter.GaussianBlur(5))
            region.putalpha(m)
            img.alpha_composite(region, (x0, y0))
        if cap is not None:
            k = min(1.0, (t - cap["t0"]) / 0.08)
            s = 0.88 + 0.12 * k
            ci_img = cap["img"]
            im = ci_img.resize((max(1, int(ci_img.width * s)), max(1, int(ci_img.height * s))), Image.LANCZOS)
            img.alpha_composite(im, ((W - im.width) // 2, capy - im.height // 2 + 2))
        return img.convert("RGB")

    if STEP == "test":
        for t in [float(x) for x in sys.argv[3].split(",")]:
            raw = subprocess.check_output(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(SRC), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
            fr = np.frombuffer(raw, np.uint8).reshape(shh, sw, 3).copy()
            state["plate"], state["pw"] = 1.0, 0.0
            frame_out(fr, t, caps).save(WORK / f"test_{t:.2f}.jpg", quality=90)
        return

    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(SRC), "-vf", f"fps={FPS}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    silent = WORK / "video_silent.mp4"
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", str(silent)], stdin=subprocess.PIPE)
    n = 0
    while True:
        raw = dec.stdout.read(sw * shh * 3)
        if len(raw) < sw * shh * 3:
            break
        fr = np.frombuffer(raw, np.uint8).reshape(shh, sw, 3).copy()
        t = n / FPS
        near = [c for c in caps if c["t0"] - 1 <= t <= c["t1"] + 1]
        enc.stdin.write(np.asarray(frame_out(fr, t, near)).tobytes())
        n += 1
        if n % 150 == 0:
            print(f"frame {n}")
    enc.stdin.close(); enc.wait(); dec.wait()

    mux()


def mux():
    """Audio: instrumental + new voice, then mux with the silent video."""
    plan = json.loads((WORK / "plan.json").read_text())
    silent = WORK / "video_silent.mp4"
    if not (REEL / "source" / "instrumental.flac").exists():
        print("no source/instrumental.flac yet: run `dub.py <reel> mux` once it is made")
        return
    inputs, filt = ["-i", str(REEL / "source" / "instrumental.flac")], []
    for j, p in enumerate(plan, 1):
        inputs += ["-i", str(VO / p["wav"])]
        filt.append(f"[{j + 1}:a]adelay={int(p['t'] * 1000)}:all=1,volume=1.0[v{j}]")
    vs = "".join(f"[v{j}]" for j in range(1, len(plan) + 1))
    filt.append(f"{vs}amix=inputs={len(plan)}:normalize=0,acompressor=threshold=-18dB:ratio=3:attack=5:release=120:makeup=2,apad,atrim=0:{DUR},loudnorm=I=-15:TP=-2:LRA=7[voice]")
    filt.append("[1:a]volume=1.0[bed]")  # the bed keeps its original level relative to the voice
    filt.append(f"[bed][voice]amix=inputs=2:normalize=0,atrim=0:{DUR},alimiter=limit=0.7:attack=2:release=50,loudnorm=I=-14:TP=-1.5:LRA=8[a]")
    out = REEL / CFG["out"]
    sh("ffmpeg", "-v", "error", "-y", "-i", str(silent), *inputs, "-filter_complex", ";".join(filt),
       "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest",
       "-movflags", "+faststart", str(out))
    print("done:", out)


if STEP in ("tts", "all"):
    tts()
if STEP in ("video", "all", "test"):
    video()
if STEP == "mux":
    mux()
