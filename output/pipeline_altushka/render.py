import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v3/work')
import cv2,numpy as np,json,re
from PIL import Image,ImageDraw,ImageFont
from elements import EL
S='/tmp/claude-0/s/591033754833/scratchpad/v3'
FPS=30
RUBIK='/tmp/claude-0/s/591033754833/scratchpad/fonts/Rubik-VF.ttf'
INTER='/usr/share/fonts/opentype/inter/Inter-Bold.otf'
WHITE=(255,255,255); YEL=(69,207,245); GRN=(100,243,130)
DARK=(18,18,18); YDARK=(0,17,37); GDARK=(0,61,0)
_fc={}
def font(path,size,var=None):
    k=(path,size,var)
    if k not in _fc:
        f=ImageFont.truetype(path,size)
        if var: f.set_variation_by_name(var)
        _fc[k]=f
    return _fc[k]

def ink(path,var,size,txt):
    f=font(path,size,var); return f.getbbox(txt,anchor='ls')  # l,t,r,b relative to baseline-left

def sprite(segs,path,var,size,stroke,scol,shadow=0,squeeze=1.0):
    """segs=[(text,colorBGR)]; returns color(float BGR premult), alpha, (ox,oy)= position of baseline-left origin inside sprite"""
    f=font(path,size,var); txt=''.join(s for s,_ in segs)
    l,t,r,b=f.getbbox(txt,anchor='ls',stroke_width=stroke)
    pad=4+shadow; w=r-l+2*pad; h=b-t+2*pad+shadow; ox,oy=pad-l,pad-t
    def layer(fill_only,seg_idx=None,sw=0):
        im=Image.new('L',(w,h),0); d=ImageDraw.Draw(im); x=ox
        for k,(s,_) in enumerate(segs):
            if seg_idx is None or seg_idx==k:
                d.text((x,oy),s,font=f,anchor='ls',fill=255,stroke_width=sw,stroke_fill=255)
            x+=f.getlength(s)
        return np.array(im,np.float32)/255
    st=layer(None,None,stroke) if stroke>0 else layer(None)
    col=np.zeros((h,w,3),np.float32); a=np.zeros((h,w),np.float32)
    if shadow:
        sh=np.zeros_like(st); sh[shadow:,:]=st[:-shadow,:]; sh=cv2.GaussianBlur(sh,(0,0),1.0)*0.55
        col+=np.array(scol,np.float32)*sh[...,None]; a=sh.copy()
    if stroke>0:
        col=col*(1-st[...,None])+np.array(scol,np.float32)*st[...,None]; a=np.maximum(a,st)
    for k,(s,c) in enumerate(segs):
        fi=layer(None,k)
        col=col*(1-fi[...,None])+np.array(c,np.float32)*fi[...,None]; a=np.maximum(a,fi)
    if squeeze!=1.0:
        nw=max(1,int(round(w*squeeze)))
        col=cv2.resize(col,(nw,h),interpolation=cv2.INTER_AREA); a=cv2.resize(a,(nw,h),interpolation=cv2.INTER_AREA); ox=ox*squeeze
    return col,a,(ox,oy)

def blit(frame,col,a,x0,y0,opacity=1.0):
    h,w=a.shape; x0=int(round(x0)); y0=int(round(y0))
    X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(frame.shape[1],x0+w),min(frame.shape[0],y0+h)
    if X1<=X0 or Y1<=Y0: return
    aa=a[Y0-y0:Y1-y0,X0-x0:X1-x0,None]*opacity; cc=col[Y0-y0:Y1-y0,X0-x0:X1-x0]*opacity
    reg=frame[Y0:Y1,X0:X1].astype(np.float32)
    frame[Y0:Y1,X0:X1]=np.clip(reg*(1-aa)+cc,0,255).astype(np.uint8)

# ---------------- overlays ----------------
STYLE={
 'alt':  dict(segs=[('АЛЬТУШКА',(250,250,250))], sc=DARK, maxw=420),
 'save': dict(segs=[('ПАЦАНДЫ СИЛЕР КУТКАРАСЫҢАР',YEL)], sc=YDARK, maxw=680),
 'pillA':dict(segs=[('ПАЦАНДАР:',WHITE)], sc=DARK, maxw='det'),
 'pillB':dict(segs=[('ПАЦАНДАР:',WHITE)], sc=DARK, maxw='det'),
 'send': dict(segs=[('ДОСУҢА ЖӨНӨТ',(232,255,232))], sc=None, maxw=196),
 'subs': dict(segs=[('ЖАЗЫЛУУ',(240,236,255))], sc=None, maxw=140),
 'plus2':dict(segs=[('+2 ПАЦАН',GRN)], sc=GDARK, maxw=560),
 'plus4':dict(segs=[('+4 ПАЦАН',GRN)], sc=GDARK, maxw=560),
 'plus10':dict(segs=[('+10 ПАЦАН',GRN)], sc=GDARK, maxw=560),
 'podz': dict(segs=[('АЛЬТУШКА ПОДЪЕЗДДЕ',(252,250,250))], sc=DARK, maxw=640),
 'time': dict(segs=[('УБАКЫТ БАШТАЛДЫ!',YEL)], sc=YDARK, maxw=680),
 'goal': dict(segs=[('МАКСАТ: ',WHITE),('10 000',YEL)], sc=DARK, maxw=238),
 'hope': dict(segs=[('ПАЦАН СИЛЕРГЕ ҮМҮТ АРТАТ',YEL)], sc=YDARK, maxw=680),
}
STATIC={'alt','save','send','subs','podz','time','goal','hope'}
det=json.load(open(f'{S}/work/det.json'))
ELD={e['n']:e for e in EL}
def rep(n):
    ks=sorted(map(int,det[n])); return det[n][str(ks[len(ks)//2])]
def smooth_box(n,i):
    ks=[k for k in range(i-2,i+3) if str(k) in det[n]]
    arr=np.array([det[n][str(k)] for k in ks]); return np.median(arr,0)
ALT_FADE=[0.3,0.45,0.6,0.72,0.84,0.94]
def overlay(i,frame):
    for n,e in ELD.items():
        if not (e['f0']<=i<=e['f1']) or not det[n]: continue
        first=min(map(int,det[n]))
        if n in STATIC:
            if i<first and n!='alt': continue
            bb=np.array(rep(n),float)
        else:
            if str(i) not in det[n]:
                if n.startswith('plus') or i<first: continue
            bb=smooth_box(n,i) if str(i) in det[n] else np.array(det[n][str(min(map(int,det[n]),key=lambda k:abs(k-i)))],float)
        x0,y0,x1,y1=bb; dw=x1-x0; dh=y1-y0
        st=STYLE[n]; small=e.get('small')
        var='Bold' if small else 'ExtraBold'
        ru=e['ru']
        l,t,r,b=ink(RUBIK,var,100,ru)
        size=max(8,int(round(100*dw/(r-l)))) if small else max(8,int(round(100*dh/(b-t))))
        # ru ink vertical offset -> baseline
        l2,t2,r2,b2=ink(RUBIK,var,size,ru)
        base=(y0+y1)/2-(t2+b2)/2 if small else y0-t2
        kyt=''.join(s for s,_ in st['segs'])
        kl,kt,kr,kb=ink(RUBIK,var,size,kyt)
        kw=kr-kl
        maxw=dw*1.10 if st['maxw']=='det' else st['maxw']
        sq=1.0
        if kw>maxw:
            sq=maxw/kw
            if sq<0.86:  # shrink size too
                f2=np.sqrt(sq/0.86) if sq<0.86 else 1
                size=int(size*f2); kl,kt,kr,kb=ink(RUBIK,var,size,kyt); kw=kr-kl
                base=y0+dh/2+(kb+kt)/2*-1  # center vertically
                base=(y0+y1)/2-(kt+kb)/2
                sq=min(1.0,maxw/kw)
        stroke=0 if st['sc'] is None else max(2,int(round(0.11*size)))
        shadow=0 if st['sc'] is None else max(1,int(round(0.05*size)))
        col,a,(ox,oy)=sprite(st['segs'],RUBIK,var,size,stroke,st['sc'] or (0,0,0),shadow,sq)
        cx=(x0+x1)/2
        inkcx=(kl+kr)/2*sq
        bx=cx-inkcx
        if e.get('pill') and n!='goal': bx=x1-kr*sq
        op=ALT_FADE[i] if (n=='alt' and i<len(ALT_FADE)) else 1.0
        blit(frame,col,a,bx-ox,base-oy,op)
    return frame

# ---------------- subtitles ----------------
SUB_SIZE=54; SUB_MAXW=590; SUB_CY=1012; SUB_STROKE=4; SUB_END=922
def chunks():
    W=json.load(open(f'{S}/work/words_ky.json'))
    ws=[]
    for w in W:
        t=w[2].replace('«','').replace('»','')
        if not t.strip('—–-'):
            if ws: ws[-1]['brk']=True
            continue
        ws.append(dict(s=w[0],e=w[1],t=t,brk=len(w)>3 or bool(re.search(r'[,.!?]$',t))))
    phrases=[];cur=[]
    for w in ws:
        cur.append(w)
        if w['brk']: phrases.append(cur); cur=[]
    if cur: phrases.append(cur)
    ch=[]
    def ok(g): return len(g)<=3 and len(' '.join(x['t'] for x in g))<=18
    for ph in phrases:
        n=1
        while True:
            # balanced split into n groups by char length
            best=None
            import itertools
            for cuts in itertools.combinations(range(1,len(ph)),n-1):
                gs=[ph[a:b] for a,b in zip((0,)+cuts,cuts+(len(ph),))]
                if all(ok(g) for g in gs):
                    sc=max(len(' '.join(x['t'] for x in g)) for g in gs)
                    if best is None or sc<best[0]: best=(sc,gs)
            if best or n>=len(ph): break
            n+=1
        gs=best[1] if best else [[w] for w in ph]
        for g in gs: ch.append(dict(s=g[0]['s'],e=g[-1]['e'],t=' '.join(x['t'] for x in g),w=g))
    for k,c in enumerate(ch):
        nxt=ch[k+1]['s'] if k+1<len(ch) else 99
        c['de']=nxt if nxt-c['e']<0.7 else c['e']+0.35
    return ch
class Subs:
    def __init__(self):
        self.ch=[c for c in chunks() if c['s']<30.5]; self.cache={}
    def spr(self,c,hl):
        k=(c['t'],hl)
        if k in self.cache: return self.cache[k]
        words=[re.sub(r'[,.!?]','',w['t']).upper() for w in c['w']]
        segs=[]
        for j,w in enumerate(words):
            segs.append((w,YEL if j==hl else WHITE))
            if j<len(words)-1: segs.append((' ',WHITE))
        segs=[s for s in segs if s[0]]
        txt=''.join(s for s,_ in segs)
        size=SUB_SIZE; l,t,r,b=ink(INTER,None,size,txt)
        if r-l>SUB_MAXW: size=int(size*SUB_MAXW/(r-l)); l,t,r,b=ink(INTER,None,size,'X'+txt)
        col,a,(ox,oy)=sprite(segs,INTER,None,size,SUB_STROKE,(10,10,10),2)
        # center: horizontally by ink, vertically by cap height
        cl,ct,cr,cb=ink(INTER,None,size,'Н')
        res=(col,a,ox,oy,(l+r)/2 if False else None,ct)
        f=font(INTER,size); L,T,R,B=f.getbbox(txt,anchor='ls')
        res=(col,a,ox,oy,(L+R)/2,ct)
        self.cache[k]=res; return res
    def apply(self,i,frame):
        if i>=SUB_END: return frame
        ts=i/FPS
        for c in self.ch:
            if c['s']-0.02<=ts<c['de']:
                hl=0
                for j,w in enumerate(c['w']):
                    if ts>=w['s']-0.02: hl=j
                col,a,ox,oy,icx,ct=self.spr(c,hl)
                kf=int(round((ts-c['s'])*FPS)); sc={0:0.9,1:1.0,2:1.08}.get(kf,1.0)
                if sc!=1.0:
                    col=cv2.resize(col,None,fx=sc,fy=sc); a=cv2.resize(a,None,fx=sc,fy=sc); ox*=sc; oy*=sc; icx*=sc; ct*=sc
                base=SUB_CY-ct/2
                blit(frame,col,a,360-icx-ox,base-oy)
                break
        return frame
if __name__=='__main__':
    for c in Subs().ch: print(f"{c['s']:.2f}-{c['de']:.2f} {c['t']}")
