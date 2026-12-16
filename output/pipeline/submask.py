import cv2,numpy as np
Y0,Y1=920,1045
def sub_mask(f):
    """mask (full frame) of burned-in subtitle: white glyphs with dark outline in band"""
    band=f[Y0:Y1].astype(np.int16)
    mn=band.min(2); mx=band.max(2)
    white=(mn>190)&((mx-mn)<45)
    dark=(mx<70)
    near=cv2.dilate(dark.astype(np.uint8),np.ones((7,7),np.uint8))>0
    cand=(white&near).astype(np.uint8)
    # close to fill glyph interiors
    cand=cv2.morphologyEx(cand,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(cand)
    keep=np.zeros_like(cand)
    for k in range(1,n):
        x,y,w,h,a=st[k]
        cy=y+h/2+Y0
        if 8<=h<=62 and a>=12 and 945<cy<1015: keep[lab==k]=1
    # also white interior pixels touching kept comps
    keep=cv2.dilate(keep,np.ones((3,3),np.uint8))
    whitefill=(white.astype(np.uint8)&cv2.dilate(keep,np.ones((9,9),np.uint8)))
    keep=keep|whitefill
    m=np.zeros(f.shape[:2],np.uint8)
    m[Y0:Y1]=cv2.dilate(keep,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(29,29)))
    return m*255
