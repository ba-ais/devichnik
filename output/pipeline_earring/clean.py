import cv2,numpy as np,os,sys,warnings;warnings.filterwarnings('ignore')
import torch; torch.set_num_threads(int(os.environ.get('NT','2')))
from simple_lama_inpainting import SimpleLama
from PIL import Image
S='/tmp/claude-0/s/591033754833/scratchpad/v4'
Y0,Y1=900,1090
K=np.unpackbits(np.load(f'{S}/work/subkeep.npy'),axis=2)[:,:,:720]
lama=SimpleLama()
ker=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))
a,b=int(sys.argv[1]),int(sys.argv[2])
for i in range(a,b):
    m=K[max(0,i-4):i+5].max(0)
    if not m.any(): continue
    m=cv2.dilate(m,ker)*255
    f=cv2.imread(f'{S}/frames/raw/{i+1:05d}.png'); crop=f[Y0-30:Y1+30]
    mc=np.zeros(crop.shape[:2],np.uint8); mc[30:30+(Y1-Y0)]=m
    res=np.array(lama(Image.fromarray(cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),Image.fromarray(mc)))
    res=cv2.cvtColor(res,cv2.COLOR_RGB2BGR)[:crop.shape[0],:720]
    al=(cv2.GaussianBlur(mc,(9,9),0).astype(np.float32)/255)[...,None]
    f[Y0-30:Y1+30]=(crop*(1-al)+res*al).astype(np.uint8)
    cv2.imwrite(f'{S}/clean/{i:05d}.png',f)
    if i%50==0: print(i,flush=True)
print('done',a,b)
