"""Build timeline.json (scene cuts + voice line starts) from trimmed voice lines.
Usage: python3 make_timeline.py <vo_dir>"""
import json, sys, wave
from pathlib import Path
vo = Path(sys.argv[1])
d = []
for i in range(1, 7):
    with wave.open(str(vo / f"t{i}.wav")) as w:
        d.append(w.getnframes() / w.getframerate())
l1 = 0.20
s2 = l1 + d[0] + 0.40
l2 = s2 + 0.10
l3 = l2 + d[1] + 0.55
s4 = l3 + d[2] + 0.13
l4 = s4 + 0.05
s3 = min(l3 - 0.10, s4 - 3.4)   # the carotene shot needs ~3.4 s
s5 = l4 + d[3] + 0.55
l5 = s5 + 0.25
s6 = l5 + d[4] + 0.55
l6 = s6 + 0.20
card = l6 + d[5] + 1.9
end = card + 2.0
tl = {"s2": s2, "s3": s3, "s4": s4, "s5": s5, "s6": s6, "card": card, "end": end,
      "vo_dir": str(vo), "lines": [round(x, 3) for x in (l1, l2, l3, l4, l5, l6)], "durs": [round(x, 3) for x in d]}
tl = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in tl.items()}
Path("timeline.json").write_text(json.dumps(tl, indent=1))
print(json.dumps(tl))
