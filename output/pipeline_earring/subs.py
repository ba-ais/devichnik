import json,re,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
S='/tmp/claude-0/s/591033754833/scratchpad/v4'
FPS=30; END=44.0
FONT='/tmp/claude-0/s/591033754833/scratchpad/fonts/Montserrat-VF.ttf'
SIZE=44; XS=0.88; BASE1=983; LH=51; MAXL=19
BOX=(5,177,249); BTXT=(28,24,22)
KEY=['сөйкөңдү','өчүр','жарык','көлөкөсү','фонарикти','жылдыр','капталдан','буурчактан','эсе','ээрчи','табылды','криминалисттер','издерди','ушинтип','шагылга','иштебейт','таштын','экинчи','секунд','өлчөмүн','кайра','текшербей','үлгүнү','миңдеген','дароо','албагын']
_f=ImageFont.truetype(FONT,SIZE); _f.set_variation_by_name(b'SemiBold')
def clean(t): return re.sub(r'[«»—–]','',t)
def chunks():
    W=json.load(open(f'{S}/work/words_ky.json'))
    units=json.load(open(f'{S}/work/script.json'))
    ws=[dict(s=w[0],e=w[1],t=clean(w[2]),eos=len(w)>3) for w in W if clean(w[2]).strip()]
    # group per unit by EOS markers
    groups=[];cur=[]
    for w in ws:
        cur.append(w)
        if w['eos']: groups.append(cur); cur=[]
    if cur: groups.append(cur)
    ch=[]
    for g in groups:
        import itertools
        def lw(l): return sum(_f.getlength(x['t']) for x in l)*XS+_f.getlength(' ')*XS*(len(l)-1)+16
        lines=None
        for n in range(1,len(g)+1):
            best=None
            for cuts in itertools.combinations(range(1,len(g)),n-1):
                ls=[g[a:b] for a,b in zip((0,)+cuts,cuts+(len(g),))]
                m=max(lw(l) for l in ls)
                if m<=465 and (best is None or m<best[0]): best=(m,ls)
            if best: lines=best[1]; break
        if lines is None: lines=[[w] for w in g]
        for k in range(0,len(lines),2): ch.append(lines[k:k+2])
    out=[]
    for k,c in enumerate(ch):
        words=[w for l in c for w in l]
        hl=None
        for w in words:
            if re.sub(r'[^\w]','',w['t']).lower() in KEY: hl=w; break
        out.append(dict(lines=c,s=words[0]['s'],e=words[-1]['e'],hl=hl))
    for k,c in enumerate(out):
        nxt=out[k+1]['s'] if k+1<len(out) else END
        c['de']=min(nxt-0.02,c['e']+0.6) if k+1<len(out) else min(END,c['e']+1.0)
    return out
def word_img(t,hl):
    l,tp,r,b=_f.getbbox(t,anchor='ls'); pad=14
    w=int((r-l)+2*pad); h=int(b-tp+2*pad)
    ox,oy=pad-l,pad-tp
    a=Image.new('L',(w,h),0); ImageDraw.Draw(a).text((ox,oy),t,font=_f,anchor='ls',fill=255)
    a=np.array(a,np.float32)/255
    col=np.zeros((h,w,3),np.float32); A=np.zeros((h,w),np.float32)
    if hl:
        bx0,bx1=pad-8,w-pad+8; by0,by1=int(oy-SIZE*0.80),int(oy+SIZE*0.36)
        box=Image.new('L',(w,h),0); ImageDraw.Draw(box).rounded_rectangle((bx0,by0,bx1,by1),radius=5,fill=255)
        bb=np.array(box,np.float32)/255
        col+=np.array(BOX,np.float32)*bb[...,None]; A=bb.copy()
        col=col*(1-a[...,None])+np.array(BTXT,np.float32)*a[...,None]; A=np.maximum(A,a)
    else:
        sh=np.zeros_like(a); sh[2:,1:]=a[:-2,:-1]; sh=cv2.GaussianBlur(sh,(0,0),2.2)*0.55
        col=np.zeros((h,w,3),np.float32)*sh[...,None]; A=sh
        col=col*(1-a[...,None])+255*a[...,None]; A=np.maximum(A,a)
    nw=int(round(w*XS))
    col=cv2.resize(col,(nw,h),interpolation=cv2.INTER_AREA); A=cv2.resize(A,(nw,h),interpolation=cv2.INTER_AREA)
    return col,A,ox*XS,oy,(r-l)*XS
def blit(frame,col,a,x0,y0,op):
    h,w=a.shape; x0=int(round(x0)); y0=int(round(y0))
    X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(720,x0+w),min(1280,y0+h)
    aa=a[Y0-y0:Y1-y0,X0-x0:X1-x0,None]*op; cc=col[Y0-y0:Y1-y0,X0-x0:X1-x0]*op
    reg=frame[Y0:Y1,X0:X1].astype(np.float32)
    frame[Y0:Y1,X0:X1]=np.clip(reg*(1-aa)+cc,0,255).astype(np.uint8)
SP=_f.getlength(' ')*XS
class Subs:
    def __init__(self): self.ch=chunks(); self.cache={}
    def wi(self,t,hl):
        k=(t,hl)
        if k not in self.cache: self.cache[k]=word_img(t,hl)
        return self.cache[k]
    def apply(self,i,frame):
        ts=i/FPS
        for c in self.ch:
            if c['s']-0.03<=ts<c['de']:
                fo=min(1.0,(c['de']-ts)*FPS/3.0)
                for li,ln in enumerate(c['lines']):
                    imgs=[self.wi(w['t'],w is c['hl']) for w in ln]
                    tw=sum(x[4] for x in imgs)+SP*(len(imgs)-1)+(16 if any(w is c['hl'] for w in ln) else 0)
                    x=360-tw/2; base=BASE1+li*LH
                    for w,(col,a,ox,oy,adv) in zip(ln,imgs):
                        ishl=w is c['hl']
                        if ishl: x+=8
                        fi=min(1.0,max(0.0,(ts-w['s']+0.03)*FPS/3.0))
                        if fi>0: blit(frame,col,a,x-ox,base-oy,fi*fo)
                        x+=adv+SP+(8 if ishl else 0)
                break
        return frame
if __name__=='__main__':
    for c in Subs().ch:
        print(f"{c['s']:.2f}-{c['de']:.2f} | "+' / '.join(' '.join(w['t'] for w in l) for l in c['lines'])+(f"   [{c['hl']['t']}]" if c['hl'] else ''))
