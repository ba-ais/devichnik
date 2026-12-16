import json, sys, base64, subprocess, os, urllib.request
cfg=json.load(open(sys.argv[1])); out=sys.argv[2]
B=cfg['blocks']
for i,b in enumerate(B):
    body={"text":b['text'],"model_id":cfg['model_id'],"language_code":cfg['language_code'],
          "voice_settings":{"stability":0.4,"similarity_boost":0.8,"style":0.3,"use_speaker_boost":True,"speed":cfg.get("speed",1.0)}}
    if i>0: body["previous_text"]=B[i-1]['text']
    if i<len(B)-1: body["next_text"]=B[i+1]['text']
    req=urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}/with-timestamps?output_format=mp3_44100_128",
        data=json.dumps(body).encode(),headers={"xi-api-key":"dummy","Content-Type":"application/json"})
    try:
        r=json.load(urllib.request.urlopen(req,timeout=120))
    except urllib.error.HTTPError as e:
        print(b['id'],e.code,e.read()[:400]); sys.exit(1)
    open(f"{out}/{b['id']}.mp3","wb").write(base64.b64decode(r['audio_base64']))
    json.dump(r.get('alignment') or r.get('normalized_alignment'),open(f"{out}/{b['id']}.align.json","w"),ensure_ascii=False)
    dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f"{out}/{b['id']}.mp3"],capture_output=True,text=True).stdout)
    print(b['id'],f"slot={b['end']-b['start']:.2f}s audio={dur:.2f}s")
