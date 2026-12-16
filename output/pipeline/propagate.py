"""Fill gaps in per-frame homographies (ref->frame) via LK flow from neighbouring good frames, then smooth."""
import cv2,numpy as np,json,sys
from scipy.signal import savgol_filter
S='/tmp/claude-0/s/591033754833/scratchpad'
name=sys.argv[1]; roi=np.float32(json.loads(sys.argv[2])); MIN_INL=int(sys.argv[3]) if len(sys.argv)>3 else 25
tr=json.load(open(f'{S}/work/track_{name}.json'))
T=sorted(int(k) for k in tr)
H={t:np.array(tr[str(t)][0]) for t in T if tr[str(t)][0] is not None and tr[str(t)][1]>=MIN_INL}
cap=cv2.VideoCapture(f'{S}/ref/ref.mp4')
cache={}
def gray(t):
  if t not in cache:
    cap.set(cv2.CAP_PROP_POS_FRAMES,t); ok,f=cap.read(); cache[t]=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY) if ok else None
  return cache[t]
def proj(Hm,pts): return cv2.perspectiveTransform(pts.reshape(-1,1,2),Hm).reshape(-1,2)
def visible(q):
  x0,y0=q.min(0);x1,y1=q.max(0)
  return x1>5 and y1>5 and x0<715 and y0<1275 and (x1-x0)>8
def step(s,t):
  gs,gt=gray(s),gray(t)
  q=proj(H[s],roi)
  m=np.zeros_like(gs); cv2.fillConvexPoly(m,q.astype(np.int32),255); m=cv2.dilate(m,np.ones((15,15),np.uint8)); m[900:1060]=0
  p=cv2.goodFeaturesToTrack(gs,400,0.01,4,mask=m)
  if p is None or len(p)<10: return None
  p2,st,_=cv2.calcOpticalFlowPyrLK(gs,gt,p,None,winSize=(21,21),maxLevel=3)
  pb,st2,_=cv2.calcOpticalFlowPyrLK(gt,gs,p2,None,winSize=(21,21),maxLevel=3)
  ok=(st.ravel()==1)&(st2.ravel()==1)&(np.linalg.norm((pb-p).reshape(-1,2),axis=1)<1.0)
  if ok.sum()<10: return None
  Hr,inl=cv2.findHomography(p[ok],p2[ok],cv2.RANSAC,2.0)
  if Hr is None or inl.sum()<10: return None
  return Hr@H[s]
lo,hi=T[0],T[-1]
changed=True
for direction in (1,-1):
  seq=T if direction==1 else T[::-1]
  for t in seq:
    s=t-direction
    if t in H or s not in H or s<lo or s>hi: continue
    if not visible(proj(H[s],roi)): continue
    Hn=step(s,t)
    if Hn is not None and visible(proj(Hn,roi)): H[t]=Hn
# also try to fill interior gaps the other way (backward pass already covers)
# smoothing on projected roi corners within continuous runs
ts=sorted(H); runs=[]; cur=[ts[0]]
for t in ts[1:]:
  if t==cur[-1]+1: cur.append(t)
  else: runs.append(cur); cur=[t]
runs.append(cur)
out={}
for r in runs:
  Q=np.array([proj(H[t],roi) for t in r])  # n,4,2
  if len(r)>=9: Qs=savgol_filter(Q,9,2,axis=0)
  else: Qs=Q
  for t,q in zip(r,Qs): out[t]=cv2.getPerspectiveTransform(roi,np.float32(q)).tolist()
json.dump(out,open(f'{S}/work/H_{name}.json','w'))
print(name,'frames',len(out),'runs',[(r[0],r[-1]) for r in runs])
