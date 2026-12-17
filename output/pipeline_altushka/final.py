import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v3/work')
import cv2,numpy as np,subprocess,os,warnings;warnings.filterwarnings('ignore')
from render import overlay,Subs
S='/tmp/claude-0/s/591033754833/scratchpad/v3'
out=sys.argv[1]
sub=Subs()
cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280','-r','30','-i','-',
     '-i',f'{S}/work/mix.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p',
     '-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(1008):
  cp=f'{S}/clean/{i:05d}.png'
  f=cv2.imread(cp if os.path.exists(cp) else f'{S}/frames/raw/{i+1:05d}.png')
  if 817<=i<=922:
    r=f[348:357,240:480]; m=(r.max(2)<115).astype(np.uint8)
    if m.any():
      m=cv2.dilate(m,np.ones((3,3),np.uint8)); f[348:357,240:480]=cv2.inpaint(r,m*255,3,cv2.INPAINT_TELEA)
  f=overlay(i,f); f=sub.apply(i,f)
  p.stdin.write(f.tobytes())
p.stdin.close(); p.wait(); print('ok')
