import json,sys,base64,subprocess,requests,numpy as np
S='/tmp/claude-0/s/591033754833/scratchpad/v2'
units=json.load(open(f'{S}/work/script.json'))
VOICE='Bh9UAT9q8DXHyT4conoC'
only=set(map(int,sys.argv[1:])) if len(sys.argv)>1 else None
def span(p):
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout,np.int16).astype(float)
  fr=x[:len(x)//160*160].reshape(-1,160); db=20*np.log10(np.sqrt((fr**2).mean(1))+1e-9)-90.3
  on=np.where(db>-40)[0]; return on[0]/100,(on[-1]+1)/100
for i,(g,a,b,t) in enumerate(units):
    if only is not None and i not in only: continue
    r=requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128',
        headers={'xi-api-key':'dummy'},
        json={'text':'[fast-paced] '+t,'model_id':'eleven_v3','language_code':'ky','voice_settings':{'stability':0.5,'similarity_boost':0.8}},timeout=120)
    if r.status_code!=200: print(i,r.status_code,r.text[:300]); continue
    d=r.json(); p=f'{S}/tts/u{i:02d}.mp3'
    open(p,'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d['alignment'],open(f'{S}/tts/u{i:02d}.json','w'),ensure_ascii=False)
    s,e=span(p)
    print(i,f'win={b-a:.2f} speech={e-s:.2f} r={(e-s)/(b-a):.2f}',t,flush=True)
