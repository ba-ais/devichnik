import cv2,numpy as np
S='/tmp/claude-0/s/591033754833/scratchpad/v4'
Y0,Y1=900,1090
def det(f):
    band=f[Y0:Y1]; hsv=cv2.cvtColor(band,cv2.COLOR_BGR2HSV); b=band.astype(np.int16)
    white=(b.min(2)>200)&((b.max(2)-b.min(2))<40)
    ora=(hsv[...,0]>=12)&(hsv[...,0]<=28)&(hsv[...,1]>180)&(hsv[...,2]>190)
    keep=np.zeros(white.shape,np.uint8)
    for src in (white,ora):
        n,lab,st,_=cv2.connectedComponentsWithStats(src.astype(np.uint8))
        for k in range(1,n):
            x,y,w,h,a=st[k]; cy=y+h/2+Y0; cx=x+w/2
            if 5<=h<=62 and a>=12 and w<=430 and 80<cx<640 and (abs(cy-968)<22 or abs(cy-1019)<22): keep[lab==k]=1
    o=(ora.astype(np.uint8)&keep)
    n2,l2,st2,_=cv2.connectedComponentsWithStats(cv2.dilate(o,np.ones((3,3),np.uint8)))
    for k in range(1,n2):
        x,y,w,h,a=st2[k]
        if w>=15 and h>=15: keep[y:y+h,x:x+w]=1
    # fill holes of boxes / letters
    keep=cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    return keep
M=np.zeros((1320,Y1-Y0,720),np.uint8)
for i in range(1320):
    M[i]=det(cv2.imread(f'{S}/frames/raw/{i+1:05d}.png'))
np.save(f'{S}/work/subkeep.npy',np.packbits(M,axis=2))
print('ok',M.reshape(1320,-1).sum(1)[::30])
