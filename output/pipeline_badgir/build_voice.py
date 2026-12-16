import json,subprocess,numpy as np,re
S='/tmp/claude-0/s/591033754833/scratchpad/v2'
units=json.load(open(f'{S}/work/script.json'))
SR=44100; END=43.53; MAXT=1.35; GAP=0.05
def load(p):
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout,np.float32)
  return x
def span(x):
  h=441; fr=x[:len(x)//h*h].reshape(-1,h); db=20*np.log10(np.sqrt((fr**2).mean(1))+1e-9)
  on=np.where(db>-40)[0]; return on[0]*h/SR,(on[-1]+1)*h/SR
track=np.zeros(int((END+1)*SR),np.float32); words=[]; prev_end=0; rep=[]
for i,(g,a,b,t) in enumerate(units):
  x=load(f'{S}/tts/u{i:02d}.mp3'); s,e=span(x); rs,re_=s,e; s=max(0,s-0.02); e=min(len(x)/SR,e+0.04)
  seg=x[int(s*SR):int(e*SR)]; L=len(seg)/SR
  nxt=units[i+1][1] if i+1<len(units) else END
  st=a if i==0 else max(a,prev_end+GAP)
  avail=nxt-st-GAP
  tempo=min(MAXT,max(1.0,L/avail))
  if tempo>1.001:
    seg=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'rubberband=tempo={tempo:.4f}:transients=smooth:formant=preserved','-f','f32le','-'],input=seg.tobytes(),capture_output=True).stdout,np.float32)
  n=len(seg)
  i0=int(st*SR); track[i0:i0+n]+=seg[:len(track)-i0]
  prev_end=st+n/SR
  rep.append((i,a,st,prev_end,nxt,tempo))
  # words from alignment
  al=json.load(open(f'{S}/tts/u{i:02d}.json'))
  ch=al['characters'];cs=al['character_start_times_seconds'];ce=al['character_end_times_seconds']
  txt=''.join(ch); k0=txt.index(']')+1
  a0=cs[k0+1]; a1=ce[-1]
  R=lambda v: rs+(v-a0)*(re_-rs)/(a1-a0)
  cur='';ws=None;we=None
  for k in range(k0,len(ch)):
    c=ch[k]
    if c.isspace():
      if cur: words.append([ws,we,cur]); cur=''
      continue
    if not cur: ws=st+(R(cs[k])-s)/tempo
    cur+=c; we=st+(R(ce[k])-s)/tempo
  if cur: words.append([ws,we,cur])
  ratio=(re_-rs)/(a1-a0)
  if not (0.8<=ratio<=1.15):
    # alignment unreliable: spread this unit's words by vowel count over the real speech span
    k=len(words)-1
    while k>0 and len(words[k-1])==3 and words[k-1][0]>=st-1e-6: k-=1
    seg_words=words[k:]
    V='аеёиоуыэюяөүАЕЁИОУЫЭЮЯӨҮ'
    wts=[max(1,sum(c in V for c in w[2]))+0.3 for w in seg_words]
    t0=st+(rs-s)/tempo; t1=st+(re_-s)/tempo; tot=sum(wts); acc=t0
    for w,wt in zip(seg_words,wts):
      d=(t1-t0)*wt/tot; w[0]=acc; w[1]=acc+d*0.92; acc+=d
    print('  unit',i,'ratio',round(ratio,2),'-> vowel-proportional timing')
  words[-1].append('EOS')
for r in rep: print('u%02d target=%.2f start=%.2f end=%.2f next=%.2f drift=%+.2f tempo=%.2f'%(r[0],r[1],r[2],r[3],r[4],r[2]-r[1],r[5]))
track=track[:int(END*SR)]
pk=np.abs(track).max(); print('peak',pk)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','pcm_f32le',f'{S}/work/voice_ky.wav'],input=track.tobytes())
json.dump(words,open(f'{S}/work/words_ky.json','w'),ensure_ascii=False)
