import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v2/work')
import cv2,numpy as np,warnings;warnings.filterwarnings('ignore')
from submask import sub_mask
from simple_lama_inpainting import SimpleLama
from PIL import Image
S='/tmp/claude-0/s/591033754833/scratchpad/v2'
lama=SimpleLama()
cap=cv2.VideoCapture(f'{S}/ref/ref.mp4'); i=0
CY0,CY1=740,960
while True:
    ok,f=cap.read()
    if not ok: break
    m=sub_mask(f)
    if m.any():
        crop=f[CY0:CY1]; mc=m[CY0:CY1]
        res=np.array(lama(Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),Image.fromarray(mc)))
        res=cv2.cvtColor(res,cv2.COLOR_RGB2BGR)[:crop.shape[0],:crop.shape[1]]
        a=(cv2.GaussianBlur(mc,(7,7),0).astype(np.float32)/255)[...,None]
        out=(crop*(1-a)+res*a).astype(np.uint8)
        cv2.imwrite(f'{S}/clean/{i:05d}.png',out)
    if i%100==0: print(i,flush=True)
    i+=1
print('done',i)
