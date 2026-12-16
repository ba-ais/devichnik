import json,re,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
S='/tmp/claude-0/s/591033754833/scratchpad/v2'
FPS=30; END=43.53
FONT='/usr/share/fonts/opentype/inter/Inter-Black.otf'
SIZE=56; XS=0.86; GAP=2; STROKE=4; BASE=866
YEL=(67,204,246)  # BGR
KEY=set('кырк ысыкта кондиционерсиз желдеткичсиз чыдабайт байыркы Йезд айласын мунараларды бадгирлерди шамал күчтүүрөөк салкыныраак ысык кууш тешиктери ылдый үйгө бай жертөлөгө тоолордон канал муздак муздап градуска салкындачу экинчи мордой ысыкты сыртка Йездде жүздөгөн азыр зымсыз'.lower().split())
def chunks():
  W=json.load(open(f'{S}/work/words_ky.json'))
  ws=[dict(s=w[0],e=w[1],t=w[2].replace('«','').replace('»',''),eos=len(w)>3) for w in W if w[2].strip('—–-')]
  ch=[];cur=None
  for w in ws:
    if cur and (len(cur['t'])+1+len(w['t'])<=17 and cur['n']<3 and not re.search(r'[,.!?]$',cur['t']) and not cur['eos']):
      cur['t']+=' '+w['t']; cur['e']=w['e']; cur['n']+=1; cur['eos']=w['eos']
    else:
      if cur: ch.append(cur)
      cur=dict(s=w['s'],e=w['e'],t=w['t'],n=1,eos=w['eos'])
  ch.append(cur)
  for k,c in enumerate(ch):
    nxt=ch[k+1]['s'] if k+1<len(ch) else END
    c['ds']=c['s']; c['de']=nxt if (nxt-c['e']<1.2 or k+1==len(ch)) else c['e']+0.5
    words=c['t'].split(); hl=-1
    for i,w in enumerate(words):
      if re.sub(r'[^\w]','',w).lower() in KEY: hl=i; break
    c['hl']=hl
  return ch
class SubRenderer:
  def __init__(self):
    self.ch=chunks(); self.f=ImageFont.truetype(FONT,SIZE); self.cache={}
  def word(self,txt,col):
    f=self.f; l,t,r,b=f.getbbox(txt,anchor='ls',stroke_width=STROKE); pad=6
    w=r-l+2*pad; h=b-t+2*pad; ox,oy=pad-l,pad-t
    fi=Image.new('L',(w,h),0); ImageDraw.Draw(fi).text((ox,oy),txt,font=f,anchor='ls',fill=255)
    st=Image.new('L',(w,h),0); ImageDraw.Draw(st).text((ox,oy),txt,font=f,anchor='ls',fill=255,stroke_width=STROKE,stroke_fill=255)
    fa=np.array(fi,np.float32)/255; sa=np.array(st,np.float32)/255
    nw=max(1,int(w*XS)); fa=cv2.resize(fa,(nw,h),interpolation=cv2.INTER_AREA); sa=cv2.resize(sa,(nw,h),interpolation=cv2.INTER_AREA)
    col_img=np.zeros((h,nw,3),np.float32)+np.array(col,np.float32)*fa[...,None]
    return col_img,np.maximum(sa,fa),int(ox*XS),oy
  def sprite(self,c):
    key=(c['t'],c['hl'])
    if key in self.cache: return self.cache[key]
    parts=[self.word(w,YEL if i==c['hl'] else (255,255,255)) for i,w in enumerate(c['t'].split())]
    H=max(p[1].shape[0] for p in parts); oy=max(p[3] for p in parts)
    W=sum(p[1].shape[1] for p in parts)-(len(parts)-1)*(2*6*XS-GAP)
    W=int(W)+4; col=np.zeros((H+oy,W,3),np.float32); a=np.zeros((H+oy,W),np.float32); x=0
    for ci,ai,ox,poy in parts:
      y=oy-poy; h,w=ai.shape; xi=int(x)
      sub=a[y:y+h,xi:xi+w]; w2=sub.shape[1]
      aa=ai[:,:w2]; col[y:y+h,xi:xi+w2]=col[y:y+h,xi:xi+w2]*(1-aa[...,None])+ci[:,:w2]; a[y:y+h,xi:xi+w2]=np.maximum(sub,aa)
      x+=w-(2*6*XS-GAP)
    # fit width
    if W>680:
      s=680/W; col=cv2.resize(col,None,fx=s,fy=s); a=cv2.resize(a,None,fx=s,fy=s); oy=oy*s
    res=(col,a,oy); self.cache[key]=res; return res
  def apply(self,t,frame):
    ts=t/FPS
    for c in self.ch:
      if c['ds']<=ts+1e-6<c['de']:
        k=int(round((ts-c['ds'])*FPS)); sc={0:0.85,1:1.04}.get(k,1.0)
        col,a,oy=self.sprite(c)
        if sc!=1.0: col=cv2.resize(col,None,fx=sc,fy=sc); a=cv2.resize(a,None,fx=sc,fy=sc); oy*=sc
        h,w=a.shape; x0=int(round(360-w/2)); y0=int(round(BASE-oy))
        X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(720,x0+w),min(1280,y0+h)
        aa=a[Y0-y0:Y1-y0,X0-x0:X1-x0,None]; cc=col[Y0-y0:Y1-y0,X0-x0:X1-x0]
        reg=frame[Y0:Y1,X0:X1].astype(np.float32)
        frame[Y0:Y1,X0:X1]=np.clip(reg*(1-aa)+cc,0,255).astype(np.uint8)
        break
    return frame
if __name__=='__main__':
  for c in chunks():
    w=c['t'].split(); 
    if c['hl']>=0: w[c['hl']]='['+w[c['hl']]+']'
    print(f"{c['ds']:.2f}-{c['de']:.2f} {' '.join(w)}")
