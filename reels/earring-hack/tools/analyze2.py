import subprocess, numpy as np, sys
F=sys.argv[1]; W,H=360,640
p=subprocess.run(['ffmpeg','-v','error','-i',F,'-vf',f'scale={W}:{H},format=gray','-f','rawvideo','-'],capture_output=True)
fr=np.frombuffer(p.stdout,np.uint8).reshape(-1,H,W)
fps=30
small=fr[:, :int(H*0.7):4, ::4].astype(np.float32)
d=np.abs(np.diff(small,axis=0)).mean(axis=(1,2))
# histogram-correlation cut measure
hs=np.array([np.histogram(f,32,(0,256))[0] for f in small]).astype(float)
hs/=hs.sum(1,keepdims=True)
hd=np.abs(np.diff(hs,axis=0)).sum(1)
np.save(sys.argv[2]+'/d.npy',np.c_[d,hd])
band=fr[:, int(H*0.74):int(H*0.81), 20:340]
mask=(band>235)
cnt=mask.sum(axis=(1,2))
# column extents of white text
ext=[]
for f in mask:
    cols=np.where(f.sum(0)>1)[0]
    ext.append((cols.min(),cols.max()) if len(cols)>5 else (0,0))
ext=np.array(ext)
np.save(sys.argv[2]+'/sub.npy',np.c_[cnt,ext])
for i in range(0,len(d)):
    print(f"{(i+1)/fps:6.2f} d={d[i]:5.1f} h={hd[i]:.3f} sub={cnt[i+1]:4d} ext={ext[i+1][0]:3d}-{ext[i+1][1]:3d}")
