# Tegner et hode fra .bin-fila, og baker bilder tilbake til teksturen.
import os,struct,json,gzip,io,numpy as np
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../figurer/')
def last(n):
    b=open(f'{R}h-{n}.bin','rb').read(); L=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+L]); D={k:b[4+L+o:4+L+o+l] for k,(o,l) in h.items()}
    g=gzip.decompress(D['geo']); l=struct.unpack('<I',g[:4])[0]; H=json.loads(g[4:4+l]); T={k:np.frombuffer(g,np.dtype(t),c,4+l+o) for k,(o,c,t) in H['tab'].items()}
    im=lambda k:np.asarray(Image.open(io.BytesIO(D[k])).convert('RGB'),np.float32)/255
    return dict(p=T['pos'].reshape(-1,3)/300.,n=T['nor'].reshape(-1,3)/127.,uv=T['uv'].reshape(-1,2)/65535.,d=T['del'],i=T['i0'].reshape(-1,3).astype(int),morf=T['morf'].reshape(12,-1,3)/1000.,farge=im('farge'),normal=im('normal'),haar=im('ekstra'),haarf=np.array(H['haar']))
def samp(t,uv):
    h,w=t.shape[:2]; x=np.clip(uv[...,0]*w-.5,0,w-1.001); y=np.clip((1-uv[...,1])*h-.5,0,h-1.001); a=x.astype(int); b=y.astype(int); f=(x-a)[...,None]; g=(y-b)[...,None]
    return (t[b,a]*(1-f)+t[b,a+1]*f)*(1-g)+(t[b+1,a]*(1-f)+t[b+1,a+1]*f)*g
def kamera(yaw,midt,bredde,S,pitch=0):
    c,s=np.cos(yaw),np.sin(yaw); r=np.array([c,0,-s]); f=np.array([s*np.cos(pitch),np.sin(pitch),c*np.cos(pitch)]); u=np.cross(f,r)
    D=95. # svak perspektiv, som en portrettlinse
    def P(q):
        q=q-midt; z=q@f; k=D/(D-z); return np.stack([S/2+(q@r)*k*S/bredde, S/2-(q@u)*k*S/bredde, z],-1)
    return P,midt+f*D
def raster(P,I,S,test=None,z0=None,id0=None):
    z=np.full((S,S),-1e9) if z0 is None else z0; T=np.full((S,S),-1) if id0 is None else id0; B=np.zeros((S,S,3))
    for t,(a,b,c) in enumerate(I):
        A,Bq,C=P[a],P[b],P[c]; x0=max(0,int(min(A[0],Bq[0],C[0]))); x1=min(S-1,int(max(A[0],Bq[0],C[0]))+1); y0=max(0,int(min(A[1],Bq[1],C[1]))); y1=min(S-1,int(max(A[1],Bq[1],C[1]))+1)
        if x1<x0 or y1<y0: continue
        d=(Bq[1]-C[1])*(A[0]-C[0])+(C[0]-Bq[0])*(A[1]-C[1])
        if abs(d)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); u=((Bq[1]-C[1])*(X-C[0])+(C[0]-Bq[0])*(Y-C[1]))/d; v=((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/d; w=1-u-v
        m=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6)
        if not m.any(): continue
        Z=u*A[2]+v*Bq[2]+w*C[2]; m&=Z>z[y0:y1+1,x0:x1+1]
        if test is not None and m.any(): m&=test(t,u,v,w)
        z[y0:y1+1,x0:x1+1][m]=Z[m]; T[y0:y1+1,x0:x1+1][m]=t; B[y0:y1+1,x0:x1+1][m]=np.stack([u,v,w],-1)[m]
    return z,T,B
def bilde(H,yaw,midt,bredde,S=1024,bak=.55,farge=None,pitch=0,p=None):
    p=H['p'] if p is None else p; F=H['farge'] if farge is None else farge; P,oye=kamera(yaw,midt,bredde,S,pitch); q=P(p); I=H['i']; d=H['d'][I[:,0]]; uv=H['uv']
    test=lambda t,u,v,w: True if d[t]!=1 else samp(H['haar'],u[...,None]*uv[I[t,0]]+v[...,None]*uv[I[t,1]]+w[...,None]*uv[I[t,2]])[...,1]>.45
    z,T,B=raster(q,I,S,test); m=T>=0; J=I[T[m]]; b=B[m][:,:,None]; U=(uv[J]*b).sum(1); N=(H['n'][J]*b).sum(1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; pos=(p[J]*b).sum(1); V=oye-pos; V/=np.linalg.norm(V,axis=1,keepdims=True); N*=np.sign((N*V).sum(1))[:,None]+1e-9
    c=samp(F,U)**2.2; h=d[T[m]]==1; hc=H['haarf']; e=samp(H['haar'],U[h]); c[h]=hc*e[:,0:1]*2
    L=V+np.array([.0,.35,0]); L/=np.linalg.norm(L,axis=1,keepdims=True); s=.62+.42*np.clip((N*L).sum(1),0,1); ut=np.full((S,S,3),bak**2.2); ut[m]=c*s[:,None]; return np.clip(ut,0,1)**(1/2.2),z,T,q
if __name__=='__main__':
    import sys
    for n in('jonas','lydia'):
        H=last(n); o=H['p'][H['d']==2]; midt=np.array([0,o[:,1].mean()-1.5,0]); print(n,H['p'].min(0),H['p'].max(0),'øyne',o.mean(0))
        A=np.concatenate([bilde(H,y,midt,30.,640)[0] for y in(0,.75,1.5)],1); Image.fromarray((A*255).astype('u1')).save(f'tegn-{n}.png')
