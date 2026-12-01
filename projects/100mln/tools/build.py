#!/usr/bin/env python3
"""Builds video/index.html from the scene table below.
Retime the film by editing START/DUR here (e.g. to match the voice), then rerun."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "video" / "index.html"
HANDLE = "@itaalaybekov"

# id, kind, start, duration, data
SCENES = [
    ("room",    "img",    0.0,  2.6, {"src": "01_room", "hook": True}),
    ("shock",   "img",    2.6,  2.4, {"src": "13_shock", "punch": [0.1], "flash": True}),
    ("sit",     "img",    5.0,  4.0, {"src": "02_sit", "punch": [2.2]}),
    ("title",   "title",  9.0,  4.0, {"src": "03_yard", "flash": True, "shake": [0.15]}),
    ("lift",    "img",   13.0,  4.0, {"src": "04_lift", "hud": True, "tag": "ПРОБЛЕМА 1", "punch": [1.5]}),
    ("w20",     "weight",17.0,  6.5, {"part": "a"}),
    ("w100",    "weight",23.5,  3.0, {"part": "b"}),
    ("drag",    "img",   26.5,  2.5, {"src": "14_drag", "big": ("100 КГ", 0.2), "punch": [0.2]}),
    ("w500",    "weight",29.0,  2.0, {"part": "c", "flash": True}),
    ("crushed", "img",   31.0,  2.0, {"src": "15_crushed", "big": ("500 КГ", 0.1), "shake": [0.05]}),
    ("bills",   "bait",  33.0,  5.0, {"src": "05_bills", "hud": True, "tag": "ПРОБЛЕМА 2", "flash": True}),
    ("lamp",    "img",   38.0,  3.5, {"src": "06_lamp", "hud": True, "punch": [1.6]}),
    ("blinds",  "img",   41.5,  4.5, {"src": "16_paranoid", "hud": True, "punch": [2.5]}),
    ("rule",    "rule",  46.0,  3.0, {}),
    ("drive",   "img",   49.0,  4.0, {"src": "07_drive", "hud": True, "tag": "ДЕНЬ 2", "flash": True}),
    ("bank",    "img",   53.0,  2.8, {"src": "08_bank", "hud": True}),
    ("teller",  "img",   55.8,  2.7, {"src": "09_teller", "hud": True, "punch": [1.5]}),
    ("report",  "report",58.5,  5.5, {}),
    ("smirk",   "img",   64.0,  2.0, {"src": "17_smirk", "hud": True, "punch": [0.8]}),
    ("plan",    "plan",  66.0,  4.0, {"fast": True}),
    ("next",    "deps",  70.0,  1.3, {"src": "10_next", "hud": True}),
    ("smug",    "deps2", 71.3,  1.2, {"src": "18_smug", "hud": True}),
    ("struct",  "struct",72.5,  4.5, {"flash": True, "shake": [0.2]}),
    ("analyst", "img",   77.0,  2.0, {"src": "11_analyst", "hud": True, "susp": (35, 50)}),
    ("screen",  "img",   79.0,  2.0, {"src": "19_screen", "hud": True, "susp": (50, 70), "punch": [0.8], "shake": [0.8]}),
    ("sweat",   "img",   81.0,  2.0, {"src": "20_sweat", "punch": [0.1]}),
    ("final",   "final", 83.0,  4.0, {"src": "12_final", "flash": True}),
]
TOTAL = SCENES[-1][2] + SCENES[-1][3]

# sound effects: (file, time, volume)
SFX = [
    ("riser", 0.0, 0.35), ("impact-bass-1", 2.6, 0.8), ("whoosh-short", 5.0, 0.4), ("pop", 7.2, 0.5),
    ("whoosh-cinematic", 8.8, 0.7), ("impact-bass-2", 9.1, 0.8),
    ("pop", 13.2, 0.5), ("whoosh-short", 14.5, 0.4), ("whoosh-short", 17.0, 0.5), ("typing", 19.1, 0.35),
    ("ping", 21.6, 0.5), ("whoosh-short", 23.5, 0.5), ("impact-bass-1", 26.7, 0.8),
    ("whoosh-cinematic", 28.8, 0.6), ("impact-bass-2", 29.05, 0.9), ("impact-bass-1", 31.05, 0.9),
    ("whoosh-short", 33.0, 0.5), ("ping", 36.0, 0.6), ("whoosh-short", 38.0, 0.4), ("pop", 39.6, 0.4),
    ("whoosh-short", 41.5, 0.4), ("glitch-1", 46.0, 0.6), ("whoosh", 49.0, 0.5), ("chime", 53.0, 0.4),
    ("pop", 57.3, 0.4), ("whoosh-short", 58.5, 0.5), ("impact-bass-1", 61.6, 0.8),
    ("sparkle", 64.0, 0.5), ("whoosh-short", 66.0, 0.4),
    ("click", 66.9, 0.5), ("click", 67.25, 0.5), ("click", 67.6, 0.5), ("click", 67.95, 0.5),
    ("pop", 70.2, 0.5), ("pop", 70.7, 0.5), ("pop", 71.45, 0.5), ("pop", 71.9, 0.5),
    ("glitch-2", 72.5, 0.7), ("error", 74.0, 0.5), ("notification", 77.2, 0.6),
    ("glitch-3", 79.0, 0.6), ("impact-bass-1", 79.8, 0.7), ("riser", 81.0, 0.45), ("impact-bass-2", 83.0, 0.8),
]

css = []
html = []
js = []

def money(n):
    return f"{n:,}".replace(",", " ")

def hud(sid, start, dur, cash=100_000_000, bank=0, susp=0, susp_to=None, deps=None):
    """Counters bar at the top of an image scene."""
    html.append(f'''
      <div id="{sid}-hud" class="hud">
        <div class="cell"><span class="lab">НАЛИЧНЫЕ</span><span id="{sid}-cash" class="val">{money(cash)}</span></div>
        <div class="cell"><span class="lab">В БАНКЕ</span><span id="{sid}-bank" class="val">{money(bank)}</span></div>
        <div class="cell"><span class="lab">ПОДОЗРЕНИЕ</span><span id="{sid}-susp" class="val{' hot' if susp else ''}">{susp}%</span></div>
      </div>''')
    js.append(f'tl.fromTo("#{sid}-hud", {{opacity: 0, y: -20}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + 0.05});')
    if susp_to:
        js.append(f'''{{ const o = {{v: {susp}}}; tl.to(o, {{v: {susp_to}, duration: 2, ease: "power2.inOut",
          onUpdate: () => {{ document.querySelector("#{sid}-susp").textContent = Math.round(o.v) + "%"; }} }}, {start + 1}); }}''')
    if deps:
        for i, t in enumerate(deps):
            c = cash - 500_000 * (i + 1); b = bank + 500_000 * (i + 1)
            js.append(f'tl.call(() => {{}}, null, {t});')  # marker only
            js.append(f'''{{ const o = {{c: {cash - 500_000 * i}, b: {bank + 500_000 * i}}}; tl.to(o, {{c: {c}, b: {b}, duration: 0.35, ease: "power2.out",
              onUpdate: () => {{ document.querySelector("#{sid}-cash").textContent = fmt(o.c); document.querySelector("#{sid}-bank").textContent = fmt(o.b); }} }}, {t}); }}''')

import json as _json
CUTMETA = _json.loads((ROOT / "video/assets/cut/meta.json").read_text()) if (ROOT / "video/assets/cut/meta.json").exists() else {}
MOTION = {"08_bank": "walk", "10_next": "walk", "13_shock": "nervous", "20_sweat": "nervous", "14_drag": "strain", "04_lift": "strain"}
NEON = {"01_room", "02_sit", "03_yard", "04_lift", "13_shock", "16_paranoid", "12_final", "07_drive", "05_bills"}

SKIPCUT = {"13_shock", "20_sweat", "10_next"}

def img(sid, start, dur, src, zoom=(1.0, 1.08)):
    m = None if src in SKIPCUT else CUTMETA.get(src)
    if not m:
        html.append(f'''
      <div id="{sid}-bg" class="bg"><img id="{sid}-img" src="assets/scenes/{src}.png" alt="" /></div>''')
        js.append(f'tl.fromTo("#{sid}-img", {{scale: {zoom[0]}}}, {{scale: {zoom[1]}, duration: {dur}, ease: "none"}}, {start});')
        k = MOTION.get(src)
        if k == "nervous":
            js.append(f'tl.fromTo("#{sid}-img", {{x: -3, y: 2}}, {{x: 3, y: -2, duration: 0.08, ease: "none", yoyo: true, repeat: {max(1, int(dur / 0.08))}}}, {start});')
        elif k == "walk":
            js.append(f'tl.fromTo("#{sid}-img", {{y: 0}}, {{y: -7, duration: 0.3, ease: "sine.inOut", yoyo: true, repeat: {max(1, int(dur / 0.3))}}}, {start});')
    else:
        org = f"{m['ox']}% {m['oy']}%"
        html.append(f'''
      <div id="{sid}-bg" class="bg"><img id="{sid}-img" src="assets/plate/{src}.jpg" alt="" style="transform-origin: {org}" />
        <div id="{sid}-cw" class="cutwrap" style="transform-origin: {org}"><img id="{sid}-cut" class="cut" src="assets/cut/{src}.png" alt="" style="transform-origin: {org}" /></div></div>''')
        js.append(f'tl.fromTo("#{sid}-img", {{scale: 1}}, {{scale: 1.035, duration: {dur}, ease: "none"}}, {start});')
        js.append(f'tl.fromTo("#{sid}-cut", {{scale: 1.01}}, {{scale: 1.085, duration: {dur}, ease: "none"}}, {start});')
        kind = MOTION.get(src, "breathe")
        if kind == "walk":
            n = max(1, int(dur / 0.3))
            js.append(f'tl.fromTo("#{sid}-cw", {{y: 0, rotation: -0.4}}, {{y: -8, rotation: 0.4, duration: 0.3, ease: "sine.inOut", yoyo: true, repeat: {n}}}, {start});')
        elif kind == "nervous":
            n = max(1, int(dur / 0.09))
            js.append(f'tl.fromTo("#{sid}-cw", {{x: -2, y: 1}}, {{x: 2, y: -1, duration: 0.09, ease: "none", yoyo: true, repeat: {n}}}, {start});')
        elif kind == "strain":
            n = max(1, int(dur / 0.16))
            js.append(f'tl.fromTo("#{sid}-cw", {{x: -3, scaleY: 0.995}}, {{x: 3, scaleY: 1.005, duration: 0.16, ease: "sine.inOut", yoyo: true, repeat: {n}}}, {start});')
        else:
            n = max(1, int(dur / 1.3))
            js.append(f'tl.fromTo("#{sid}-cw", {{scaleY: 1, scaleX: 1}}, {{scaleY: 1.018, scaleX: 1.006, duration: 1.3, ease: "sine.inOut", yoyo: true, repeat: {n}}}, {start});')
    if src in NEON:
        html.append(f'<div id="{sid}-neon" class="neon"></div>')
        steps = []
        t = 0.0; i = 0
        while t < dur:
            v = [0.55, 0.9, 0.35, 0.8, 0.95, 0.5, 0.85][i % 7]
            steps.append(f'{{opacity: {v}, duration: {[0.12, 0.5, 0.06, 0.3, 0.8, 0.07, 0.4][i % 7]}}}')
            t += [0.12, 0.5, 0.06, 0.3, 0.8, 0.07, 0.4][i % 7]; i += 1
        js.append(f'tl.fromTo("#{sid}-neon", {{opacity: 0.7}}, {{keyframes: [{", ".join(steps)}], ease: "none"}}, {start});')

def tag(sid, start, text):
    html.append(f'<div id="{sid}-tag" class="tag">{text}</div>')
    js.append(f'tl.fromTo("#{sid}-tag", {{opacity: 0, x: -20}}, {{opacity: 1, x: 0, duration: 0.25, ease: "power3.out"}}, {start + 0.3});')

for sid, kind, start, dur, d in SCENES:
    html.append(f'<div id="{sid}" class="clip scene {kind}" data-start="{start}" data-duration="{dur}" data-track-index="0" data-layout-allow-overflow><div id="{sid}-shk" class="shk">')
    if kind in ("img", "bait", "deps", "deps2", "title", "final"):
        img(sid, start, dur, d["src"])
    if d.get("hud"):
        s = d.get("susp", (0, None))
        if kind == "deps":
            hud(sid, start, dur, deps=[start + 0.2, start + 0.7])
        elif kind == "deps2":
            hud(sid, start, dur, cash=99_000_000, bank=1_000_000, deps=[start + 0.15, start + 0.6])
        elif "susp" in d:
            hud(sid, start, dur, cash=98_000_000, bank=2_000_000, susp=s[0], susp_to=s[1])
        else:
            hud(sid, start, dur)
    if d.get("tag"):
        tag(sid, start, d["tag"])

    if kind == "title":
        html.append(f'''<div class="shade"></div>
        <div class="center-block">
          <div id="{sid}-kick" class="kicker">ЧАСТЬ 1 · ПОЛТОННЫ</div>
          <h1 id="{sid}-h" class="big">КАЖДЫЙ<br>СОМ<br>ОСТАВЛЯЕТ<br><em>СЛЕД</em></h1>
        </div>''')
        js.append(f'tl.fromTo("#{sid}-kick", {{opacity: 0}}, {{opacity: 1, duration: 0.3}}, {start + 0.1});')
        js.append(f'tl.fromTo("#{sid}-h", {{opacity: 0, scale: 1.25}}, {{opacity: 1, scale: 1, duration: 0.35, ease: "power4.out"}}, {start + 0.15});')

    if kind == "bait":
        html.append(f'''<div id="{sid}-ring" class="ring"></div>
        <div id="{sid}-bait" class="bait-label">МЕЧЕНАЯ<small>НОМЕР В БАЗЕ</small></div>''')
        js.append(f'tl.fromTo("#{sid}-ring", {{opacity: 0, scale: 1.6}}, {{opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2)"}}, {start + 3});')
        js.append(f'tl.fromTo("#{sid}-bait", {{opacity: 0, y: 20}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + 3.2});')

    if kind == "weight":
        part = d["part"]
        cells = "".join(f'<i id="{sid}-c{i}"></i>' for i in range(100))
        html.append(f'<div class="paper"></div><div class="kicker dark" id="{sid}-k">ПРОБЛЕМА 1 · ВЕС</div>')
        if part == "a":
            html.append(f'''<div id="{sid}-one" class="onebill"><b></b><span>1 купюра ≈ 1 грамм</span></div>
            <div id="{sid}-grid" class="grid">{cells}</div>
            <div id="{sid}-l1" class="wline"><span>100 млн пятитысячными</span><strong>= 20 000 купюр</strong><em>20 кг</em></div>''')
            js += [
                f'tl.fromTo("#{sid}-one", {{opacity: 0, scale: 0.6}}, {{opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)"}}, {start + 0.15});',
                f'tl.to("#{sid}-one", {{opacity: 0, duration: 0.2}}, {start + 2.0});',
                f'tl.fromTo("#{sid}-grid i", {{opacity: 0, scale: 0.3}}, {{opacity: 1, scale: 1, duration: 0.15, stagger: 0.008, ease: "power2.out"}}, {start + 2.1});',
                f'tl.fromTo("#{sid}-l1", {{opacity: 0, y: 30}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + 2.6});',
                f'tl.fromTo("#{sid}-l1 em", {{scale: 1}}, {{scale: 1.15, duration: 0.12, yoyo: true, repeat: 1}}, {start + 4.6});',
            ]
        elif part == "b":
            html.append(f'''<div id="{sid}-grid" class="grid tan">{cells}</div>
            <div id="{sid}-l2" class="wline"><span>а тысячными</span><strong>= 100 000 купюр</strong><em>100 кг</em></div>''')
            js += [
                f'tl.fromTo("#{sid}-grid", {{scale: 0.6, opacity: 0}}, {{scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.6)"}}, {start + 0.05});',
                f'tl.fromTo("#{sid}-l2", {{opacity: 0, y: 30}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + 0.3});',
            ]
        else:
            html.append(f'''<div id="{sid}-l3" class="wline final-w"><span class="kicker dark">А ДВУХСОТКАМИ?</span><b>ПОЛ<em>ТОННЫ</em></b><small>500 000 купюр ≈ 500 кг</small></div>''')
            js.append(f'tl.fromTo("#{sid}-l3", {{opacity: 0, scale: 1.5}}, {{opacity: 1, scale: 1, duration: 0.25, ease: "power4.out"}}, {start + 0.05});')

    if kind == "rule":
        html.append(f'''<div class="ink"></div><div class="center-block">
          <div id="{sid}-k" class="kicker">ПРАВИЛО 1</div>
          <h2 id="{sid}-h" class="rule-h">Никогда не трать рядом с местом, где взял.</h2></div>''')
        js.append(f'tl.fromTo("#{sid}-k", {{opacity: 0}}, {{opacity: 1, duration: 0.2}}, {start + 0.1});')
        js.append(f'tl.fromTo("#{sid}-h", {{opacity: 0, y: 20}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + 0.2});')

    if kind == "report":
        html.append(f'''<div class="paper"></div><div class="center-block dark-text">
          <div class="kicker dark">ЧЕГО ТЫ НЕ ЗНАЕШЬ</div>
          <div id="{sid}-a" class="flow-a">Крупный вклад<br><b>наличными</b></div>
          <div id="{sid}-b" class="flow-b">↓<br>Проверка:<br>откуда деньги, кто ты, зачем</div>
          <div id="{sid}-c" class="flow-b">↓<br><b>Сообщение в финразведку</b></div>
          <div id="{sid}-s" class="stamp">АВТОМАТИЧЕСКИ</div></div>''')
        for i, (k, t) in enumerate([("a", 0.2), ("b", 1.5), ("c", 3.0)]):
            js.append(f'tl.fromTo("#{sid}-{k}", {{opacity: 0, y: 20}}, {{opacity: 1, y: 0, duration: 0.3, ease: "power3.out"}}, {start + t});')
        js.append(f'tl.fromTo("#{sid}-s", {{opacity: 0, scale: 2.2, rotation: -14}}, {{opacity: 1, scale: 1, rotation: -6, duration: 0.25, ease: "power4.in"}}, {start + 3.1});')

    if kind == "plan":
        bars = "".join(f'<div class="bar" id="{sid}-b{i}"><span>500 тыс</span><small>банк {i+1}</small></div>' for i in range(4))
        html.append(f'''<div class="paper"></div><div class="center-block dark-text">
          <div class="kicker dark">ПЛАН</div>
          <div id="{sid}-t" class="plan-t">Понемногу каждый день.<br><span>Каждый раз — другой банк.</span></div>
          <div class="chart"><div id="{sid}-line" class="limit"><span>ПОРОГ ПРОВЕРКИ</span></div><div class="bars">{bars}</div></div>
          <div id="{sid}-u" class="plan-u"><em>Чуть</em> ниже черты.</div></div>''')
        js.append(f'tl.fromTo("#{sid}-t", {{opacity: 0, y: 20}}, {{opacity: 1, y: 0, duration: 0.3}}, {start + 0.1});')
        js.append(f'tl.fromTo("#{sid}-line", {{scaleX: 0}}, {{scaleX: 1, duration: 0.5, ease: "power2.out"}}, {start + 0.6});')
        for i in range(4):
            js.append(f'tl.fromTo("#{sid}-b{i}", {{scaleY: 0}}, {{scaleY: 1, duration: 0.3, ease: "back.out(1.6)"}}, {start + 0.9 + 0.35 * i});')
        js.append(f'tl.fromTo("#{sid}-u", {{opacity: 0}}, {{opacity: 1, duration: 0.3}}, {start + 2.6});')

    if kind == "deps":
        html.append(f'<div id="{sid}-chip" class="chip">ВКЛАД 2 · БАНК 2<b>500 000</b></div>')
        js.append(f'tl.fromTo("#{sid}-chip", {{opacity: 0, scale: 0.7}}, {{opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)"}}, {start + 0.6});')
    if kind == "deps2":
        html.append(f'<div id="{sid}-chip" class="chip">ВКЛАД 4 · БАНК 4<b>500 000</b></div>')
        js.append(f'tl.fromTo("#{sid}-chip", {{opacity: 0, scale: 0.7}}, {{opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)"}}, {start + 0.5});')

    if kind == "struct":
        html.append(f'''<div class="ink"></div><div class="center-block">
          <div class="kicker">У ЭТОЙ СХЕМЫ ЕСТЬ НАЗВАНИЕ</div>
          <h1 id="{sid}-h" class="big hot">ДРОБЛЕНИЕ</h1>
          <p id="{sid}-p" class="sub">Делить наличные на части,<br>чтобы обойти проверку</p>
          <div id="{sid}-st" class="stamp">БАНКИ ЭТО ЛОВЯТ</div>
          <div class="meter"><span class="lab">ПОДОЗРЕНИЕ</span><b id="{sid}-pct">0%</b><div class="track"><div id="{sid}-fill" class="fill"></div></div></div></div>''')
        js.append(f'tl.fromTo("#{sid}-h", {{opacity: 0, scale: 1.4}}, {{opacity: 1, scale: 1, duration: 0.3, ease: "power4.out"}}, {start + 0.2});')
        js.append(f'tl.fromTo("#{sid}-p", {{opacity: 0}}, {{opacity: 1, duration: 0.3}}, {start + 0.7});')
        js.append(f'tl.fromTo("#{sid}-st", {{opacity: 0, scale: 2, rotation: -12}}, {{opacity: 1, scale: 1, rotation: -5, duration: 0.25, ease: "power4.in"}}, {start + 1.5});')
        js.append(f'tl.fromTo("#{sid}-fill", {{scaleX: 0}}, {{scaleX: 0.35, duration: 1.6, ease: "power2.inOut"}}, {start + 2});')
        js.append(f'''{{ const o = {{v: 0}}; tl.to(o, {{v: 35, duration: 1.6, ease: "power2.inOut", onUpdate: () => {{ document.querySelector("#{sid}-pct").textContent = Math.round(o.v) + "%"; }} }}, {start + 2}); }}''')

    if kind == "final":
        html.append(f'''<div class="shade"></div><div class="center-block">
          <h1 id="{sid}-h" class="big q">СПРЯТАТЬ<br><span>или</span><br><em>ПОТРАТИТЬ?</em></h1>
          <p id="{sid}-p" class="sub">Пиши в комментах 👇</p>
          <div id="{sid}-cta" class="cta">{HANDLE}<small>Подпишись — часть 2 скоро</small></div></div>''')
        js.append(f'tl.fromTo("#{sid}-h", {{opacity: 0, scale: 1.3}}, {{opacity: 1, scale: 1, duration: 0.35, ease: "power4.out"}}, {start + 0.3});')
        js.append(f'tl.fromTo("#{sid}-p", {{opacity: 0}}, {{opacity: 1, duration: 0.3}}, {start + 1.0});')
        js.append(f'tl.fromTo("#{sid}-cta", {{opacity: 0, y: 30}}, {{opacity: 1, y: 0, duration: 0.35, ease: "back.out(1.6)"}}, {start + 1.6});')
    if d.get("hook"):
        html.append(f'''<div class="shade"></div><div id="{sid}-hook" class="hook"><span>ТЫ ТОЛЬКО ЧТО УКРАЛ</span><b>100 000 000</b><em>СОМОВ</em></div>''')
        js.append(f'tl.fromTo("#{sid}-hook", {{opacity: 1, scale: 1}}, {{scale: 1.04, duration: {dur}, ease: "none"}}, {start});')
    if d.get("big"):
        txt, t = d["big"]
        html.append(f'<div id="{sid}-big" class="bigchip">{txt}</div>')
        js.append(f'tl.fromTo("#{sid}-big", {{opacity: 0, scale: 2.2, rotation: -8}}, {{opacity: 1, scale: 1, rotation: -4, duration: 0.22, ease: "power4.in"}}, {start + t});')
    for t in d.get("punch", []):
        js.append(f'tl.fromTo("#{sid}-bg", {{scale: 1}}, {{scale: 1.14, duration: 0.18, ease: "power3.out"}}, {start + t});')
    for t in d.get("shake", []):
        js.append(f'tl.fromTo("#{sid}-shk", {{x: 0, y: 0}}, {{keyframes: [{{x: -18, y: 8}}, {{x: 14, y: -10}}, {{x: -8, y: 6}}, {{x: 0, y: 0}}], duration: 0.3, ease: "none"}}, {start + t});')
    if d.get("flash"):
        js.append(f'tl.fromTo("#flash", {{opacity: 0.85}}, {{opacity: 0, duration: 0.25, ease: "power2.out"}}, {start});')
    html.append("</div></div>")

import subprocess as _sp
def _dur(f):
    return float(_sp.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(ROOT/"video/assets/sfx"/(f+".mp3"))]).decode().strip())
for i, (f, t, v) in enumerate(SFX):
    html.append(f'<audio id="sfx{i}" class="clip" src="assets/sfx/{f}.mp3" data-start="{t}" data-duration="{min(_dur(f), TOTAL - t):.2f}" data-track-index="{2 + i % 2}" data-volume="{v}"></audio>')

page = f'''<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {{ --ink: #141111; --paper: #efe9df; --hot: #ff2d8a; --cream: #f6f1e8; }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: var(--ink); }}
      #root {{ position: relative; width: 100%; height: 100%; font-family: "Inter", sans-serif; color: var(--cream); }}
      .scene {{ position: absolute; inset: 0; overflow: hidden; }}
      .bg {{ position: absolute; inset: 0; }}
      .bg img {{ width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 45%; }}
      .paper {{ position: absolute; inset: 0; background: var(--paper); }}
      .ink {{ position: absolute; inset: 0; background: var(--ink); }}
      .shade {{ position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,8,12,.55), rgba(10,8,12,.35) 45%, rgba(10,8,12,.7)); }}
      .hud {{ position: absolute; top: 300px; left: 120px; right: 192px; display: flex; gap: 10px; }}
      .hud .cell {{ flex: 1; background: rgba(18,14,16,.82); border: 1px solid rgba(255,255,255,.12); border-radius: 12px; padding: 10px 14px; }}
      .lab {{ display: block; font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: .08em; opacity: .7; }}
      .val {{ display: block; font-weight: 900; font-size: 30px; white-space: nowrap; }}
      .val.hot, .hot {{ color: var(--hot); }}
      .tag {{ position: absolute; top: 400px; left: 120px; background: var(--hot); color: #fff; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 20px; padding: 6px 12px; border-radius: 6px; letter-spacing: .06em; }}
      .center-block {{ position: absolute; left: 150px; right: 300px; top: 330px; bottom: 690px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 22px; }}
      .title .center-block {{ justify-content: flex-start; top: 340px; }}
      .final .center-block {{ justify-content: flex-end; top: 700px; bottom: 680px; gap: 14px; }}
      .final .shade {{ background: linear-gradient(180deg, rgba(10,8,12,.2), rgba(10,8,12,.2) 35%, rgba(10,8,12,.85) 62%, rgba(10,8,12,.85)); }}
      .shk {{ position: absolute; inset: 0; }}
      .cutwrap {{ position: absolute; inset: 0; }}
      .cut {{ width: 100%; height: 100%; object-fit: cover; }}
      .neon {{ position: absolute; inset: 0; background: radial-gradient(ellipse at 70% 25%, rgba(255,45,170,.28), rgba(255,45,170,0) 60%); mix-blend-mode: screen; pointer-events: none; }}
      #flash {{ position: absolute; inset: 0; background: #fff; opacity: 0; z-index: 50; pointer-events: none; }}
      .hook {{ position: absolute; left: 120px; right: 192px; top: 330px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 4px; text-shadow: 0 6px 30px rgba(0,0,0,.6); }}
      .hook span {{ font-size: 46px; font-weight: 900; letter-spacing: -.01em; }}
      .hook b {{ font-size: 118px; font-weight: 900; letter-spacing: -.04em; line-height: 1; color: #fff; }}
      .hook em {{ font-style: normal; font-size: 84px; font-weight: 900; color: var(--hot); line-height: 1; }}
      .bigchip {{ position: absolute; left: 0; right: 0; margin: 0 auto; width: max-content; top: 420px; background: var(--hot); color: #fff; font-weight: 900; font-size: 120px; padding: 6px 34px; border-radius: 18px; letter-spacing: -.03em; box-shadow: 0 10px 40px rgba(0,0,0,.5); }}
      .grid.tan i {{ background: #c9a86a; }}
      #room .shade {{ background: linear-gradient(180deg, rgba(10,8,12,.75), rgba(10,8,12,.2) 45%, rgba(10,8,12,0)); }}
      .kicker {{ font-family: "JetBrains Mono", monospace; font-size: 22px; letter-spacing: .14em; color: var(--hot); }}
      .kicker.dark {{ color: #6f675d; }}
      .shk > .kicker.dark {{ position: absolute; top: 350px; left: 0; right: 0; text-align: center; }}
      .big {{ font-weight: 900; font-size: 92px; line-height: .95; letter-spacing: -.03em; text-transform: uppercase; }}
      .big em, .big.q em {{ font-style: normal; color: var(--hot); }}
      .big.q {{ font-size: 84px; }} .big.q span {{ font-size: 48px; font-weight: 700; opacity: .85; text-transform: none; }}
      .sub {{ font-size: 36px; font-weight: 700; line-height: 1.25; }}
      .rule-h {{ font-size: 62px; font-weight: 900; line-height: 1.1; }}
      .ring {{ position: absolute; left: 560px; top: 830px; width: 260px; height: 260px; border: 8px solid var(--hot); border-radius: 50%; box-shadow: 0 0 30px rgba(255,45,138,.6); }}
      .bait-label {{ position: absolute; left: 140px; top: 700px; background: var(--hot); color: #fff; font-weight: 900; font-size: 46px; padding: 10px 18px; border-radius: 8px; }}
      .bait-label small {{ display: block; font-family: "JetBrains Mono", monospace; font-size: 18px; font-weight: 700; letter-spacing: .1em; }}
      .onebill {{ position: absolute; left: 0; right: 0; top: 620px; display: flex; flex-direction: column; align-items: center; gap: 28px; color: var(--ink); font-size: 40px; font-weight: 700; }}
      .onebill b {{ width: 300px; height: 140px; background: #9cc48a; border: 5px solid #1d1d1d; border-radius: 12px; position: relative; }}
      .onebill b::after {{ content: ""; position: absolute; left: 115px; top: 35px; width: 60px; height: 60px; border: 5px solid #1d1d1d; border-radius: 50%; }}
      .grid {{ position: absolute; left: 160px; right: 160px; top: 420px; display: grid; grid-template-columns: repeat(10, 1fr); gap: 8px; transform-origin: 50% 0; }}
      .grid i {{ height: 34px; background: #9cc48a; border: 3px solid #1d1d1d; border-radius: 5px; }}
      .wline {{ position: absolute; left: 150px; right: 300px; top: 900px; text-align: center; color: var(--ink); display: flex; flex-direction: column; gap: 6px; }}
      .wline span {{ font-size: 40px; font-weight: 700; }} .wline strong {{ font-size: 52px; font-weight: 900; }}
      .wline em {{ font-style: normal; font-size: 150px; font-weight: 900; letter-spacing: -.04em; }}
      .final-w {{ top: 560px; }} .final-w b {{ font-size: 170px; font-weight: 900; line-height: .95; letter-spacing: -.04em; }}
      .final-w b em {{ font-size: 170px; color: var(--hot); display: block; }} .final-w small {{ font-size: 32px; font-weight: 700; color: #6f675d; }}
      .dark-text {{ color: var(--ink); }}
      .flow-a {{ font-size: 64px; font-weight: 700; line-height: 1.05; }} .flow-a b {{ font-size: 84px; font-weight: 900; }}
      .flow-b {{ font-size: 44px; font-weight: 700; line-height: 1.2; }}
      .stamp {{ border: 6px solid var(--hot); color: var(--hot); font-weight: 900; font-size: 46px; padding: 6px 20px; border-radius: 10px; }}
      .plan-t {{ font-size: 56px; font-weight: 900; line-height: 1.1; }} .plan-t span {{ color: #7a7268; }}
      .chart {{ position: relative; width: 600px; height: 340px; }}
      .limit {{ position: absolute; left: 0; right: 0; top: 20px; border-top: 4px dashed var(--hot); transform-origin: 0 50%; }}
      .limit span {{ position: absolute; right: 0; top: -34px; font-family: "JetBrains Mono", monospace; font-size: 18px; color: var(--hot); letter-spacing: .1em; }}
      .bars {{ position: absolute; left: 0; right: 0; bottom: 0; top: 50px; display: flex; gap: 18px; align-items: flex-end; }}
      .bar {{ flex: 1; height: 100%; background: var(--ink); color: #fff; border-radius: 6px; transform-origin: 50% 100%; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 14px 0; }}
      .bar span {{ font-weight: 900; font-size: 28px; }} .bar small {{ font-size: 24px; opacity: .7; }}
      .plan-u {{ font-size: 54px; font-weight: 900; }} .plan-u em {{ font-style: normal; color: var(--hot); }}
      .chip {{ position: absolute; left: 0; right: 0; margin: 0 auto; width: 460px; top: 820px; background: var(--cream); color: var(--ink); text-align: center; border-radius: 14px; padding: 12px; font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: .08em; }}
      .chip b {{ display: block; font-family: "Inter", sans-serif; font-size: 72px; font-weight: 900; letter-spacing: -.02em; }}
      .meter {{ width: 600px; text-align: left; }} .meter b {{ display: block; font-size: 64px; font-weight: 900; color: var(--hot); }}
      .track {{ height: 12px; background: rgba(255,255,255,.15); border-radius: 6px; overflow: hidden; }}
      .fill {{ height: 100%; background: var(--hot); transform-origin: 0 50%; }}
      .cta {{ background: var(--hot); color: #fff; font-weight: 900; font-size: 54px; padding: 14px 30px; border-radius: 16px; }}
      .cta small {{ display: block; font-size: 26px; font-weight: 700; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1080" data-height="1920">
      {"".join(html)}
      <div id="flash" data-layout-allow-occlusion data-layout-ignore></div>
    </div>
    <script>
      const fmt = (n) => Math.round(n).toLocaleString("ru-RU").replace(/\\s/g, "\\u202f");
      const tl = gsap.timeline({{ paused: true }});
      tl.set("#flash", {{opacity: 0}}, 0);
      {chr(10).join("      " + l for l in js if "tl.call" not in l)}
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
'''
OUT.write_text(page)
print("wrote", OUT, "duration", TOTAL)
