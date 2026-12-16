import cv2,numpy as np,json,sys
S='/tmp/claude-0/s/591033754833/scratchpad'
name=sys.argv[1]; ref=int(sys.argv[2]); x0,y0,x1,y1=map(int,sys.argv[3:7]); f0,f1=int(sys.argv[7]),int(sys.argv[8])
cap=cv2.VideoCapture(f'{S}/ref/ref.mp4')
frames={}
cap.set(cv2.CAP_PROP_POS_FRAMES,ref); ok,R=cap.read()
sift=cv2.SIFT_create(nfeatures=4000)
m=np.zeros(R.shape[:2],np.uint8); m[y0:y1,x0:x1]=255; m[900:1060]=0
kr,dr=sift.detectAndCompute(cv2.cvtColor(R,cv2.COLOR_BGR2GRAY),m)
bf=cv2.BFMatcher()
def match(k1,d1,k2,d2):
  if d2 is None or len(k2)<8: return None,0
  ms=bf.knnMatch(d1,d2,k=2); g=[a for a,b in (x for x in ms if len(x)==2) if a.distance<0.75*b.distance]
  if len(g)<10: return None,len(g)
  p1=np.float32([k1[a.queryIdx].pt for a in g]); p2=np.float32([k2[a.trainIdx].pt for a in g])
  H,inl=cv2.findHomography(p1,p2,cv2.RANSAC,3.0)
  return H,(int(inl.sum()) if inl is not None else 0)
res={}
cap.set(cv2.CAP_PROP_POS_FRAMES,f0)
for t in range(f0,f1+1):
  ok,f=cap.read()
  if not ok: break
  g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); fm=np.full(g.shape,255,np.uint8); fm[900:1060]=0
  k,d=sift.detectAndCompute(g,fm)
  H,n=match(kr,dr,k,d)
  res[t]=(H.tolist() if H is not None else None,n)
  if t%30==0: print(t,n,flush=True)
json.dump(res,open(f'{S}/work/track_{name}.json','w'))
