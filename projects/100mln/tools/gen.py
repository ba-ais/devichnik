#!/usr/bin/env python3
"""Generate an image with Gemini. Key is read from the file in $GEMINI_KEY_FILE.
Usage: gen.py OUT.png "prompt" [ref1.jpg ref2.jpg ...] [--aspect 9:16] [--model NAME]"""
import argparse, base64, json, mimetypes, os, subprocess, sys, tempfile, urllib.request

p = argparse.ArgumentParser()
p.add_argument("out"); p.add_argument("prompt"); p.add_argument("refs", nargs="*")
p.add_argument("--aspect", default="9:16"); p.add_argument("--model", default="gemini-3-pro-image")
a = p.parse_args()
key = open(os.environ["GEMINI_KEY_FILE"]).read().strip()

parts = []
for r in a.refs:
    # downscale reference to keep the request small
    tmp = tempfile.mktemp(suffix=".jpg")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", r, "-vf", "scale='min(1024,iw)':-2", "-q:v", "3", tmp], check=True)
    parts.append({"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(open(tmp, "rb").read()).decode()}})
parts.append({"text": a.prompt})
body = {"contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": a.aspect}}}
req = urllib.request.Request(
    f"https://generativelanguage.googleapis.com/v1beta/models/{a.model}:generateContent",
    data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
try:
    d = json.load(urllib.request.urlopen(req, timeout=300))
except urllib.error.HTTPError as e:
    sys.exit(f"HTTP {e.code}: {e.read().decode()[:800]}")
for c in d.get("candidates", []):
    for part in c.get("content", {}).get("parts", []):
        if "inlineData" in part:
            open(a.out, "wb").write(base64.b64decode(part["inlineData"]["data"]))
            print("saved", a.out); sys.exit(0)
sys.exit("no image: " + json.dumps(d)[:800])
