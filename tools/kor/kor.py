import json,sys,subprocess,numpy as np,pyworld as pw,librosa,soundfile as sf
from multiprocessing import Pool
from scipy.signal import fftconvolve,butter,sosfilt
from sang import SANG,tekst
R=24000; FP=5.0; F=FP/1000
RO=dict(C=48,D=50,E=40,F=41,G=43,A=45,B=46)
def analyse(v):
    import os,pickle
    c=f'kor/{v}.pkl'
    if os.path.exists(c): return pickle.load(open(c,'rb'))+(json.load(open(f'kor/{v}.json')),)
    r=analyse0(v); pickle.dump(r[:4],open(c,'wb')); return r
def analyse0(v):
    x,_=librosa.load(f'kor/{v}.wav',sr=R); x=x.astype(np.float64); lo,hi=(60,300) if v[-4:] in('Orus','Puck') else (110,480); f0,t=pw.harvest(x,R,f0_floor=lo,f0_ceil=hi,frame_period=FP); sp=pw.cheaptrick(x,f0,t,R); ap=pw.d4c(x,f0,t,R); e=librosa.feature.rms(y=x,frame_length=480,hop_length=int(R*F))[0][:len(f0)]; e=np.pad(e,(0,len(f0)-len(e))); return f0,sp,ap,e,json.load(open(f'kor/{v}.json'))
def noter(s,part):
    """stemmen som [(linje, stavelse, [(tone, start, lengde)])] i slag"""
    ch=[(RO[c[0]],c[1:]=='m') for c in s['ch'].split()]; b=-float(s.get('opptakt',0)); ut=[]; forrige={'A':64,'T':57,'B':45}[part] if part!='S' else 0
    for li,l in enumerate(s['linjer']):
        si=0
        for t,N in l:
            D=[]
            for m,d in N:
                if m is None: b+=d; continue
                r,mi=ch[int(max(b,0)//s['bar'])%len(ch)]; tri=[r%12,(r+(3 if mi else 4))%12,(r+7)%12]; n=m
                if part=='A': K=[q for q in range(m-9,m-2) if q%12 in tri and q>=53] or [m-5]; n=min(K,key=lambda q:abs(q-forrige)+abs(q-(m-4))*.6)
                if part=='T': K=[q for q in range(max(48,m-19),min(68,m-7)) if q%12 in tri] or [m-12]; n=min(K,key=lambda q:abs(q-forrige)+(3 if q%12==m%12 else 0)+abs(q-57)*.3)
                if part=='B': n=min((q for q in range(38,55) if q%12==tri[0]),key=lambda q:abs(q-forrige)*.6+abs(q-45)*.5)
                forrige=n; D.append((n,b,d)); b+=d
            if t: ut.append((li,si,D)); si+=1
    return ut,b
def syng(a):
    navn,v,part,form,det,seed,okt=a; s=SANG[navn]; f0,sp,ap,e,J=A[v]; g=np.random.default_rng(seed); b=60/s['bpm']; N,slutt=noter(s,part); opp=s.get('opptakt',0); T0=1.0; n=int(((slutt+opp)*b+T0+1.2)/F); src=np.full(n,-1.0); tone=np.zeros(n); amp=np.zeros(n)
    E=[]
    for li,si,D in N:
        t=tekst(s['linjer'][li]); q=J[t[0].upper()+t[1:]+'.']; S=q['stav']; a0,a1=S[si]; pre=S[si-1][1] if si else q['fra']; nxt=S[si+1][0] if si+1<len(S) else q['til']
        lo=int(max((a0+pre)/2,a0-.12)/F); hi=int(min((a1+nxt)/2 if si+1<len(S) else a1+.25,a1+.25)/F); hi=max(hi,lo+14); w=e[lo:hi]*(f0[lo:hi]>0); k=lo+int(np.argmax(np.convolve(w,np.ones(7)/7,'same'))); top=e[k]
        x0=k
        while x0>lo+1 and e[x0-1]>.55*top and f0[x0-1]>0: x0-=1
        x1=k
        while x1<hi-2 and e[x1+1]>.5*top and f0[x1+1]>0: x1+=1
        x0+=int((x1-x0)*.18); x1-=int((x1-x0)*.22); E.append((lo,x0,max(x1,x0+3),hi,D,li))
    jit=g.normal(0,.005); 
    for i,(lo,x0,x1,hi,D,li) in enumerate(E):
        st=T0+(D[0][1]+opp)*b+jit+g.normal(0,.005); en=T0+(D[-1][1]+D[-1][2]+opp)*b+jit; on=min((x0-lo)*F,.2); kod=min((hi-x1)*F,.22,(en-st)*.35)
        if i+1<len(E) and E[i+1][4][0][1]-D[-1][1]-D[-1][2]<.01: nlo,nx0=E[i+1][:2]; en-=min((nx0-nlo)*F,.2)+(.05 if E[i+1][5]!=li else 0)
        else: en-=.12
        a,m,c,z=[int(q/F) for q in(st-on,st,max(st+.06,en-kod),en)]; a=max(a,0); src[a:m]=np.linspace(x0-on/F,x0,m-a,endpoint=False); src[m:c]=np.linspace(x0,x1,c-m,endpoint=False); src[c:z]=np.linspace(x1,x1+(hi-x1)*min(1,kod/((hi-x1)*F+1e-9)),z-c,endpoint=False)
        amp[a:z]=1; mx=max(e[x0:x1].max(),1e-4); L=c-m; amp[m:c]=np.clip(.09/np.maximum(e[np.clip(src[m:c].astype(int),0,len(e)-1)],mx*.35),0,4)*(1+.18*np.sin(np.linspace(0,np.pi,L))); amp[a:m]=amp[m] if L>0 else 1; amp[c:z]=(amp[c-1] if L>0 else 1)*np.linspace(1,.55,z-c)
        for p,bs,d in D: tone[int((T0+(bs+opp)*b)/F)-int(.03/F):z+4]=p
    akt=src>=0; ts=tone.copy(); i0=np.flatnonzero(tone>0); ts[:i0[0]]=ts[i0[0]]
    for i in range(1,n):
        if ts[i]==0: ts[i]=ts[i-1]
    k=np.hanning(17); k/=k.sum(); ts=np.convolve(np.pad(ts,8,'edge'),k,'valid')[:n]; tt=np.arange(n)*F; hz=5.1+g.normal(0,.35); siden=np.zeros(n); c0=0
    for i in range(1,n): c0=0 if tone[i]!=tone[i-1] else c0+F; siden[i]=c0
    vib=.22*np.clip((siden-.22)/.35,0,1)*np.sin(2*np.pi*hz*tt+g.random()*6); drift=np.convolve(g.normal(0,1,n+400),np.ones(401)/401,'valid')*.9; note=ts+vib+drift+det/100+okt
    ix=np.clip(src,0,len(f0)-1.001); i0=ix.astype(int); fr=(ix-i0)[:,None]; SP=np.exp((1-fr)*np.log(sp[i0]+1e-16)+fr*np.log(sp[i0+1]+1e-16)); AP=(1-fr)*ap[i0]+fr*ap[i0+1]; vo=(f0[i0]>0)&akt; ff=np.where(vo,440*2**((note-69)/12),0.0)
    nb=SP.shape[1]; q=np.arange(nb); 
    if form!=1: w=np.clip(q/form,0,nb-1); j=w.astype(int); u=w-j; j2=np.minimum(j+1,nb-1); SP=SP[:,j]*(1-u)+SP[:,j2]*u
    hzb=q*R/2/(nb-1); SP=SP*(1+.9*np.exp(-((hzb-2900)/500)**2))*np.where(hzb>6500,.6,1); AP=np.clip(AP*np.where(vo[:,None],.75,1),1e-4,1)
    y=pw.synthesize(ff.copy(order='C'),np.ascontiguousarray(SP),np.ascontiguousarray(AP),R,FP); amp=np.where(vo|(seed==5),amp,amp*.45); en=np.convolve(np.where(akt,amp,0),np.ones(5)/5,'same'); return np.interp(np.arange(len(y))/R,tt,en)*y
KOR_=[('Aoede','S',1,0),('Kore','S',1,-5),('Kore','S',1.05,4),('Aoede','S',1.04,-7),('Kore','A',.97,3),('Kore','A',1.02,6),('Aoede','A',1,0),('Puck','T',1.03,0),('Orus','T',1.06,5),('Puck','T',1.07,6),('Orus','B',.96,0),('Puck','B',.92,5),('Orus','B',1,4)]
STYRKE=dict(S=.95,A=.6,T=.62,B=.75)
def rom(sek=3.0,seed=3):
    g=np.random.default_rng(seed); n=int(sek*R); t=np.arange(n)/n; y=g.normal(0,1,(n,2))*((1-t)**3.2)[:,None]; y=sosfilt(butter(1,[180,4200],'band',fs=R,output='sos'),y,axis=0); y[:int(.018*R)]=0; return y/np.sqrt((y**2).sum(0))
def lag(navn,duett=False):
    s=SANG[navn]; duett=navn[0]=='d'; rop=navn in('amen','halleluja'); P=KOR_ if not duett else [('Aoede','S',1,0),('Puck','T',1.02,0)]
    if rop: P=[('j-'+('Orus' if v=='Puck' else v),*r) for v,*r in KOR_]
    J=[(navn,v,p,f,d,17*i+5,0) for i,(v,p,f,d) in enumerate(P)]
    with Pool(4) as po: Y=po.map(syng,J)
    if not duett and not rop: # forsangeren tar første halvdel, koret nynner bak og kommer inn for fullt etterpå
        q=s['linjer'][:len(s['linjer'])//2]; tv=1.0+sum(d for l in q for _,N in l for _,d in N)*60/s['bpm']
        for i in range(1,len(Y)): y=Y[i]; t=np.arange(len(y))/R; y*=np.interp(t,[tv-.35,tv-.05],[.3,.85])
    n=max(map(len,Y)); m=np.zeros((n+3*R,2))
    for i,(y,j) in enumerate(zip(Y,J)): pan={'S':-.45,'A':.35,'T':-.2,'B':.5}[j[2]]+((i*37)%10-5)*.05; v=1 if duett else STYRKE[j[2]]*(2.6 if i==0 and not rop else 1); pan=0 if i==0 and not duett else pan; m[:len(y),0]+=y*v*np.sqrt((1-pan)/2); m[:len(y),1]+=y*v*np.sqrt((1+pan)/2)
    sf.write(f'ut/{navn}-solo.wav',(Y[0]/np.abs(Y[0]).max()*.8).astype(np.float32),R); sf.write(f'ut/{navn}-torr.wav',(m/np.abs(m).max()*.8).astype(np.float32),R)
    m=sosfilt(butter(2,70,'high',fs=R,output='sos'),m,axis=0); h=rom(); w=np.stack([fftconvolve(m[:,c],h[:,c])[:len(m)] for c in(0,1)],1); w*=np.sqrt((m**2).mean()/(w**2).mean()); ut=m*.8+w*(.25 if duett else .3)
    if not duett and not rop: # orgelet under
        import guide; guide.R=48000; b=60/s['bpm']; opp=s.get('opptakt',0); o=np.zeros(len(ut)*2+48000)
        def inn(y,t,v): i=int(max(t,0)*48000); y=y[:len(o)-i]; o[i:i+len(y)]+=y*v
        ch=s['ch'].split(); tot=max(q[2][-1][1]+q[2][-1][2] for q in noter(s,'S')[0]); k=0
        while k*s['bar']<tot-.5:
            r=RO[ch[k%len(ch)][0]]; j=k
            while (j+1)*s['bar']<tot-.5 and ch[(j+1)%len(ch)]==ch[k%len(ch)] and j-k<1: j+=1
            d=(j-k+1)*s['bar']*b*.98; t=1.0+(k*s['bar']+opp)*b
            inn(guide.org(r,d),t,.5); inn(guide.org(r-12 if r>43 else r,d),t,.3)
            k=j+1
        for p,v in(('S',.2),('A',.17),('T',.17)):
            for _,_,D in noter(s,p)[0]:
                for q,bs,d in D: inn(guide.org(q,d*b*.96),1.0+(bs+opp)*b,v)
        o=librosa.resample(o,orig_sr=48000,target_sr=R)[:len(ut)]; ow=fftconvolve(o,h[:,0])[:len(o)]; ow*=np.sqrt((o**2).mean()/(ow**2).mean()); O=o*.75+ow*.4; ut+=(O*np.sqrt((ut**2).mean()/(O**2).mean())*.27)[:,None]
    if rop or duett: ut=ut[int((.93 if rop else .8)*R):]
    ut/=np.abs(ut).max()*1.12; z=np.linspace(1,0,int(1.5*R)); ut=ut[:-int(1.2*R)]; ut[-len(z):]*=z[:,None]; f=f'ut/{navn}-{"duett" if duett else "kor"}.wav'; sf.write(f,ut.astype(np.float32),R); print(f,round(len(ut)/R,1),'s',flush=True)
NV=('Aoede','Kore','Puck','Orus','j-Aoede','j-Kore','j-Orus')
with Pool(4) as _p: A=dict(zip(NV,_p.map(analyse,NV)))
if __name__=='__main__':
    for a in sys.argv[1:]: lag(a.split(':')[0],':d' in a)
