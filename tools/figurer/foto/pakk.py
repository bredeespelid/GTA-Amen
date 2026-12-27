# Legger nye bilder inn i h-<navn>.bin. python pakk.py navn utmappe
import os,sys,struct,json,gzip,io,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
n,UT=sys.argv[1:3]; f=os.path.join(os.path.dirname(os.path.abspath(__file__)),f'../../../figurer/h-{n}.bin'); b=open(f,'rb').read(); L=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+L]); D={k:b[4+L+o:4+L+o+l] for k,(o,l) in h.items()}
def webp(a,q): o=io.BytesIO(); Image.fromarray(a).save(o,'WEBP',quality=q,method=6); return o.getvalue()
t=Image.open(f'ny-{n}.png').convert('RGB'); a=np.asarray(t,np.float32)/255; S=a.shape[0]; D['farge']=webp(np.asarray(t),84); D['ekstra']=webp(np.asarray(Image.open(f'ny-{n}-h.png').convert('RGB')),84)
# Fine ujevnheter i huden fra det nye bildet: porer, rynker og skjegghår blir relieff
g=np.asarray(Image.open(io.BytesIO(D['normal'])).convert('RGB'),np.float32)/255; m=g.shape[0]; l=np.asarray(t.resize((m,m),Image.LANCZOS),np.float32).mean(-1)/255; l=l-gf(l,5); gml=g[...,:2]-.5; gr=np.stack([gf(gml[...,c],1.2) for c in(0,1)],-1); e=np.stack([-np.gradient(l,axis=1),np.gradient(l,axis=0)],-1)*1.6; g[...,:2]=np.clip(.5+gr+np.clip(e,-.16,.16),0,1); D['normal']=webp((g*255).round().astype('u1'),82)
geo=gzip.decompress(D['geo']); k=struct.unpack('<I',geo[:4])[0]; H=json.loads(geo[4:4+k]); kinn=np.median(a[int(.33*S):int(.38*S),int(.40*S):int(.44*S)].reshape(-1,3),0); print(n,'hud før',H['hud'],end=' '); H['hud']=[round(float(v**2.2),4) for v in kinn]; print('nå',H['hud']); j=json.dumps(H).encode()
while len(j)%8!=k%8: j+=b' '
D['geo']=gzip.compress(struct.pack('<I',len(j))+j+geo[4+k:],9); H2={}; o=0; ut=b''
for q in D: H2[q]=[o,len(D[q])]; ut+=D[q]; o+=len(D[q])
j=json.dumps(H2).encode(); open(f'{UT}/h-{n}.bin','wb').write(struct.pack('<I',len(j))+j+ut); print(len(b)//1024,'->',(len(ut)+len(j))//1024,'KB')
