import cv2,numpy as np,json,os
from PIL import Image,ImageDraw,ImageFont
S='/tmp/claude-0/s/591033754833/scratchpad'
F=f'{S}/fonts'
def font(fn,size,var=None):
  f=ImageFont.truetype(f'{F}/{fn}',size)
  if var: f.set_variation_by_name(var)
  return f
def hsv_pred(kind):
  def chalk(h,s,v): return (v>90)&(((h>=50)&(h<=95))|(s<60))
  def green(h,s,v): return (h>=60)&(h<=84)&(s>=105)&(v<=90)
  def yellow(h,s,v): return (h>=26)&(h<=36)&(s>170)&(v>=236)
  def postertext(h,s,v): return ~yellow(h,s,v) & (((s<110)&(v<170)) | (((h<14)|(h>165))&(s>70)))
  def navy(h,s,v): return (h>95)&(h<145)&(s>40)&(v<190)
  def paper(h,s,v): return (s<50)&(v>115)
  def white(h,s,v): return (s<70)&(v>150)
  def blue(h,s,v): return (h>95)&(h<130)&(s>110)&(v>70)
  def red(h,s,v): return ((h<14)|(h>160))&(s>40)&(v>90)
  def whitebg(h,s,v): return (s<45)&(v>165)
  def yroom(h,s,v): return (h>=19)&(h<=26)&(s>215)&(v>192)
  def roomtext(h,s,v): return ~yroom(h,s,v) & ~((h<=6)&(s>220))
  def banred(h,s,v): return ((h<=10)|(h>=165))&(s>60)&(v>140)
  def banwhite(h,s,v): return (s<60)&(v>165)
  def bandark(h,s,v): return (v<125)&(s<130)
  return locals()[kind]
# quads in ref coords: TL,TR,BR,BL. lines: (text, fontfile, var, size(canon px), y_center(0..1), color RGB, xscale)
SIGNS=[
 dict(name='board_head',grp='wall',quad=[[144,121],[314,121],[314,164],[144,164]],scale=8,text='chalk',bg='green',erase='notbg',
      lines=[('Он үчүнчү декабрь','Pangolin-Regular.ttf',None,146,0.30,(232,238,230),1.0,3),
             ('Класстык иш','Pangolin-Regular.ttf',None,146,0.76,(232,238,230),1.0,3)]),
 dict(name='board_task',grp='wall',quad=[[268,179],[394,179],[394,248],[268,248]],scale=8,text='chalk',bg='green',align='left',x0=0.04,
      lines=[('Маселе №5','BadScript-Regular.ttf',None,124,0.14,(232,238,230),1.0,4),
             ('Бекте 5 алма бар,','BadScript-Regular.ttf',None,112,0.37,(232,238,230),1.0,4),
             ('Айдада 3 көп.','BadScript-Regular.ttf',None,112,0.59,(232,238,230),1.0,4),
             ('Айдада канча?','BadScript-Regular.ttf',None,112,0.81,(232,238,230),1.0,4)]),
 dict(name='poster1',grp='wall',quad=[[484,145],[560,145],[558.5,163],[482.5,163]],scale=10,text='postertext',bg='yellow',erase='notbg',
      lines=[('ЖАЗЫЛ','Ubuntu-Bold.ttf',None,128,0.52,(222,74,36),1.0)]),
 dict(name='poster2',grp='wall',quad=[[483,163],[559,163],[558,176],[482,176]],scale=10,text='postertext',bg='yellow',erase='notbg',
      lines=[('Легендага!','Ubuntu-Medium.ttf',None,82,0.50,(70,62,30),1.0)]),
 dict(name='poster3',grp='wall',quad=[[480,221],[553,221],[552,235],[479,235]],scale=10,text='postertext',bg='yellow',erase='notbg',
      lines=[('Легенда жактырат','Ubuntu-Medium.ttf',None,74,0.50,(70,62,30),1.0)]),
 dict(name='note',grp='note',quad=[[192,355],[328,355],[328,426],[192,426]],scale=6,text='navy',bg='paper',
      lines=[('Туалетке','Caveat-VF.ttf','Bold',230,0.30,(38,40,112),1.0),
             ('кеттим','Caveat-VF.ttf','Bold',230,0.76,(38,40,112),1.0)]),
 dict(name='school',grp='school',quad=[[214,36],[534,36],[534,92],[214,92]],scale=4,text='white',bg='blue',erase='notbg',
      lines=[('№ 7 МЕКТЕП','Nunito-VF.ttf','ExtraBold',176,0.54,(236,238,242),1.0)]),
 dict(name='toilet',grp='toilet',quad=[[102,524],[211,524],[208,557],[102,557]],scale=8,text='white',bg='blue',erase='notbg',
      lines=[('ДААРАТКАНА','Nunito-VF.ttf','Black',176,0.52,(238,240,245),0.70)]),
 dict(name='pool_sub',grp='pool',quad=[[474,131],[606,131],[605,151],[474,151]],scale=10,text='red',bg='whitebg',
      lines=[('четинде чуркоого болбойт!','Nunito-VF.ttf','ExtraBold',100,0.50,(205,70,80),1.0)]),

 dict(name='room1',grp='room',quad=[[520,486],[561,486],[561,500],[520,500]],scale=10,text='roomtext',bg='yroom',xc=0.45,fit=False,
      lines=[('ЖАЗЫЛ','Ubuntu-Bold.ttf',None,100,0.55,(214,58,30),1.0)]),
 dict(name='room2',grp='room',quad=[[520,500],[561,500],[561,510],[520,510]],scale=10,text='roomtext',bg='yroom',xc=0.45,fit=False,
      lines=[('Легендага!','Ubuntu-Medium.ttf',None,62,0.5,(80,50,20),1.0)]),
 dict(name='room3',grp='room',quad=[[520,540],[561,540],[561,550],[520,550]],scale=10,text='roomtext',bg='yroom',xc=0.45,fit=False,
      lines=[('Легенда жактырат','Ubuntu-Medium.ttf',None,50,0.5,(80,50,20),1.0)]),
 dict(name='ban1',grp='banner',quad=[[428,86],[537,86],[537,103],[428,103]],scale=8,text='banred',bg='banwhite',
      lines=[('ЖАЗЫЛЫП АЛ','Ubuntu-Bold.ttf',None,150,0.62,(226,40,36),1.0)]),
 dict(name='ban2',grp='banner',quad=[[430,115],[484,115],[484,128],[430,128]],scale=8,text='bandark',bg='banwhite',align='right',xr=0.92,fit=False,
      lines=[('Легенда жактырат','Ubuntu-Bold.ttf',None,70,0.5,(40,40,52),1.0)]),
]
def render_canon(sp):
  q=np.float32(sp['quad']); W=int(round(max(q[1][0]-q[0][0],q[2][0]-q[3][0])*sp['scale'])); Hh=int(round(max(q[3][1]-q[0][1],q[2][1]-q[1][1])*sp['scale']))
  rgb=np.zeros((Hh,W,3),np.float32)+np.array(sp['lines'][0][5][::-1],np.float32); a=np.zeros((Hh,W),np.float32)
  for ln in sp['lines']:
    txt,fn,var,size,yc,col,xs=ln[:7]; sw=ln[7] if len(ln)>7 else 0
    f=font(fn,size,var)
    l,t,r,b=f.getbbox(txt,anchor='ls')
    tw=r-l; im=Image.new('L',(int(tw)+40,Hh),0); d=ImageDraw.Draw(im)
    # baseline so that visual center sits at yc
    asc=-t; base=int(yc*Hh+asc/2 - (b)/2)
    d.text((20-l,base),txt,font=f,fill=255,anchor='ls',stroke_width=sw,stroke_fill=255)
    g=np.array(im).astype(np.float32)/255
    if xs!=1.0: g=cv2.resize(g,(max(1,int(g.shape[1]*xs)),Hh),interpolation=cv2.INTER_AREA)
    gw=g.shape[1]
    if sp.get('align')=='left': x=int(sp.get('x0',0)*W)-int(20*xs)
    elif sp.get('align')=='right': x=int(sp.get('xr',1.0)*W)-gw+int(20*xs)
    else: x=int(sp.get('xc',0.5)*W-gw/2)
    # auto-fit width
    if gw>W*1.02 and sp.get('fit',True):
      g=cv2.resize(g,(int(W*0.98),Hh),interpolation=cv2.INTER_AREA); gw=g.shape[1]; x=(W-gw)//2
    xa,xb=max(0,x),min(W,x+gw); sub=g[:,xa-x:xb-x]
    a[:,xa:xb]=np.maximum(a[:,xa:xb],sub); dm=cv2.dilate((sub>0).astype(np.uint8),np.ones((9,9),np.uint8))>0; rgb[:,xa:xb][dm]=np.array(col[::-1],np.float32)
  return rgb,a,W,Hh
class SignRenderer:
  def __init__(self):
    self.H={}
    for g in set(s['grp'] for s in SIGNS):
      p=f'{S}/work/H_{g}.json'
      self.H[g]={int(k):np.array(v) for k,v in json.load(open(p)).items()} if os.path.exists(p) else {}
    self.canon=[(sp,)+render_canon(sp) for sp in SIGNS]
  def apply(self,t,frame):
    out=frame
    for sp,rgb,a,W,Hh in self.canon:
      Hg=self.H[sp['grp']].get(t)
      if Hg is None: continue
      # Hg maps group-roi corners → frame; it is a homography of the plane: ref->frame
      q=np.float32(sp['quad']); qt=cv2.perspectiveTransform(q.reshape(-1,1,2),Hg).reshape(-1,2)
      x0,y0=np.floor(qt.min(0)).astype(int)-4; x1,y1=np.ceil(qt.max(0)).astype(int)+4
      x0,y0=max(0,x0),max(0,y0); x1,y1=min(720,x1),min(1280,y1)
      if x1-x0<3 or y1-y0<3: continue
      tw=np.linalg.norm(qt[1]-qt[0])
      if tw<6: continue
      # pick pyramid level of canon close to target size
      k=max(1.0,(W/max(tw,1))/1.5)
      if k>1.01:
        rgb_s=cv2.resize(rgb,(max(2,int(W/k)),max(2,int(Hh/k))),interpolation=cv2.INTER_AREA); a_s=cv2.resize(a,(rgb_s.shape[1],rgb_s.shape[0]),interpolation=cv2.INTER_AREA)
      else: rgb_s,a_s=rgb,a
      ws,hs=rgb_s.shape[1],rgb_s.shape[0]
      src=np.float32([[0,0],[ws,0],[ws,hs],[0,hs]])
      M=cv2.getPerspectiveTransform(src,np.float32(qt-[x0,y0]))
      bw,bh=x1-x0,y1-y0
      A=cv2.warpPerspective(a_s,M,(bw,bh),flags=cv2.INTER_LINEAR)
      C=cv2.warpPerspective(rgb_s,M,(bw,bh),flags=cv2.INTER_LINEAR)
      R=cv2.warpPerspective(np.ones((hs,ws),np.float32),M,(bw,bh),flags=cv2.INTER_LINEAR)>0.5
      crop=out[y0:y1,x0:x1]
      hsv=cv2.cvtColor(crop,cv2.COLOR_BGR2HSV); h,s,v=[hsv[...,i].astype(np.int16) for i in range(3)]
      txt=hsv_pred(sp['text'])(h,s,v)&R
      bg=hsv_pred(sp['bg'])(h,s,v)&R
      # text pixels must be near background (excludes occluders that happen to match)
      bgn=cv2.dilate(bg.astype(np.uint8),np.ones((5,5),np.uint8))>0
      if sp.get('erase')=='notbg':
        er=((~bg)&R).astype(np.uint8)
        er=cv2.dilate(er,np.ones((3,3),np.uint8))&cv2.erode(R.astype(np.uint8),np.ones((3,3),np.uint8))
      else:
        er=(txt&bgn).astype(np.uint8)
        grow=cv2.dilate(er,np.ones((5,5),np.uint8))&(~bg).astype(np.uint8)
        er=(er|grow)&R.astype(np.uint8)
      # only expand into pixels that are not clearly occluder
      clean=cv2.inpaint(crop,er*255,3,cv2.INPAINT_TELEA) if er.any() else crop.copy()
      allow=(bg|er.astype(bool))
      allow=cv2.morphologyEx(allow.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(np.float32)
      allow=cv2.GaussianBlur(allow,(3,3),0)
      sharp=0.5 if tw<60 else 0.7
      A=cv2.GaussianBlur(A,(0,0),sharp)*allow
      Cc=C
      res=clean.astype(np.float32)*(1-A[...,None])+Cc*A[...,None]
      out[y0:y1,x0:x1]=np.clip(res,0,255).astype(np.uint8)
    return out
