import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/work')
import cv2,numpy as np,subprocess,os,warnings;warnings.filterwarnings('ignore')
from signs import SignRenderer
from subs import SubRenderer
S='/tmp/claude-0/s/591033754833/scratchpad'
out=sys.argv[1]; f0=int(sys.argv[2]) if len(sys.argv)>2 else 0; f1=int(sys.argv[3]) if len(sys.argv)>3 else 10**9
sr=SignRenderer(); sub=SubRenderer()
cap=cv2.VideoCapture(f'{S}/ref/ref.mp4'); cap.set(cv2.CAP_PROP_POS_FRAMES,f0)
ss=f0/30
cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280','-r','30','-i','-',
     '-ss',f'{ss:.4f}','-i',f'{S}/work/mix.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p',
     '-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
t=f0; missing=0
while t<=f1:
  ok,f=cap.read()
  if not ok: break
  cp=f'{S}/clean/{t:05d}.png'
  if os.path.exists(cp): f[860:1100]=cv2.imread(cp)
  f=sr.apply(t,f); f=sub.apply(t,f)
  p.stdin.write(f.tobytes()); t+=1
p.stdin.close(); p.wait(); print('frames',t-f0)
