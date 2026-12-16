# Places VO blocks on the reference timeline, computes per-chunk subtitle timings and shot cuts.
import json, sys, subprocess, re
scr=json.load(open(sys.argv[1])); vo=sys.argv[2]; out=sys.argv[3]
REF_SHOTS=json.load(open(sys.argv[4]))
def speech_len(f):
    o=subprocess.run(['ffmpeg','-i',f,'-af','areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse','-f','null','-'],capture_output=True,text=True).stderr
    t=re.findall(r'time=(\d+):(\d+):([\d.]+)',o)[-1]; return int(t[0])*3600+int(t[1])*60+float(t[2])
B=scr['blocks']; cur=0.0; place=[]
for i,b in enumerate(B):
    L=speech_len(f"{vo}/{b['id']}.mp3")
    nxt=B[i+1]['start'] if i+1<len(B) else None
    start=b['start'] if i==0 else max(b['start'],cur+0.10)
    if nxt is not None and start+L>nxt+0.15:      # too long: start earlier (max 0.45s) then speed up (max 1.10)
        start=max(cur+0.10,b['start']-0.45, nxt+0.15-L)
    k=1.0
    if nxt is not None and start+L>nxt+0.15: k=min(1.10,L/(nxt+0.15-start))
    if b['id'] in('I','J'): k=1.06
    place.append(dict(id=b['id'],start=round(start,3),tempo=round(k,3),dur=round(L/k,3))); cur=start+L/k
    print(b['id'],'ref',b['start'],'->',round(start,2),'end',round(cur,2),'tempo',round(k,3))
# subtitles
subs=[]
for b,p in zip(B,place):
    a=json.load(open(f"{vo}/{b['id']}.align.json")); chars=a['characters']; st=a['character_start_times_seconds']
    txt=''.join(chars); pos=0
    for ch in b['subs']:
        j=txt.find(ch.split()[0],pos) if txt.find(ch,pos)<0 else txt.find(ch,pos)
        if j<0: j=txt.lower().find(ch.lower().split()[0],pos)
        assert j>=0,(b['id'],ch)
        subs.append(dict(text=ch,start=round(p['start']+st[j]/p['tempo'],3))); pos=j+1
for i in range(len(subs)-1): subs[i]['end']=subs[i+1]['start']
end_total=round(cur+1.6,2); subs[-1]['end']=end_total
# shots: map ref shot times linearly inside each ref block span to new span
refb=[(b['start'],B[i+1]['start'] if i+1<len(B) else b['end']) for i,b in enumerate(B)]
newb=[(p['start'] if i else 0.0, place[i+1]['start'] if i+1<len(place) else end_total) for i,p in enumerate(place)]
def mapt(t):
    for (rs,re_),(ns,ne) in zip(refb,newb):
        if rs<=t<=re_+1e-6: return ns+(t-rs)*(ne-ns)/(re_-rs)
    return t
shots=[]
for s in REF_SHOTS:
    shots.append(dict(s, start=round(mapt(s['ref'][0]),2), end=round(mapt(s['ref'][1]),2)))
shots[-1]['end']=end_total
json.dump(dict(total=end_total,vo=place,subs=subs,shots=shots),open(out,'w'),ensure_ascii=False,indent=1)
print('total',end_total,'subs',len(subs))
