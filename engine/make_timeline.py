"""Build <reel>/timeline.json from reel.json and the trimmed voice lines <reel>/vo/t1.wav ...

Rules (house style):
  * first line starts at 0.20 s
  * a line that opens a new scene ("cut"): scene cut = previous line end + 0.40 s, line starts 0.10 s after the cut
  * a line in the same scene starts 0.18 s after the previous one
  * a scene listed in "min_scene" lasts at least that long (the next cut waits)
  * end card = last line end + 1.9 s, video end = end card + 2.0 s

Usage: python3 engine/make_timeline.py reels/<slug> [--out other.json]
"""
import json
import sys
import wave
from pathlib import Path

reel = Path(sys.argv[1])
out = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else reel / "timeline.json"
cfg = json.loads((reel / "reel.json").read_text())
min_scene = cfg.get("min_scene", {})

durs = []
for i in range(1, len(cfg["lines"]) + 1):
    with wave.open(str(reel / "vo" / f"t{i}.wav")) as w:
        durs.append(w.getnframes() / w.getframerate())

cuts, starts = {}, []
cur_scene, end = None, 0.0
for i, (line, d) in enumerate(zip(cfg["lines"], durs)):
    cut = line.get("cut")
    if i == 0:
        cuts[cut or "s1"] = 0.0
        cur_scene = cut or "s1"
        st = 0.20
    elif cut:
        c = end + 0.40
        if cur_scene in min_scene:
            c = max(c, cuts[cur_scene] + min_scene[cur_scene])
        cuts[cut] = c
        cur_scene = cut
        st = c + 0.10
    else:
        st = end + 0.18
    starts.append(st)
    end = st + d

card = end + 1.9
tl = {**{k: round(v, 3) for k, v in cuts.items()},
      "card": round(card, 3), "end": round(card + 2.0, 3),
      "lines": [round(x, 3) for x in starts], "durs": [round(x, 3) for x in durs]}
if cfg.get("footage"):  # 3D is rendered only up to the real-footage part
    tl["render_until"] = tl[cfg["footage"]["from"]]
if cfg.get("labels"):  # on-screen 3D labels, so one scene.js can serve several languages
    tl["labels"] = cfg["labels"]
out.write_text(json.dumps(tl, indent=1))
print(json.dumps(tl))
