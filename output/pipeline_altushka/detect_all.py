import sys;sys.path.insert(0,'/tmp/claude-0/s/591033754833/scratchpad/v3/work')
import cv2,numpy as np,json
from elements import EL,detect,active
S='/tmp/claude-0/s/591033754833/scratchpad/v3'
res={e['n']:{} for e in EL}
for i in range(1008):
    f=cv2.imread(f'{S}/frames/raw/{i+1:05d}.png')
    for e in active(i):
        bb,m=detect(f,e)
        if bb is not None:
            res[e['n']][i]=[int(v) for v in bb]
            cv2.imwrite(f'{S}/masks/{e["n"]}_{i:05d}.png',m)
json.dump(res,open(f'{S}/work/det.json','w'))
for n,d in res.items():
    e=[x for x in EL if x['n']==n][0]
    miss=[i for i in range(e['f0'],e['f1']+1) if str(i) not in d and i not in d]
    print(n,len(d),'missing',miss[:40], len(miss))
