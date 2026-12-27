# Relieff i klær og hender fra stoffets egne lys og skygger, i dobbelt oppløsning. Litt ny hud på hendene. python pakkkropp.py utmappe navn ...
import sys
from kropp import *
def webp(a,q): o=io.BytesIO(); Image.fromarray(a).save(o,'WEBP',quality=q,method=6); return o.getvalue()
for n in sys.argv[2:]:
    H=lastk(n); D=H['D']; t=H['farge']; h,w=t.shape[:2]; mk=np.asarray(Image.fromarray((H['maske']*255).astype('u1')).resize((w,h),Image.BILINEAR),np.float32)/255; hud=1-np.clip(mk.max(-1)*2-.4,0,1)
    if os.path.exists(f'nyk-{n}.png'):
        ny=np.asarray(Image.open(f'nyk-{n}.png').convert('RGB').resize((w,h),Image.LANCZOS),np.float32)/255; low=lambda a:np.stack([gf(a[...,c],6) for c in range(3)],-1); m=(hud*(np.abs(ny-t).sum(-1)>.004))[...,None]; m=gf(m[...,0],2)[...,None]; t=np.clip(t+(low(ny)-low(t))*m*.8,0,1); D['farge']=webp((t*255).round().astype('u1'),84)
    N=Image.open(io.BytesIO(D['normal'])).convert('RGB').resize((w,h),Image.LANCZOS); g=np.asarray(N,np.float32)/255; l=t@np.array([.3,.6,.1]); lys=gf(l,40)+.08; e=0
    for s,k in ((.6,1.0),(2.,1.6),(5.,2.2)): q=(gf(l,s)/lys); e=e+np.stack([-np.gradient(q,axis=1),np.gradient(q,axis=0)],-1)*k
    g=g.copy(); g[...,:2]=np.clip(g[...,:2]+np.clip(e*.55,-.2,.2),0,1); f=len(D['normal']); D['normal']=webp((g*255).round().astype('u1'),70)
    X={}; o=0; ut=b''
    for q in D: X[q]=[o,len(D[q])]; ut+=D[q]; o+=len(D[q])
    j=json.dumps(X).encode(); open(f'{sys.argv[1]}/k-{n}.bin','wb').write(struct.pack('<I',len(j))+j+ut); print(n,'relieff',f//1024,'->',len(D['normal'])//1024,'KB')
