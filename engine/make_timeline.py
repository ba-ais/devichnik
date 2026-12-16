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
pace = cfg.get("pace", {})
CUT_GAP, LINE_GAP, CARD_AFTER, CARD_LEN = pace.get("cut_gap", 0.40), pace.get("line_gap", 0.18), pace.get("card_after", 1.9), pace.get("card_len", 2.0)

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
        c = end + CUT_GAP
        if cur_scene in min_scene:
            c = max(c, cuts[cur_scene] + min_scene[cur_scene])
        cuts[cut] = c
        cur_scene = cut
        st = c + 0.10
    else:
        st = end + LINE_GAP
    starts.append(st)
    end = st + d

card = end + CARD_AFTER
tl = {**{k: round(v, 3) for k, v in cuts.items()},
      "card": round(card, 3), "end": round(card + CARD_LEN, 3),
      "lines": [round(x, 3) for x in starts], "durs": [round(x, 3) for x in durs]}
if cfg.get("footage"):  # 3D is rendered only up to the real-footage part
    tl["render_until"] = tl[cfg["footage"]["from"]]
if cfg.get("render_size"):
    tl["render_size"] = cfg["render_size"]
if cfg.get("marks"):  # named moments = start of a word: {"name": [line_no, "word prefix", offset]}
    tl["marks"] = {}
    for name, (ln, pref, *off) in cfg["marks"].items():
        meta = json.loads((reel / "vo" / f"t{ln}.json").read_text())
        w = next((w for w in meta["words"] if w[0].lower().strip("«»\"—,.:;!?").startswith(pref.lower())), None)
        if w is None:
            sys.exit(f"mark {name}: no word '{pref}' in line {ln}")
        tl["marks"][name] = round(starts[ln - 1] + w[1] + (off[0] if off else 0), 3)
if cfg.get("labels"):  # on-screen 3D labels, so one scene.js can serve several languages
    tl["labels"] = cfg["labels"]
out.write_text(json.dumps(tl, indent=1))
print(json.dumps(tl))
