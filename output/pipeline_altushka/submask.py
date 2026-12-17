import cv2,numpy as np
Y0,Y1=935,1100
def sub_mask(f):
    band=f[Y0:Y1]; b16=band.astype(np.int16)
    hsv=cv2.cvtColor(band,cv2.COLOR_BGR2HSV)
    white=(b16.min(2)>185)&((b16.max(2)-b16.min(2))<50)
    yel=(hsv[...,0]>=15)&(hsv[...,0]<=34)&(hsv[...,1]>110)&(hsv[...,2]>170)
    dark=(b16.max(2)<70)
    near=cv2.dilate(dark.astype(np.uint8),np.ones((7,7),np.uint8))>0
    cand=((white|yel)&near).astype(np.uint8)
    cand=cv2.morphologyEx(cand,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(cand)
    keep=np.zeros_like(cand)
    for k in range(1,n):
        x,y,w,h,a=st[k]; cy=y+h/2+Y0
        if 6<=h<=70 and a>=10 and 975<cy<1060: keep[lab==k]=1
    # glyph rows must form a text line: keep comps whose row overlaps the dominant text band
    if keep.any():
        rows=keep.sum(1); peak=np.argmax(np.convolve(rows,np.ones(30),'same'))
        n,lab,st,_=cv2.connectedComponentsWithStats(keep)
        k2=np.zeros_like(keep)
        for k in range(1,n):
            x,y,w,h,a=st[k]
            if abs(y+h/2-peak)<=20 and h<=60: k2[lab==k]=1
        keep=k2
    keep=cv2.dilate(keep,np.ones((3,3),np.uint8))
    fill=((white|yel).astype(np.uint8)&cv2.dilate(keep,np.ones((9,9),np.uint8)))
    keep=keep|fill
    m=np.zeros(f.shape[:2],np.uint8)
    m[Y0:Y1]=cv2.dilate(keep,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))
    return m*255
