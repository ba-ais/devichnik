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


EARLY, SPILL, GAP = 0.25, 0.45, 0.12
MAX_TEMPO = CFG.get("max_tempo", 1.22)


def tighten(mp3, max_pause=0.13, keep=0.08, thr_db=-38):
    """Decode a line, drop leading/trailing silence and shorten long inner pauses.
    Returns (samples at 48 kHz, map old_time -> new_time)."""
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(mp3), "-ac", "1", "-ar", "48000", "-f", "f32le", "-"])
    a = np.frombuffer(raw, np.float32)
    hop = 480  # 10 ms
    n = len(a) // hop
    rms = np.sqrt((a[:n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    loud = 20 * np.log10(rms) > thr_db
    idx = np.where(loud)[0]
    if not len(idx):
        return a, lambda t: t
    first, last = max(0, idx[0] - 2), min(n, idx[-1] + 4)
    keep_fr = int(keep * 100)
    segs, i = [], first  # (old_start_frame, old_end_frame) pieces that are kept
    cur = first
    while i < last:
        if not loud[i]:
            j = i
            while j < last and not loud[j]:
                j += 1
            if (j - i) / 100 > max_pause:
                segs.append((cur, i + keep_fr // 2))
                cur = j - keep_fr // 2
            i = j
        else:
            i += 1
    segs.append((cur, last))
    out = np.concatenate([a[s0 * hop:s1 * hop] for s0, s1 in segs])
    olds = np.array([s0 for s0, _ in segs] + [segs[-1][1]], float) / 100
    news = np.concatenate([[0], np.cumsum([(s1 - s0) / 100 for s0, s1 in segs])])

    def mp(t):
        k = np.clip(np.searchsorted(olds, t, side="right") - 1, 0, len(segs) - 1)
        return float(news[k] + np.clip(t - olds[k], 0, segs[k][1] / 100 - olds[k]))
    return out, mp


def fit():
    """Place every sentence at its original time; speed up the ones that do not fit their slot."""
    plan, prev_end = [], -1.0
    for i, s in enumerate(SENT, 1):
        meta = json.loads((VO / f"s{i:02d}.json").read_text())
        ws = words_of(meta)
        audio, mp = tighten(VO / f"s{i:02d}.mp3")
        ws = [(w, mp(a), mp(b)) for w, a, b in ws]
        speech = len(audio) / 48000
        # may start up to EARLY s before the original line and run up to SPILL s into the next one
        start = max(s["t"] - EARLY, prev_end + GAP, 0.0)
        if s.get("tail"):
            start = max(s["t"], prev_end + GAP)
            nxt = start + speech  # the added ending is not squeezed
        elif i < len(SENT) and SENT[i].get("tail"):
            nxt = DUR - 0.2  # the last original line must end inside the original video
        else:
            nxt = SENT[i]["t"] + SPILL if i < len(SENT) else DUR - 0.25
        slot = nxt - start
        tempo = max(1.0, speech / slot)
        if tempo > MAX_TEMPO:
            print(f"!! sentence {i} needs x{tempo:.2f}: shorten the text")
        tempo = min(tempo, MAX_TEMPO)
        prev_end = start + speech / tempo
        wav = VO / f"s{i:02d}.wav"
        p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", "1", "-i", "-",
                              "-af", f"atempo={tempo:.4f},afade=t=out:st={max(0, speech / tempo - 0.03):.3f}:d=0.05",
                              "-ar", "48000", "-ac", "1", str(wav)], stdin=subprocess.PIPE)
        p.communicate(audio.astype(np.float32).tobytes())
        plan.append({"t": start, "wav": wav.name, "tempo": tempo,
                     "words": [(w, start + a / tempo, start + b / tempo) for w, a, b in ws]})
        print(f"s{i:02d} orig={s['t']:.2f} start={start:.2f} speech={speech:.2f}s slot={slot:.2f}s tempo={tempo:.2f}")
    (WORK / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1))
    total = DUR
    if CFG.get("tail"):
        total = max(DUR + 1.0, prev_end + 0.35 + CFG["tail"].get("card", 2.0))
    (WORK / "timing.json").write_text(json.dumps({"src": DUR, "total": round(total, 3)}))
    print(f"total length {total:.2f}s")


# ------------------------------------------------------------------ captions
def chunks(plan):
    """One or two words per caption, like the original."""
    out = []
    CC = CFG.get("caption", {})
    maxw = CC.get("max_words", 2)
    for p in plan:
        ws = p["words"]
        i = 0
        while i < len(ws):
            take = 2 if maxw > 1 and i + 1 < len(ws) and len(ws[i][0]) + len(ws[i + 1][0]) <= 15 and not ws[i][0][-1] in ",.!?—:" else 1
            grp = ws[i:i + take]
            words = [g[0] for g in grp]
            if CFG.get("caption", {}).get("strip_punct"):
                words = [re.sub(r"^[«\"(]+|[.,!?:;…—»\")]+$", "", w) for w in words]
            if CC.get("capitalize"):
                words = [w[:1].upper() + w[1:] for w in words]
            if not any(words):
                i += take
                continue
            out.append({"words": words, "t0": grp[0][1], "t1": grp[-1][2]})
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
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    sys.path.insert(0, str(Path(__file__).parent))

    plan = json.loads((WORK / "plan.json").read_text())
    caps = chunks(plan)
    CC = CFG.get("caption", {})
    font = ImageFont.truetype(CC.get("font", "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"), CC.get("size", 70))
    STROKE = CC.get("stroke", 4)
    COL = {"red": (238, 66, 66), "yellow": (255, 196, 40), "green": (64, 205, 110), "white": (255, 255, 255)}
    COL.update({k: tuple(v) for k, v in CC.get("colors", {}).items()})
    PLATE = CC.get("plate", True)
    timing = json.loads((WORK / "timing.json").read_text()) if (WORK / "timing.json").exists() else {"total": DUR}
    TOTAL = timing["total"]
    import signs as SG
    sign_tracks = {}
    if CFG.get("signs") and STEP != "test":
        sign_tracks = {k: {int(f): v for f, v in d.items()} for k, d in SG.prepare(REEL, CFG, SRC, FPS).items()}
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
        hh = int(f.size * 1.5)
        img = Image.new("RGBA", (int(tw) + 40, hh), (0, 0, 0, 0))
        sh_ = Image.new("RGBA", img.size, (0, 0, 0, 0))
        d, ds = ImageDraw.Draw(img), ImageDraw.Draw(sh_)
        x = 20
        for w, ww in zip(words, widths):
            ds.text((x + 2, int(f.size * 0.18) + 5), w, font=f, fill=(0, 0, 0, 150), stroke_width=STROKE, stroke_fill=(0, 0, 0, 150))
            d.text((x, int(f.size * 0.18)), w, font=f, fill=color_of(w), stroke_width=STROKE, stroke_fill=(12, 12, 12))
            x += ww + sp
        out = sh_.filter(ImageFilter.GaussianBlur(4))
        out.alpha_composite(img)
        return out

    probe = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(SRC)]).decode().strip().split(",")
    sw, shh = int(probe[0]), int(probe[1])
    b0, b1 = CFG["caption"]["band"]
    capy = int(CFG["caption"]["y"] * H / shh)
    sc = W / sw
    k3 = np.ones((3, 3), np.uint8)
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

    def frame_out(fr, t, ci_list, n=None):
        if n is not None:
            for sg in CFG.get("signs", []):
                q = sign_tracks.get(sg["id"], {}).get(n)
                if q is not None:
                    SG.apply(fr, sg, q)
        oldw = remove_old(fr, t) if t < DUR else 0
        img = Image.fromarray(cv2.resize(fr, (W, H), interpolation=cv2.INTER_LANCZOS4)).convert("RGBA")
        cap = next((c for c in ci_list if c["t0"] <= t < c["t1"]), None)
        if cap is not None and "img" not in cap:
            cap["img"] = cap_img(cap["words"])
        neww = cap["img"].width if cap is not None else 0
        want = 1.0 if (cap is not None or oldw > 0) else 0.0
        state["plate"] += (want - state["plate"]) * (0.6 if want > state["plate"] else 0.25)
        target_w = min(W - 40, max(neww + 70, oldw * sc + 60))
        state["pw"] = target_w if state["pw"] == 0 else state["pw"] + (target_w - state["pw"]) * 0.35
        if PLATE and state["plate"] > 0.02:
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
                            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p", str(silent)], stdin=subprocess.PIPE)
    n = 0
    while True:
        raw = dec.stdout.read(sw * shh * 3)
        if len(raw) < sw * shh * 3:
            break
        fr = np.frombuffer(raw, np.uint8).reshape(shh, sw, 3).copy()
        t = n / FPS
        near = [c for c in caps if c["t0"] - 1 <= t <= c["t1"] + 1]
        enc.stdin.write(np.asarray(frame_out(fr, t, near, n)).tobytes())
        n += 1
        if n % 150 == 0:
            print(f"frame {n}")
    dec.wait()
    # ---- added ending: brand footage + end card (after the original video)
    if CFG.get("tail") and TOTAL > n / FPS + 0.01:
        tl = CFG["tail"]
        need = int(round(TOTAL * FPS)) - n
        tdec = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(tl.get("ss", 0)), "-i", str((REEL / tl["src"]).resolve()), "-vf",
                                 f"fps={FPS},scale={sw}:{shh}:force_original_aspect_ratio=increase,crop={sw}:{shh},eq=contrast=1.04:saturation=1.08",
                                 "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
        lora = ImageFont.truetype(str(Path(__file__).parent / "fonts" / "Lora-Bold.ttf"), 118)
        lora_s = ImageFont.truetype(str(Path(__file__).parent / "fonts" / "Lora-Bold.ttf"), 40)
        inter = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-Bold.otf", 44)
        GOLD, CREAM, FOREST = (201, 164, 92), (239, 233, 223), (22, 33, 26)
        t_start = n / FPS
        card0 = TOTAL - tl.get("card", 2.0)
        last = None
        for k in range(need):
            raw = tdec.stdout.read(sw * shh * 3)
            fr = np.frombuffer(raw, np.uint8).reshape(shh, sw, 3).copy() if len(raw) == sw * shh * 3 else last.copy()
            last = fr
            t = n / FPS
            near = [c for c in caps if c["t0"] - 1 <= t <= c["t1"] + 1 and c["t0"] < card0]
            img = frame_out(fr, t, near).convert("RGBA")
            # cut-in: quick punch-out zoom on the first frames
            z = max(0.0, 1 - k / 8)
            if z > 0:
                s_ = 1 + 0.14 * z * z
                big = img.resize((int(W * s_), int(H * s_)), Image.LANCZOS)
                img = big.crop(((big.width - W) // 2, (big.height - H) // 2, (big.width - W) // 2 + W, (big.height - H) // 2 + H))
            d = ImageDraw.Draw(img)
            d.text((44, 150), "M E L E K   T A S H", font=lora_s, fill=CREAM + (235,), stroke_width=2, stroke_fill=(0, 0, 0, 90))
            if t >= card0:
                a = min(1.0, (t - card0) / 0.4)
                img.alpha_composite(Image.new("RGBA", (W, H), FOREST + (int(215 * a),)))
                kk = min(1.0, max(0.0, (t - card0 - 0.12) / 0.45))
                card = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                cd = ImageDraw.Draw(card)
                for text, f, y, col in (("MELEK TASH", lora, 820, GOLD), (tl["end_card"][0], inter, 990, CREAM), (tl["end_card"][1], inter, 1070, GOLD)):
                    b = f.getbbox(text)
                    cd.text(((W - (b[2] - b[0])) / 2 - b[0], y - b[1]), text, font=f, fill=col + (255,))
                cd.line((W / 2 - 170, 955, W / 2 + 170, 955), fill=GOLD + (255,), width=3)
                card.putalpha(card.getchannel("A").point(lambda v: int(v * kk)))
                img.alpha_composite(card, (0, int(24 * (1 - kk))))
            enc.stdin.write(np.asarray(img.convert("RGB")).tobytes())
            n += 1
        tdec.kill()
    enc.stdin.close(); enc.wait()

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
    timing = json.loads((WORK / "timing.json").read_text()) if (WORK / "timing.json").exists() else {"total": DUR}
    TOTAL = timing["total"]
    filt.append(f"{vs}amix=inputs={len(plan)}:normalize=0,acompressor=threshold=-18dB:ratio=3:attack=5:release=120:makeup=2,apad,atrim=0:{TOTAL},loudnorm=I=-15:TP=-2:LRA=7[voice]")
    if TOTAL > DUR + 0.05:  # ending added: continue the music with a crossfaded piece of the same track
        b0 = CFG["tail"].get("bed_from", max(0.0, DUR - 20))
        ext = TOTAL - DUR + 0.8
        filt.append(f"[1:a]asplit=2[ba][bb];[ba]atrim=0:{DUR},asetpts=N/SR/TB[b1];[bb]atrim={b0}:{b0 + ext},asetpts=N/SR/TB[b2];"
                    f"[b1][b2]acrossfade=d=0.8:c1=tri:c2=tri,afade=t=out:st={TOTAL - 1.2}:d=1.2[bed]")
    else:
        filt.append("[1:a]volume=1.0[bed]")  # the bed keeps its original level relative to the voice
    filt.append(f"[bed][voice]amix=inputs=2:normalize=0,atrim=0:{TOTAL},alimiter=limit=0.7:attack=2:release=50,loudnorm=I=-14:TP=-1.5:LRA=8[a]")
    out = REEL / CFG["out"]
    sh("ffmpeg", "-v", "error", "-y", "-i", str(silent), *inputs, "-filter_complex", ";".join(filt),
       "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest",
       "-movflags", "+faststart", str(out))
    print("done:", out)


if STEP in ("tts", "all"):
    tts()
if STEP == "fit":
    fit()
if STEP in ("video", "all", "test"):
    video()
if STEP == "mux":
    mux()
