"""Replace text on signs inside the video (translated in-frame text).

Used by engine/dub.py. Signs are listed in dub.json -> "signs":
  {"id": "end", "kind": "panel", "t0": 56.3, "t1": 60.3, "roi": [0, 500, 720, 900],
   "color": "red", "lines": ["ДИРЕКТКЕ ЖАЗ,", "ЖЕП КОЁ ЭЛЕКТЕ"], "font": "...", "ink": [255,255,255]}
     a solid coloured board with light text: the board is found by colour in every frame,
     its 4 corners are smoothed over time, the old text is painted over with the board colour and the
     new text is warped onto the board (perspective).
  {"id": "metal", "kind": "text", "t0": 16.9, "t1": 18.2, "roi": [...], "color": "redtext", "lines": [...]}
     coloured text on a plain surface: old text pixels are inpainted, new text is drawn into the
     rotated rectangle that held the old text.
"""
import json
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

K3 = np.ones((3, 3), np.uint8)


def color_mask(fr, rule):
    a = fr.astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if rule == "red":        # orange-red board
        return (r > 165) & (r - g > 85) & (r - b > 85) & (g > 35)
    if rule == "redtext":    # red paint on light metal
        return (r > 120) & (r - g > 60) & (r - b > 50)
    if rule == "redtext_soft":  # also the faint / blurred edges of the paint (for inpainting)
        return (r - (g + b) // 2 > 22) & (r > 90)
    if rule == "overlay":    # white or yellow letters with a dark outline (flat text laid over the video)
        mx, mn = a.max(2), a.min(2)
        light = (mn > 195) | ((r > 200) & (g > 160) & (b < 110))
        dark = cv2.dilate((mx < 75).astype(np.uint8), K3, iterations=2) > 0
        return light & dark
    raise ValueError(rule)


def order(pts):
    pts = np.array(pts, np.float32)
    s, d = pts.sum(1), np.diff(pts, axis=1).ravel()
    return np.array([pts[np.argmin(s)], pts[np.argmin(d)], pts[np.argmax(s)], pts[np.argmax(d)]], np.float32)


def detect_panel(fr, sg):
    x0, y0, x1, y1 = sg["roi"]
    m = color_mask(fr[y0:y1, x0:x1], sg["color"]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    best = None
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < sg.get("min_area", 1500):
            continue
        cnt, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        hull = cv2.convexHull(cnt[0])
        fill = st[i, cv2.CC_STAT_AREA] / max(1, cv2.contourArea(hull))
        if fill < 0.7:
            continue
        if best is None or st[i, cv2.CC_STAT_AREA] > best[0]:
            best = (st[i, cv2.CC_STAT_AREA], hull)
    if best is None:
        return None
    hull = best[1]
    ap = cv2.approxPolyDP(hull, 0.04 * cv2.arcLength(hull, True), True).reshape(-1, 2)
    q = order(ap) if len(ap) == 4 else order(cv2.boxPoints(cv2.minAreaRect(hull)))
    return q + [x0, y0]


def detect_text(fr, sg):
    x0, y0, x1, y1 = sg["roi"]
    m = color_mask(fr[y0:y1, x0:x1], sg["color"]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, K3)
    if m.sum() < sg.get("min_px", 250):
        return None
    x, y, bw, bh = cv2.boundingRect(cv2.findNonZero(cv2.dilate(m, K3, iterations=2)))
    q = np.float32([[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]])
    return q + [x0, y0]


def detect_overlay(fr, sg):
    x0, y0, x1, y1 = sg["roi"]
    m = color_mask(fr[y0:y1, x0:x1], "overlay").astype(np.uint8)
    if m.sum() < sg.get("min_px", 150):
        return None
    # keep the biggest cluster of letters (snowflakes and highlights are small and apart)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((15, 25), np.uint8)))
    if n < 2:
        return None
    if sg.get("union"):  # a block of several lines: every big cluster
        keep = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= sg.get("min_cluster", 1500)]
        if not keep:
            return None
        m = m & np.isin(lab, keep).astype(np.uint8)
    else:
        k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        m = m & (lab == k).astype(np.uint8)
    if m.sum() < sg.get("min_px", 150):
        return None
    x, y, bw, bh = cv2.boundingRect(cv2.findNonZero(m))
    q = np.float32([[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]])
    return q + [x0, y0]


def track(src, sg, fps=30):
    """Per-frame quads for a sign over [t0, t1], smoothed; frames are numbered from the start of the video."""
    w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(src)]).decode().split(","))
    i0 = int(round(sg["t0"] * fps))
    i1 = int(round(sg["t1"] * fps))
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(src), "-vf", f"fps={fps},select=between(n\\,{i0}\\,{i1 - 1})", "-vsync", "0", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    F = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
    det = {"panel": detect_panel, "text": detect_text, "overlay": detect_overlay}[sg["kind"]]
    qs = [det(f, sg) for f in F]
    # board cut by the frame edge: rebuild the hidden side from a fully visible reference frame
    if sg["kind"] == "panel":
        full = [q for q in qs if q is not None and q[:, 0].min() > 3 and q[:, 0].max() < w - 4]
        if full:
            ref = full[len(full) // 2]
            vT, vB, hR = ref[1] - ref[0], ref[2] - ref[3], np.linalg.norm(ref[2] - ref[1])
            for k, q in enumerate(qs):
                if q is not None and q[:, 0].min() <= 3:
                    s = np.linalg.norm(q[2] - q[1]) / hR
                    q[0], q[3] = q[1] - vT * s, q[2] - vB * s
    out = {}
    idx = [k for k, q in enumerate(qs) if q is not None]
    rad = sg.get("smooth", 2)
    for k in idx:  # centred moving average over +-2 detected frames (no lag)
        near = [qs[j] for j in range(k - rad, k + rad + 1) if 0 <= j < len(qs) and qs[j] is not None]
        out[i0 + k] = np.mean(near, axis=0)
    return out


def text_img(sg, size):
    """Canonical image (RGBA) of the new text, filling `size` = (w, h).
    lines may be strings or [text, [r,g,b], rel_size]; "stroke" (relative to the font size) draws a dark outline."""
    W, H = size
    lines = []
    for l in sg["lines"]:
        l = l if isinstance(l, list) else [l]
        lines.append([l[0], l[1] if len(l) > 1 else sg.get("ink", [255, 255, 255]), l[2] if len(l) > 2 else 1.0])
    st_rel = sg.get("stroke", 0.0)
    lead = sg.get("leading", 0.25)
    fs = H
    while True:
        fonts = [ImageFont.truetype(sg["font"], max(4, int(fs * rel))) for _, _, rel in lines]
        sws = [int(round(st_rel * f.size)) for f in fonts]
        lh = [f.getbbox(t, stroke_width=sw) for (t, _, _), f, sw in zip(lines, fonts, sws)]
        tw = max(b[2] - b[0] for b in lh)
        th = sum(b[3] - b[1] for b in lh) + lead * fs * (len(lines) - 1)
        if tw <= W * sg.get("fill", 0.86) and th <= H * sg.get("fill", 0.86):
            break
        fs -= 2
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = (H - th) / 2
    for (text, ink, _), f, sw, b in zip(lines, fonts, sws, lh):
        x = (W - (b[2] - b[0])) / 2 if sg.get("align", "center") == "center" else (W - tw) / 2
        d.text((x - b[0], y - b[1]), text, font=f, fill=tuple(ink) + (255,),
               stroke_width=sw, stroke_fill=tuple(sg.get("stroke_ink", [12, 12, 12])) + (255,))
        y += b[3] - b[1] + lead * fs
    return np.asarray(img)


def apply(fr, sg, q):
    """Replace the text of one sign in frame fr (RGB uint8, modified in place)."""
    h, w = fr.shape[:2]
    q = np.asarray(q, np.float32)
    poly = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(poly, q.astype(np.int32), 1)
    if sg["kind"] == "panel":
        inner = cv2.erode(poly, K3, iterations=4)
        a = fr.astype(np.int16)
        light = (a.min(2) > 150) & (inner > 0)
        board = color_mask(fr, sg["color"]) & (inner > 0)
        if board.any():
            col = np.median(fr[board], axis=0)
            m = cv2.dilate(light.astype(np.uint8), K3, iterations=2) & inner
            fr[m > 0] = col.astype(np.uint8)
            fr[:] = np.where((cv2.dilate(m, K3, 2) > 0)[..., None], cv2.GaussianBlur(fr, (5, 5), 0), fr)
    elif sg["kind"] == "overlay":
        x0, y0 = q.min(0).astype(int)
        x1, y1 = q.max(0).astype(int)
        g = sg.get("grow", 3)
        box = np.zeros((h, w), np.uint8)
        box[max(0, y0 - 8):y1 + 9, max(0, x0 - 8):x1 + 9] = 1
        m = (color_mask(fr, "overlay") & (box > 0)).astype(np.uint8)
        dk = ((fr.max(2) < sg.get("dark", 100)) & (box > 0)).astype(np.uint8)  # the outline and its shadow
        m = cv2.dilate(m, K3, iterations=g) | (cv2.dilate(m, K3, iterations=g + 4) & dk)
        m = cv2.dilate(m, K3, iterations=1)
        if sg.get("_plate") is not None:
            pl = sg["_plate"]
            # difference matte against the clean plate: catches thick letters and their outline whole
            diff = (np.abs(fr.astype(np.int16) - pl.astype(np.int16)).max(2) > 30).astype(np.uint8)
            near = cv2.dilate(m, K3, iterations=14) & box
            m = cv2.dilate((diff & near) | m, K3, iterations=2)
            mm = cv2.GaussianBlur(m.astype(np.float32), (5, 5), 0)[..., None]
            fr[:] = (fr * (1 - mm) + pl * mm).astype(np.uint8)
        else:
            fr[:] = cv2.inpaint(fr, m, 5, cv2.INPAINT_TELEA)
        # the new text keeps the old letter height and centre; it may be wider than the old text
        if sg.get("fixed_box"):  # a block whose lines pop in one by one: draw the whole new block at its final size
            x0, y0, x1, y1 = sg["fixed_box"]
        cx, cy, bh = (x0 + x1) / 2, (y0 + y1) / 2, (y1 - y0) * sg.get("scale", 1.0)
        bw = min(w - 2 * sg.get("margin", 24), max(x1 - x0, 1) * sg.get("max_widen", 1.7))
        cx = min(max(cx, bw / 2 + 12), w - bw / 2 - 12)
        q = np.float32([[cx - bw / 2, cy - bh / 2], [cx + bw / 2, cy - bh / 2], [cx + bw / 2, cy + bh / 2], [cx - bw / 2, cy + bh / 2]])
        sg.setdefault("fill", 1.0)
    else:
        grown = cv2.dilate(poly, K3, iterations=10)
        m = color_mask(fr, sg.get("inpaint_color", sg["color"])) & (grown > 0)
        m = cv2.dilate(m.astype(np.uint8), K3, iterations=3)
        fr[:] = cv2.inpaint(fr, m, 5, cv2.INPAINT_TELEA)
    # new text: canonical rect -> quad
    wq = int(max(np.linalg.norm(q[1] - q[0]), np.linalg.norm(q[2] - q[3])))
    hq = int(max(np.linalg.norm(q[3] - q[0]), np.linalg.norm(q[2] - q[1])))
    if wq < 8 or hq < 4:
        return
    S = 3  # draw large, then warp down (sharper)
    key = (sg["id"], wq // 4, hq // 4)
    cache = sg.setdefault("_cache", {})
    if key not in cache:
        cache[key] = text_img(sg, (wq * S, hq * S))
    ti = cache[key]
    src = np.float32([[0, 0], [ti.shape[1], 0], [ti.shape[1], ti.shape[0]], [0, ti.shape[0]]])
    M = cv2.getPerspectiveTransform(src, q)
    warped = cv2.warpPerspective(ti, M, (w, h), flags=cv2.INTER_AREA)
    warped = cv2.GaussianBlur(warped, (3, 3), sg.get("soft", 0.6))
    al = warped[..., 3:4].astype(np.float32) / 255 * sg.get("opacity", 0.95)
    fr[:] = (fr * (1 - al) + warped[..., :3] * al).astype(np.uint8)


def prepare(reel, cfg, src, fps=30):
    out = {}
    for sg in cfg.get("signs", []):
        if sg.get("plate_t") is not None:  # a frame of the same (still) shot without the text
            w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(src)]).decode().split(","))
            raw = subprocess.check_output(["ffmpeg", "-v", "error", "-ss", str(sg["plate_t"]), "-i", str(src), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
            sg["_plate"] = np.frombuffer(raw, np.uint8).reshape(h, w, 3)
        out[sg["id"]] = {k: v.tolist() for k, v in track(src, sg, fps).items()}
        print(f"sign {sg['id']}: {len(out[sg['id']])} frames")
    (reel / "work" / "signs.json").write_text(json.dumps(out))
    return out
