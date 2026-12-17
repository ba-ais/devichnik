import cv2,numpy as np
# name, t0,t1, region(x0,y0,x1,y1), color predicate, russian ref text, kyrgyz text, style
EL=[
 dict(n='alt', f0=0, f1=97, r=(150,200,570,272), c='white', ru='АЛЬТУШЕК', ky='АЛЬТУШКА', dil=10),
 dict(n='save', f0=215, f1=289, r=(15,222,705,282), c='yellow', ru='СПАСТИ ПАЦАНА МОЖЕТЕ ВЫ', ky='ПАЦАНДЫ СИЛЕР КУТКАРАСЫҢАР', dil=10),
 dict(n='pillA', f0=394, f1=700,r=(195,128,480,198), c='white', ru='ПАЦАНОВ:', ky='ПАЦАНДАР:', dil=6, pill=True),
 dict(n='pillB', f0=817, f1=922, r=(190,212,480,290), c='white', ru='ПАЦАНОВ:', ky='ПАЦАНДАР:', dil=6, pill=True),
 dict(n='send', f0=527, f1=619, r=(240,394,480,434), c='white', ru='ОТПРАВЬ ДРУГУ', ky='ДОСУҢА ЖӨНӨТ', dil=3, small=True),
 dict(n='subs', f0=620, f1=700,r=(270,394,450,434), c='white', ru='ПОДПИСКА', ky='ЖАЗЫЛУУ', dil=3, small=True),
 dict(n='plus2', f0=466, f1=526, r=(120,440,600,560), c='green', ru='+2 ПАЦАНА', ky='+2 ПАЦАН', dil=10),
 dict(n='plus4', f0=527, f1=619, r=(120,440,600,560), c='green', ru='+4 ПАЦАНА', ky='+4 ПАЦАН', dil=10),
 dict(n='plus10', f0=620, f1=700,r=(120,440,600,560),c='green', ru='+10 ПАЦАНОВ', ky='+10 ПАЦАН', dil=10),
 dict(n='podz', f0=701, f1=763,r=(110,266,610,310), c='white', ru='АЛЬТУШЕК У ПОДЪЕЗДА', ky='АЛЬТУШКА ПОДЪЕЗДДЕ', dil=8),
 dict(n='time', f0=764, f1=816, r=(15,198,705,298), c='yellow', ru='ВРЕМЯ ПОШЛО!', ky='УБАКЫТ БАШТАЛДЫ!', dil=12),
 dict(n='goal', f0=817, f1=922, r=(225,310,495,356), c='wy', ru='ЦЕЛЬ: 10 000', ky='МАКСАТ: 10 000', dil=5, pill=True),
 dict(n='hope', f0=923, f1=1007,r=(15,220,705,282), c='yellow', ru='ПАЦАН НА ВАС НАДЕЕТСЯ', ky='ПАЦАН СИЛЕРГЕ ҮМҮТ АРТАТ', dil=10),
]
def pred(crop,c):
    b=crop.astype(np.int16); hsv=cv2.cvtColor(crop,cv2.COLOR_BGR2HSV)
    white=(b.min(2)>200)&((b.max(2)-b.min(2))<45)
    yel=(hsv[...,0]>=12)&(hsv[...,0]<=34)&(hsv[...,1]>110)&(hsv[...,2]>170)
    grn=(hsv[...,0]>=40)&(hsv[...,0]<=80)&(hsv[...,1]>90)&(hsv[...,2]>150)
    return {'white':white,'yellow':yel,'green':grn,'wy':white|yel}[c]
def detect(f,e):
    x0,y0,x1,y1=e['r']; crop=f[y0:y1,x0:x1]
    fill=pred(crop,e['c'])
    b16=crop.astype(np.int16)
    if e.get('small'):
        near=np.ones_like(fill)
    else:
        dark=b16.max(2)<80
        near=cv2.dilate(dark.astype(np.uint8),np.ones((7,7),np.uint8))>0
    cand=(fill&near).astype(np.uint8)
    cand=cv2.morphologyEx(cand,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(cand)
    keep=np.zeros_like(cand)
    H=y1-y0
    for k in range(1,n):
        x,y,w,h,a=st[k]
        if a>=6 and h>=4 and h<=H: keep[lab==k]=1
    if keep.sum()<40: return None,None
    rows=keep.sum(1); cols=keep.sum(0)
    ys=np.where(rows>0)[0]; xs=np.where(cols>0)[0]
    # robust bbox: trim 1% mass
    cy=np.cumsum(rows)/rows.sum(); cx=np.cumsum(cols)/cols.sum()
    ya=np.searchsorted(cy,0.01); yb=np.searchsorted(cy,0.99)
    xa=np.searchsorted(cx,0.003); xb=np.searchsorted(cx,0.997)
    m=np.zeros(f.shape[:2],np.uint8)
    full=(fill.astype(np.uint8)&cv2.dilate(keep,np.ones((5,5),np.uint8)))|keep
    R=e['dil']; K=lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(d,d))
    ring=(cv2.dilate(full,K(2*R+1))>0)&(b16.max(2)<140)
    allm=(full>0)|ring
    m[y0:y1,x0:x1]=cv2.dilate(allm.astype(np.uint8),K(7))*255
    return (x0+xa,y0+ya,x0+xb,y0+yb),m
def active(t):  # t = frame index
    return [e for e in EL if e['f0']<=t<=e['f1']]
