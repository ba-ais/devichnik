import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v3/work')
import cv2,numpy as np,json,os,warnings;warnings.filterwarnings('ignore')
import torch; torch.set_num_threads(int(os.environ.get('NT','2')))
from submask import sub_mask
from elements import EL,active
from simple_lama_inpainting import SimpleLama
from PIL import Image
S='/tmp/claude-0/s/591033754833/scratchpad/v3'
STATIC={'alt','save','send','subs','podz','time','goal','hope'}
det=json.load(open(f'{S}/work/det.json'))
def rep_frame(n):
    ks=sorted(map(int,det[n])); return ks[len(ks)//2]
def nearest(n,i):
    ks=np.array(sorted(map(int,det[n]))); return int(ks[np.argmin(np.abs(ks-i))])
def el_mask(e,i):
    n=e['n']
    if not det[n]: return None
    if n in STATIC: k=rep_frame(n)
    else:
        if str(i) not in det[n]:
            # not visible yet (plus texts appear later) -> nothing
            if n.startswith('plus') or i<min(map(int,det[n])): return None
            k=nearest(n,i)
        else: k=i
    if n in STATIC and i<min(map(int,det[n])) and n!='alt': return None
    return cv2.imread(f'{S}/masks/{n}_{k:05d}.png',0)
lama=SimpleLama()
BIG={'alt':(8,6),'save':(14,10),'podz':(10,8),'time':(16,12),'hope':(14,10)}
PILL={'pillA':(5,7),'pillB':(5,7),'goal':(5,6),'send':(4,3),'subs':(4,3)}
def bbox_of(n,i):
    if n in STATIC: return det[n][str(rep_frame(n))]
    if str(i) in det[n]: return det[n][str(i)]
    return det[n][str(nearest(n,i))]
def pill_fill(f,bb,px,py):
    x0,y0,x1,y1=bb; x0-=px; x1+=px; y0-=py; y1+=py
    for y in range(y0,y1+1):
        L=f[y,x0-12:x0-2].astype(np.float32); R=f[y,x1+2:x1+12].astype(np.float32)
        cl=np.median(L,0); cr=np.median(R,0)
        t=np.linspace(0,1,x1-x0+1)[:,None]
        f[y,x0:x1+1]=(cl*(1-t)+cr*t).astype(np.uint8)
def inpaint(f,m,y0,y1):
    y0=max(0,y0); y1=min(1280,y1)
    crop=f[y0:y1]; mc=m[y0:y1]
    H=crop.shape[0]; ph=(8-H%8)%8
    res=np.array(lama(Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),Image.fromarray(mc)))
    res=cv2.cvtColor(res,cv2.COLOR_RGB2BGR)[:H,:720]
    a=(cv2.GaussianBlur(mc,(7,7),0).astype(np.float32)/255)[...,None]
    f[y0:y1]=(crop*(1-a)+res*a).astype(np.uint8)
a,b=int(sys.argv[1]),int(sys.argv[2])
for i in range(a,b):
    f=cv2.imread(f'{S}/frames/raw/{i+1:05d}.png'); changed=False
    top=np.zeros((1280,720),np.uint8)
    for e in active(i):
        m=el_mask(e,i)
        if m is None: continue
        n=e['n']
        if n in PILL:
            bb=bbox_of(n,i); pill_fill(f,bb,*PILL[n]); changed=True; continue
        if n in BIG:
            x0,y0,x1,y1=bbox_of(n,i); px,py=BIG[n]
            m=m.copy(); m[y0-py:y1+py+1,x0-px:x1+px+1]=255
        top|=m
    if top.any():
        ys=np.where(top.any(1))[0]
        inpaint(f,top,ys.min()-40,ys.max()+40); changed=True
    if i<923:
        sm=sub_mask(f)
        if sm.any():
            inpaint(f,sm,930,1110); changed=True
    if changed: cv2.imwrite(f'{S}/clean/{i:05d}.png',f)
    if i%50==0: print(i,flush=True)
print('done',a,b)
