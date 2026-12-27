import sys,time,struct,json,gzip,io,os,numpy as np
from PIL import Image
import tegn, bak as B
from tegn import samp,kamera,raster,bilde
from scipy.ndimage import gaussian_filter as gf
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../figurer/')
def lastk(n):
    b=open(f'{R}k-{n}.bin','rb').read(); L=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+L]); D={k:b[4+L+o:4+L+o+l] for k,(o,l) in h.items()}; g=gzip.decompress(D['geo']); l=struct.unpack('<I',g[:4])[0]; H=json.loads(g[4:4+l]); T={k:np.frombuffer(g,np.dtype(t),c,4+l+o) for k,(o,c,t) in H['tab'].items()}; im=lambda k:np.asarray(Image.open(io.BytesIO(D[k])).convert('RGB'),np.float32)/255
    return dict(p=T['pos'].reshape(-1,3)/300.+[0,90,0],n=T['nor'].reshape(-1,3)/127.,uv=T['uv'].reshape(-1,2)/65535.,d=T['del'],i=T['i0'].reshape(-1,3).astype(int),farge=im('farge'),maske=im('ekstra'),haar=np.zeros((4,4,3),np.float32),haarf=np.zeros(3),ledd=np.array(H['ledd']).reshape(-1,3),D=D,geo=g,H=H)
if __name__=='__main__':
    for n in sys.argv[1:]:
        H=lastk(n); print(n,H['farge'].shape,H['p'].min(0).round(),H['p'].max(0).round(),'hånd',H['ledd'][[11,21]].round(1).tolist(),'deler',np.unique(H['d']))
        Hd=H['ledd'][11]; A=[bilde(H,y,np.array(m),br,500)[0] for y,m,br in ((0,[0,120,0],85.),(0,[0,45,0],100.),(3.14,[0,120,0],85.),(0,Hd+[4,-6,0],26.),(np.pi/2,Hd+[4,-6,0],26.))]; Image.fromarray((np.concatenate(A,1)*255).astype('u1')).save(f'kropp-{n}.png')
