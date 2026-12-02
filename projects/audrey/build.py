#!/usr/bin/env python3
"""Branded split-screen reel template (@itaalaybekov).
Top: proof / number cards. Bottom: speaker. Full-screen cards while the speaker is off camera.
Edit CARDS / FIX below, rerun, then `hyperframes render` in ./video."""
import json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
V = ROOT / "video"
TOTAL = 60.7
HANDLE = "@itaalaybekov"
ACCENT = "#c6ff3d"

# speaker on camera (split layout); everything else is a full-screen card
FACE = [(4.2, 10.75), (15.5, 20.25), (23.3, 27.3), (29.6, 32.95), (43.0, 44.7), (49.0, 60.7)]

# (start, dur, layout, html) — layout "top" = upper panel over split, "full" = whole screen
CARDS = [
    (0.0, 4.2, "full", f'''
      <div class="kick">ПРОДЮСЕРСКИЙ РАЗБОР</div>
      <div class="photo pop" style="width:360px;height:360px"><img src="assets/audrey.png"></div>
      <div class="h1 pop2"><span class="acc">17 лет</span><br>$45 000<br><small>в месяц</small></div>'''),
    (4.2, 6.55, "top", '''
      <div class="name pop">Audrey Lo</div>
      <div class="vs pop2"><s>блогер-миллионник</s><b>нишевое кураторство</b></div>'''),
    (10.75, 4.75, "full", '''
      <div class="phone pop"><img src="assets/phone_x.png"></div>
      <div class="stat pop2"><b class="acc">16 000</b><span>подписчиков в X</span><em>и весь доход — отсюда</em></div>'''),
    (15.5, 4.75, "top", '''
      <div class="kick">КАК ОНА ЭТО СДЕЛАЛА</div>
      <div class="h2 pop"><span class="acc">3</span> простых шага</div>'''),
    (20.25, 3.05, "full", '''
      <div class="step pop">ШАГ 1</div>
      <div class="h2 pop2">Навык, за который<br><span class="acc">готовы платить</span></div>'''),
    (23.3, 4.0, "top", '''
      <div class="chip pop">личный брендинг</div>
      <div class="chip pop2 acc-b">высокий спрос ↑</div>'''),
    (27.3, 2.3, "full", '''
      <div class="step pop">ШАГ 2</div>
      <div class="h2 pop2">Контент, который<br><span class="acc">цепляет и продаёт</span></div>'''),
    (29.6, 3.35, "top", '''
      <div class="h2 pop">Постит <span class="acc">каждый день</span></div>
      <div class="kick pop2">3 ФОРМАТА</div>'''),
    (32.95, 10.05, "full", '''
      <div class="kick">3 ФОРМАТА КОНТЕНТА</div>
      <div class="list">
        <div class="li" data-at="0.2"><i>1</i>Ценные советы<small>решают конкретные проблемы</small></div>
        <div class="li" data-at="3.6"><i>2</i>Кейсы<small>доказывают экспертность</small></div>
        <div class="li" data-at="6.1"><i>3</i>Личные истории<small>вызывают доверие</small></div>
      </div>'''),
    (43.0, 1.7, "top", '''
      <div class="step pop">ШАГ 3</div>
      <div class="h2 pop2">Премиум-<span class="acc">услуги</span></div>'''),
    (44.7, 4.3, "full", '''
      <div class="ladder">
        <div class="rung" data-at="0.3">Контент в X</div>
        <div class="arrow" data-at="0.7">↓</div>
        <div class="rung" data-at="1.0">Рассылка<div class="phone sm"><img src="assets/phone_news.png"></div></div>
        <div class="arrow" data-at="2.6">↓</div>
        <div class="rung acc-b" data-at="2.9">Услуги агентства</div>
      </div>'''),
    (49.0, 7.0, "top", '''
      <div class="kick">ЛЕСТНИЦА ПРОДАЖ</div>
      <div class="h1 pop"><span class="acc">$30–40K</span><br><small>каждый месяц</small></div>
      <div class="kick pop2">при небольшой аудитории</div>'''),
    (56.0, 4.7, "top", f'''
      <div class="cta pop">Напиши<br><b>ГАЙД</b></div>
      <div class="kick pop2">пришлю, как монетизировать аккаунт · {HANDLE}</div>'''),
]

# caption fixes for misheard words (index-free: by text and approximate time)
FIX = {"Андрей": "Audrey", "Лов.": "Lo.", "теме,": "теме,", "которое": "которая", "пустит": "постит",
       "властную": "новостную", "небольшого": "небольшой", "Спасибо": "гайд."}
DROP_AFTER = 59.4          # whisper hallucination after the last real word
NOCAP = [(0, 4.2), (18.2, 23.3)]   # hook card speaks for itself; uncertain words there
HOT = {"45", "тысяч", "долларов", "кураторство.", "16", "три", "платить.", "спрос.", "продаёт.", "ежедневно", "рассылку,", "30", "40", "гайд."}

html, js = [], []

def faced(t):
    return any(a <= t < b for a, b in FACE)

# speaker video (bottom panel)
html.append(f'<video id="face" class="clip" src="assets/face.mp4" muted playsinline data-start="0" data-duration="{TOTAL}" data-track-index="0"></video>')

for i, (st, du, lay, body) in enumerate(CARDS):
    cid = f"c{i}"
    html.append(f'<div id="{cid}" class="clip card {lay}" data-start="{st}" data-duration="{du}" data-track-index="1" data-layout-allow-overflow><div class="inner">{body}</div></div>')
    js.append(f'tl.fromTo("#{cid} .inner", {{opacity: 0, y: 24}}, {{opacity: 1, y: 0, duration: 0.25, ease: "power3.out"}}, {st});')
    js.append(f'tl.fromTo("#{cid} .pop", {{opacity: 0, scale: 0.7}}, {{opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)"}}, {st + 0.05});')
    js.append(f'tl.fromTo("#{cid} .pop2", {{opacity: 0, y: 30}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {st + min(0.6, du * 0.35)});')
    for k, at in enumerate(__import__("re").findall(r'data-at="([0-9.]+)"', body)):
        js.append(f'tl.fromTo("#{cid} [data-at=\\"{at}\\"]", {{opacity: 0, x: -30}}, {{opacity: 1, x: 0, duration: 0.25, ease: "power3.out"}}, {st + float(at)});')
    js.append(f'tl.fromTo("#flash", {{opacity: 0.5}}, {{opacity: 0, duration: 0.2}}, {st});')

# captions
words = json.loads((ROOT / "src/transcript.json").read_text())
words = [dict(w) for w in words if w["start"] < DROP_AFTER]
for w in words:
    w["text"] = FIX.get(w["text"], w["text"])
groups, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nx = words[i + 1] if i + 1 < len(words) else None
    if w["text"][-1:] in ".,?!" or len(cur) >= 3 or not nx or nx["start"] - w["end"] > 0.3:
        groups.append(cur); cur = []
html.append('<div id="caps">')
for gi, g in enumerate(groups):
    a = max(0.05, g[0]["start"] - 0.04)
    nxt = groups[gi + 1][0]["start"] - 0.04 if gi + 1 < len(groups) else TOTAL
    b = min(max(g[-1]["end"] + 0.12, a + 0.5), nxt)
    if any(x <= a < y for x, y in NOCAP):
        continue
    pos = "seam" if faced(a + 0.05) else "low"
    spans = " ".join(f'<span class="{"hot" if w["text"].lower() in HOT else ""}">{w["text"]}</span>' for w in g)
    html.append(f'<div id="g{gi}" class="cap {pos}">{spans}</div>')
    js.append(f'tl.fromTo("#g{gi}", {{opacity: 0, scale: 0.85, visibility: "visible"}}, {{opacity: 1, scale: 1, duration: 0.09, ease: "back.out(2)"}}, {a:.2f});')
    js.append(f'tl.set("#g{gi}", {{opacity: 0, visibility: "hidden"}}, {b:.2f});')
html.append("</div>")

# audio
html.append(f'<audio id="vo" class="clip" src="assets/voice.wav" data-start="0" data-duration="{TOTAL}" data-track-index="2" data-volume="1"></audio>')
SFX = [("whoosh-short", c[0], 0.3) for c in CARDS if c[2] == "full" and c[0] > 0] + [("impact-bass-1", 0.05, 0.5), ("pop", 56.1, 0.4)]
def _dur(f):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(V / "assets/sfx" / (f + ".mp3"))]).decode())
for i, (f, t, v) in enumerate(SFX):
    html.append(f'<audio id="sfx{i}" class="clip" src="assets/sfx/{f}.mp3" data-start="{t}" data-duration="{min(_dur(f), TOTAL - t):.2f}" data-track-index="{3 + i % 2}" data-volume="{v}"></audio>')

page = f'''<!doctype html>
<html lang="ru"><head><meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
  :root {{ --bg: #0b0b0f; --acc: {ACCENT}; --ink: #f4f4f0; --mut: #9a9aa3; }}
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: var(--bg); }}
  #root {{ position: relative; width: 100%; height: 100%; background: var(--bg); font-family: "Montserrat", sans-serif; color: var(--ink); overflow: hidden; }}
  #face {{ position: absolute; left: 0; top: 930px; width: 1080px; height: 990px; object-fit: cover; }}
  .card {{ position: absolute; left: 0; right: 0; top: 0; overflow: hidden; }}
  .card.top {{ height: 930px; background: radial-gradient(ellipse at 50% 30%, #1b1d24, var(--bg) 70%); border-bottom: 3px solid var(--acc); }}
  .card.full {{ bottom: 0; background: radial-gradient(ellipse at 50% 35%, #1b1d24, var(--bg) 70%); z-index: 5; }}
  .inner {{ position: absolute; left: 120px; right: 200px; top: 300px; bottom: 40px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; text-align: center; }}
  .card.full .inner {{ bottom: 820px; }}
  .kick {{ font-family: "JetBrains Mono", monospace; font-size: 28px; letter-spacing: .14em; color: var(--mut); text-transform: uppercase; }}
  .h1 {{ font-weight: 900; font-size: 120px; line-height: .95; letter-spacing: -.03em; }}
  .h1 small {{ font-size: 50px; font-weight: 700; color: var(--mut); }}
  .h2 {{ font-weight: 900; font-size: 76px; line-height: 1.05; letter-spacing: -.02em; }}
  .acc {{ color: var(--acc); }}
  .name {{ font-weight: 900; font-size: 110px; letter-spacing: -.03em; }}
  .vs {{ display: flex; flex-direction: column; gap: 10px; font-size: 44px; font-weight: 700; }}
  .vs s {{ color: var(--mut); }} .vs b {{ color: var(--acc); font-weight: 900; font-size: 58px; }}
  .photo {{ flex-shrink: 0; border-radius: 50%; overflow: hidden; border: 6px solid var(--acc); }}
  .photo img {{ width: 100%; height: 100%; object-fit: cover; }}
  .phone img {{ height: 470px; border-radius: 40px; box-shadow: 0 30px 80px rgba(0,0,0,.6); }}
  .phone.sm img {{ height: 260px; border-radius: 22px; margin-top: 14px; }}
  .stat {{ display: flex; flex-direction: column; gap: 4px; }}
  .stat b {{ font-size: 110px; font-weight: 900; letter-spacing: -.03em; line-height: 1; }}
  .stat span {{ font-size: 44px; font-weight: 800; }} .stat em {{ font-style: normal; font-size: 34px; color: var(--mut); }}
  .step {{ background: var(--acc); color: #0b0b0f; font-weight: 900; font-size: 48px; padding: 8px 26px; border-radius: 12px; letter-spacing: .04em; }}
  .chip {{ border: 3px solid var(--ink); border-radius: 60px; padding: 16px 40px; font-size: 54px; font-weight: 800; }}
  .acc-b {{ border-color: var(--acc); color: var(--acc); }}
  .list {{ display: flex; flex-direction: column; gap: 34px; width: 100%; text-align: left; }}
  .li {{ display: grid; grid-template-columns: 96px 1fr; column-gap: 24px; font-size: 54px; font-weight: 900; line-height: 1.05; }}
  .li i {{ grid-row: span 2; font-style: normal; width: 96px; height: 96px; border-radius: 50%; background: var(--acc); color: #0b0b0f; display: grid; place-items: center; font-size: 56px; }}
  .li small {{ font-size: 30px; font-weight: 600; color: var(--mut); }}
  .ladder {{ display: flex; flex-direction: column; align-items: center; gap: 8px; }}
  .rung {{ border: 3px solid var(--ink); border-radius: 22px; padding: 14px 36px; font-size: 50px; font-weight: 900; display: flex; flex-direction: column; align-items: center; }}
  .arrow {{ font-size: 54px; color: var(--acc); font-weight: 900; line-height: 1; }}
  .cta {{ font-size: 64px; font-weight: 800; line-height: 1.05; }}
  .cta b {{ display: inline-block; margin-top: 10px; background: var(--acc); color: #0b0b0f; font-weight: 900; font-size: 130px; padding: 4px 36px; border-radius: 22px; letter-spacing: -.02em; }}
  .card.full .h1 {{ font-size: 150px; }} .card.full .h1 small {{ font-size: 60px; }}
  .card.full .h2 {{ font-size: 92px; }} .card.full .step {{ font-size: 60px; }}
  .card.full .stat b {{ font-size: 140px; }} .card.full .stat span {{ font-size: 54px; }}
  .card.full .phone img {{ height: 520px; }} .card.full .photo {{ width: 420px !important; height: 420px !important; }}
  .card.full .li {{ font-size: 64px; grid-template-columns: 110px 1fr; }} .card.full .li small {{ font-size: 34px; }}
  .card.full .rung {{ font-size: 62px; }} .card.full .phone.sm img {{ height: 300px; }}
  #caps {{ position: absolute; inset: 0; z-index: 20; pointer-events: none; }}
  .cap {{ position: absolute; left: 120px; right: 200px; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 14px; opacity: 0; visibility: hidden;
          font-weight: 900; font-size: 52px; line-height: 1.05; text-transform: uppercase; color: #fff;
          -webkit-text-stroke: 10px rgba(0,0,0,.9); paint-order: stroke fill; text-shadow: 0 6px 22px rgba(0,0,0,.6); }}
  .cap.seam {{ top: 960px; }}
  .cap.low {{ top: 1170px; }}
  .cap .hot {{ color: var(--acc); }}
  #flash {{ position: absolute; inset: 0; background: #fff; opacity: 0; z-index: 30; pointer-events: none; }}
</style></head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1080" data-height="1920">
    {chr(10).join(html)}
    <div id="flash" data-layout-ignore></div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.set("#flash", {{opacity: 0}}, 0);
    {chr(10).join("    " + l for l in js)}
    window.__timelines["main"] = tl;
  </script>
</body></html>
'''
(V / "index.html").write_text(page)
print("wrote", V / "index.html")
