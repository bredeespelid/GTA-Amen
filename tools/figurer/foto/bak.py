# Maler et portrett tilbake på hodets tekstur: bak(H, tekstur, bilde, vinkel) -> ny tekstur
from tegn import *
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt, binary_erosion
S0=2048
def flate(H,S=S0): # for hvert punkt i teksturen: plass, retning og del
    I=H['i'][H['d'][H['i'][:,0]]!=1]; uv=H['uv']; q=np.stack([uv[:,0]*S,(1-uv[:,1])*S,np.zeros(len(uv))],-1); z,T,B=raster(q,I,S); m=T>=0; J=I[T[m]]; b=B[m][:,:,None]
    N=(H['n'][J]*b).sum(1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; return m,(H['p'][J]*b).sum(1),N,H['d'][J[:,0]]
def stor(t,S=S0): return np.asarray(Image.fromarray((np.clip(t,0,1)*255).round().astype('u1')).resize((S,S),Image.LANCZOS),np.float32)/255
def midtp(H,dy=-1.5): o=H['p'][H['d']==2]; return np.array([0,o[:,1].mean()+dy,0])
def bak(H,F,tex,im,yaw,vekt0=None,kraft=2.,br=29.,terskel=.25,dy=-1.5):
    S=im.shape[0]; midt=midtp(H,dy); m,p,N,d=F; P,oye=kamera(yaw,midt,br,S); inn,z,T,_=bilde(H,yaw,midt,br,S,farge=tex); q=P(p); V=oye-p; V/=np.linalg.norm(V,axis=1,keepdims=True); nv=(N*V).sum(1)
    x=np.clip(q[:,0].astype(int),0,S-1); y=np.clip(q[:,1].astype(int),0,S-1); inne=(q[:,0]>2)&(q[:,0]<S-3)&(q[:,1]>2)&(q[:,1]<S-3); syn=inne&(q[:,2]>z[y,x]-.45)
    L=V+np.array([.0,.35,0]); L/=np.linalg.norm(L,axis=1,keepdims=True); s=.62+.42*np.clip((N*L).sum(1),0,1)
    hud=T>=0; k=im[hud&(T>=0)].mean(0); # kanter i dybden: hold avstand, så bakgrunn eller hår ikke smitter
    dz=np.abs(np.gradient(np.where(hud,z,-40))[0])+np.abs(np.gradient(np.where(hud,z,-40))[1]); kant=np.clip(edt(dz<1.2)/7-.2,0,1)
    I2=np.stack([im[...,c] for c in range(3)],-1); c=samp(I2,np.stack([q[:,0]/S,1-q[:,1]/S],-1)); c=np.clip((np.clip(c,0,1)**2.2)/s[:,None],0,1)**(1/2.2)
    w=np.clip((nv-terskel)/(.8-terskel),0,1)**kraft*syn*kant[y,x]*(d!=2)*(d!=5); W=np.zeros(m.shape); W[m]=w; W=np.minimum(gf(W,4),np.where(W>0,1,0)*gf(W,4)*1.0+0); C=np.array(tex); D=np.zeros_like(tex); D[m]=c
    return C,D,W
def flett(C,D,W): return C*(1-W[...,None])+D*W[...,None]

def bakhaar(H,tex,im,yaw,br,dy): # lysstyrken i hårkortene hentes fra bildet
    S=im.shape[0]; midt=midtp(H,dy); _,z,T,q=bilde(H,yaw,midt,br,S,farge=tex); I=H['i']; ok=T>=0; ok[ok]=H['d'][I[T[ok],0]]==1; ys,xs=np.nonzero(ok); t=T[ok]; A,B,C=(q[I[t,k]] for k in range(3)); X=xs+.5; Y=ys+.5
    d=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1]); u=((B[:,1]-C[:,1])*(X-C[:,0])+(C[:,0]-B[:,0])*(Y-C[:,1]))/d; v=((C[:,1]-A[:,1])*(X-C[:,0])+(A[:,0]-C[:,0])*(Y-C[:,1]))/d; w=1-u-v; uv=H['uv']; U=u[:,None]*uv[I[t,0]]+v[:,None]*uv[I[t,1]]+w[:,None]*uv[I[t,2]]
    h=H['haar'].shape[0]; vekt=np.array([.3,.6,.1]); l=((im[ok]**2.2)@vekt)/(2*(H['haarf']@vekt))/.9; N=np.cross(H['p'][I[t,1]]-H['p'][I[t,0]],H['p'][I[t,2]]-H['p'][I[t,0]]); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; P,oye=kamera(yaw,midt,br,S); f=np.abs(N@((oye-midt)/np.linalg.norm(oye-midt))); g=np.clip((f-.2)/.5,0,1)**1.5
    a=np.zeros((h,h)); b=np.zeros((h,h)); k=(np.clip(((1-U[:,1])*h).astype(int),0,h-1),np.clip((U[:,0]*h).astype(int),0,h-1)); np.add.at(a,k,l*g); np.add.at(b,k,g); a=gf(a,.7); b=gf(b,.7); W=np.clip(b*2.5,0,1); W=np.minimum(W,gf(W,3)*1.1); r=H['haar'][...,0]; H['haar'][...,0]=np.clip(r*(1-W)+W*a/np.maximum(b,1e-4),0,1)
