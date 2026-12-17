import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v4/work')
import cv2,numpy as np,subprocess,os,json
from PIL import Image,ImageDraw,ImageFont
from subs import Subs,blit
S='/tmp/claude-0/s/591033754833/scratchpad/v4'
MM=json.load(open(f'{S}/work/mm.json'))
MMF=ImageFont.truetype('/tmp/claude-0/s/591033754833/scratchpad/fonts/Montserrat-VF.ttf',60); MMF.set_variation_by_name(b'ExtraBold')
def mm_fix(i,f):
    if not (958<=i<=993): return f
    k=str(i) if str(i) in MM else str(min(map(int,MM),key=lambda j:abs(j-i)))
    x0,y0,x1,y1,col,_=MM[k]
    m=np.zeros(f.shape[:2],np.uint8); m[y0-5:y1+6,x0-6:x1+7]=255
    f[:]=cv2.inpaint(f,m,5,cv2.INPAINT_TELEA)
    if str(i) not in MM: return f
    op=min(1.0,np.mean(MM[str(i)][4][1:])/np.mean(MM['975'][4][1:]))
    h=y1-y0; size=int(round(h/0.70))
    fnt=ImageFont.truetype('/tmp/claude-0/s/591033754833/scratchpad/fonts/Montserrat-VF.ttf',size); fnt.set_variation_by_name(b'ExtraBold')
    txt='7 мм'; l,t,r,b=fnt.getbbox(txt,anchor='ls')
    W,H=r-l+20,b-t+20; ox,oy=10-l,10-t
    a=Image.new('L',(W,H),0); ImageDraw.Draw(a).text((ox,oy),txt,font=fnt,anchor='ls',fill=255); a=np.array(a,np.float32)/255
    sh=np.zeros_like(a); sh[2:,2:]=a[:-2,:-2]; sh=cv2.GaussianBlur(sh,(0,0),1.5)*0.45
    colr=np.array([36,168,232],np.float32)
    c=colr*a[...,None]; A=np.maximum(a,sh*(1-a))
    cx=(x0+x1)/2; inkc=(l+r)/2
    blit(f,c,A,cx-inkc-ox,y1-oy,op)
    return f
if __name__=='__main__':
    out=sys.argv[1]
    sub=Subs()
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280','-r','30','-i','-',
         '-i',f'{S}/work/mix.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p',
         '-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out]
    p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    for i in range(1320):
        cp=f'{S}/clean/{i:05d}.png'
        f=cv2.imread(cp if os.path.exists(cp) else f'{S}/frames/raw/{i+1:05d}.png')
        f=mm_fix(i,f); f=sub.apply(i,f)
        p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait(); print('ok')
