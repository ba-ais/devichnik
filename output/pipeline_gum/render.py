import json, subprocess, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
D='/tmp/claude-0/s/591033754833/scratchpad/v5/'
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/user/devichnik/output/gum_kyrgyz.mp4'
W,H,FPS,N=720,1280,24,643
font=ImageFont.truetype('/tmp/claude-0/s/591033754833/scratchpad/fonts/Montserrat-VF.ttf',50); font.set_variation_by_name('ExtraBold')
SW=5; MAXW=640; LH=60; BASE=1040; YEL=(255,214,10); WHITE=(255,255,255)
words=json.load(open(D+'work/words_ky.json'))
# sentences -> chunks (<=2 lines)
def tw(t): return font.getlength(t)
sents=[];cur=[]
for w in words:
    cur.append(w)
    if len(w)>3 and w[3]=='EOS': sents.append(cur);cur=[]
if cur: sents.append(cur)
chunks=[]
for s in sents:
    lines=[];line=[]
    for w in s:
        t=' '.join(x[2] for x in line+[w])
        if line and tw(t)>MAXW: lines.append(line);line=[w]
        else: line.append(w)
    lines.append(line)
    nc=(len(lines)+1)//2
    tot=sum(tw(w[2]+' ') for w in s); acc=0; grp=[[] for _ in range(nc)]
    for w in s:
        k=min(nc-1,int(acc/tot*nc)); grp[k].append(w); acc+=tw(w[2]+' ')
    for g in grp:
        if g: chunks.append([g[:len(g)//2] or g, g[len(g)//2:]] if len(g)>1 else [g])
# rebalance 2-line chunks by pixel width
def bal(ch):
    ws=[w for l in ch for w in l]
    if len(ch)<2: return ch
    best=None
    for k in range(1,len(ws)):
        a=tw(' '.join(x[2] for x in ws[:k]));b=tw(' '.join(x[2] for x in ws[k:]))
        if max(a,b)<=MAXW and (best is None or max(a,b)<best[0]): best=(max(a,b),k)
    return [ws[:best[1]],ws[best[1]:]] if best else ch
chunks=[bal(c) for c in chunks]
spans=[]
for i,c in enumerate(chunks):
    st=c[0][0][0]-0.08; en=c[-1][-1][1]+0.25
    if i+1<len(chunks): en=min(en,chunks[i+1][0][0][0]-0.08)
    spans.append((st,en))
def sprite(ch,t):
    img=Image.new('RGBA',(W,LH*len(ch)+40),(0,0,0,0)); d=ImageDraw.Draw(img)
    for li,l in enumerate(ch):
        text=' '.join(w[2] for w in l); x=(W-tw(text))/2; y=20+li*LH
        for w in l:
            col=YEL if w[0]-0.02<=t<w[1]+0.04 else WHITE
            d.text((x,y),w[2],font=font,fill=col,stroke_width=SW,stroke_fill=(0,0,0))
            x+=tw(w[2]+' ')
    sh=Image.new('RGBA',img.size,(0,0,0,0)); sh.putalpha(img.split()[3].point(lambda a:int(a*0.55)))
    sh=sh.filter(ImageFilter.GaussianBlur(6))
    base=Image.new('RGBA',img.size,(0,0,0,0)); base.alpha_composite(sh,(0,4)); base.alpha_composite(img)
    return base
def enhance(f):
    b=cv2.GaussianBlur(f,(0,0),1.6); f=cv2.addWeighted(f,1.55,b,-0.55,0)
    f=f.astype(np.float32); f=(f-128)*1.05+128+2
    hsv=cv2.cvtColor(np.clip(f,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[...,1]=np.clip(hsv[...,1]*1.10,0,255)
    return cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2BGR)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i',D+'work/mix.wav',
 '-map','0:v','-map','1:a','-c:v','libx264','-crf','17','-preset','slow','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
for n in range(N):
    t=n/FPS; fr=enhance(cv2.imread(D+f'frames/raw/{n+1:05d}.png'))
    for i,(st,en) in enumerate(spans):
        if st<=t<en:
            sp=sprite(chunks[i],t); age=t-st; left=en-t
            s=min(1,0.85+0.15*age/0.12) if age<0.12 else 1.0
            a=min(1,age/0.08,left/0.1)
            if s!=1: sp=sp.resize((int(sp.width*s),int(sp.height*s)),Image.LANCZOS)
            y0=int(BASE-sp.height/2+ (1-s)*20); x0=(W-sp.width)//2
            arr=np.array(sp).astype(np.float32); al=arr[...,3:]/255*a
            h_,w_=arr.shape[:2]; reg=fr[y0:y0+h_,x0:x0+w_].astype(np.float32)
            fr[y0:y0+h_,x0:x0+w_]=(reg*(1-al)+arr[...,2::-1][...,:3]*al).astype(np.uint8)
    p.stdin.write(fr.tobytes())
p.stdin.close(); p.wait()
for c,(st,en) in zip(chunks,spans): print(f'{st:5.2f}-{en:5.2f}',' / '.join(' '.join(w[2] for w in l) for l in c))
