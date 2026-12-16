import json,re,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont,ImageFilter
S='/tmp/claude-0/s/591033754833/scratchpad'
FPS=30
def chunks():
  W=json.load(open(f'{S}/work/words_ky.json'))
  words=[]
  for w in W:
    t=re.sub(r'[«»"“”,.:;—]','',w[2]).strip()
    if not t: continue
    words.append(dict(s=w[0],e=w[1],t=t,eos=len(w)>3))
  ch=[];i=0
  while i<len(words):
    w=words[i]; c=dict(s=w['s'],e=w['e'],t=w['t'],eos=w['eos'])
    # join very short word with next (like original: "вы выкопаете", "на парте")
    if (w['t'].lower()=='ошон' and i+1<len(words) and words[i+1]['t']=='үчүн') or len(w['t'])<=3 and not w['eos'] and i+1<len(words) and len(w['t'])+1+len(words[i+1]['t'])<=14:
      n=words[i+1]; c['t']+=' '+n['t']; c['e']=n['e']; c['eos']=n['eos']; i+=1
    ch.append(c); i+=1
  # merge chunks that would flash for less than ~4 frames
  m=[]
  for c in ch:
    if m and (c['s']-m[-1]['s'])<0.13 and not m[-1]['eos'] and len(m[-1]['t'])+len(c['t'])<16:
      m[-1]['t']+=' '+c['t']; m[-1]['e']=c['e']; m[-1]['eos']=c['eos']
    else: m.append(c)
  ch=m
  # display windows: from chunk start until next chunk start (hold across short pauses)
  for k,c in enumerate(ch):
    nxt=ch[k+1]['s'] if k+1<len(ch) else 60.39
    c['ds']=c['s']; c['de']=min(nxt, max(c['e']+0.35, nxt if nxt-c['e']<0.6 else c['e']+0.35))
  return ch
class SubRenderer:
  def __init__(self):
    self.ch=chunks()
    self.f=ImageFont.truetype(f'{S}/fonts/Montserrat-VF.ttf',60); self.f.set_variation_by_name('ExtraBold')
    self.cache={}
  def sprite(self,txt):
    if txt in self.cache: return self.cache[txt]
    f=self.f; l,t,r,b=f.getbbox(txt,anchor='ls',stroke_width=3)
    pad=24; w=r-l+2*pad; h=b-t+2*pad
    ox,oy=pad-l,pad-t
    fill=Image.new('L',(w,h),0); ImageDraw.Draw(fill).text((ox,oy),txt,font=f,anchor='ls',fill=255)
    stroke=Image.new('L',(w,h),0); ImageDraw.Draw(stroke).text((ox,oy),txt,font=f,anchor='ls',fill=255,stroke_width=3,stroke_fill=255)
    sh=stroke.filter(ImageFilter.GaussianBlur(5))
    fa=np.array(fill,np.float32)/255; sa=np.array(stroke,np.float32)/255; sha=np.array(sh,np.float32)/255*0.6
    # shadow offset (1,3)
    sha=np.roll(np.roll(sha,3,0),1,1)
    a=np.maximum(sa,sha); col=np.zeros((h,w,3),np.float32); col[:]=0  # black
    col=col*(1-fa[...,None])+255*fa[...,None]
    a=np.maximum(a,fa)
    # colour premult: outline/shadow black, fill white
    res=(col,a,ox,oy)
    self.cache[txt]=res; return res
  def apply(self,t,frame):
    ts=t/FPS
    for c in self.ch:
      if c['ds']<=ts+1e-6<c['de']:
        k=int(round((ts-c['ds'])*FPS))
        sc={0:0.83,1:1.05}.get(k,1.0)
        col,a,ox,oy=self.sprite(c['t'])
        if sc!=1.0:
          col=cv2.resize(col,None,fx=sc,fy=sc,interpolation=cv2.INTER_LINEAR); a=cv2.resize(a,None,fx=sc,fy=sc,interpolation=cv2.INTER_LINEAR); ox*=sc; oy*=sc
        h,w=a.shape
        # anchor: text centre x=360, baseline y=995
        x0=int(round(360-(w/2))); y0=int(round(995-oy))
        X0,Y0=max(0,x0),max(0,y0); X1,Y1=min(720,x0+w),min(1280,y0+h)
        if X1<=X0: break
        aa=a[Y0-y0:Y1-y0,X0-x0:X1-x0,None]; cc=col[Y0-y0:Y1-y0,X0-x0:X1-x0]
        reg=frame[Y0:Y1,X0:X1].astype(np.float32)
        frame[Y0:Y1,X0:X1]=np.clip(reg*(1-aa)+cc*aa,0,255).astype(np.uint8)
        break
    return frame
if __name__=='__main__':
  for c in chunks(): print(f"{c['ds']:.2f}-{c['de']:.2f} {c['t']}")
