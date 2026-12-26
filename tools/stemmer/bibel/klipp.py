# klipp.py i: finner hver replikk i bolken med ordgjenkjenning og klipper midt i pausen mellom dem
import json,sys,subprocess,re,difflib,numpy as np
from faster_whisper import WhisperModel
i=sys.argv[1]; T=json.load(open('bolker.json'))[int(i)] if i.isdigit() else json.load(open('rollebolker.json'))[i]; R=24000; T=[t for t in T if re.search(r'\w',t)]
x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f'opptak/b{i}.wav','-ar',str(R),'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32)
y=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f'opptak/b{i}.wav','-ar','16000','-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32)
M=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=2)
import os; f_=f'opptak/ord-{i}.json'
if not os.path.exists(f_): s,_=M.transcribe(y,language='no',word_timestamps=True,condition_on_previous_text=False); json.dump([(w.word,w.start,w.end) for q in s for w in q.words],open(f_,'w'))
n=lambda t:re.sub(r'[^a-zæøåé0-9]','',t.lower()).replace('é','e'); W=[(n(w),p,q) for w,p,q in json.load(open(f_)) if n(w)]
a=''.join(w[0] for w in W); own=[k for k,w in enumerate(W) for _ in w[0]]; b=''.join(n(t) for t in T); m={}
for A,B,L in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks():
    for k in range(L): m[B+k]=own[A+k]
h=R//100; e=np.sqrt(np.convolve(x[:len(x)//h*h]**2,np.ones(h)/h,'same')[::h]); still=e<.006
def pause(t0,t1): # lengste stille stykke i vinduet
    lo,hi=max(0,int(t0*100)),min(len(e),int(t1*100)); best=(0,(lo+hi)//2); k=lo
    while k<hi:
        j=k
        while j<hi and still[j]: j+=1
        if j-k>best[0]: best=(j-k,(j+k)//2)
        k=max(j,k+1)
    return best
C=[0]; KORT=[]; P=[]; c=0
for t in T[:-1]:
    c+=len(n(t)); u=[m[k] for k in range(c-6,c) if k in m]; v=[m[k] for k in range(c,c+6) if k in m]; d,p=pause((W[u[-1]][2] if u else W[v[0]][1])-.45,(W[v[0]][1] if v else W[u[-1]][2])+.45)
    if d<25: KORT.append((len(C),pause((W[u[-1]][2] if u else W[v[0]][1])-1,(W[v[0]][1] if v else W[u[-1]][2])+1)[1]*h))
    P.append(d*10); C.append(p*h)
C.append(len(x))
def lik(p,q,t):
    z=np.interp(np.arange(0,q-p,1.5),np.arange(q-p),x[p:q]).astype(np.float32); s,_=M.transcribe(np.pad(z,4000),language='no',condition_on_previous_text=False); return difflib.SequenceMatcher(None,n(t),n(''.join(o.text for o in s)),autojunk=False).ratio()
if '--dp' in sys.argv:
    KORT=[]; Q=[]; k=0
    while k<len(e):
        j=k
        while j<len(e) and still[j]: j+=1
        if j-k>=7 and k>0 and j<len(e): Q.append((k,j))
        k=max(j,k+1)
    tale=sum(1 for v in still if not v)/100/len(b); cut=[(p+q)/200 for p,q in Q]; g=[c/R for c in C]; N=len(T); INF=1e9; pos=0; D=[{-1:(0,None)}]; ank=[]
    for t in T: pos+=len(n(t)); ank.append(sum(k in m for k in range(pos-8,pos+8))>=11)
    from functools import lru_cache
    @lru_cache(None)
    def tekst(i_,t0,t1): return difflib.SequenceMatcher(None,n(T[i_]),''.join(w[0] for w in W if t0-.15<=(w[1]+w[2])/2<=t1+.15),autojunk=False).ratio()
    for i_ in range(N):
        ny={}; ex=len(n(T[i_]))*tale
        for a_,(co,_) in D[-1].items():
            t0=0 if a_<0 else Q[a_][1]/100
            for z_ in (range(a_+1,len(Q)) if i_<N-1 else [len(Q)]):
                t1=Q[z_][0]/100 if z_<len(Q) else len(e)/100; d=t1-t0
                if d<=0: continue
                if d>ex*2.6+2.5: break
                f=co+3*abs(np.log(d/ex))**2*min(2,ex)+(0 if z_>=len(Q) else -4*min(.9,(Q[z_][1]-Q[z_][0])/100)+(2*min(3,abs(cut[z_]-g[i_+1])) if ank[i_] else 0))-9*tekst(i_,t0,t1)
                if f<ny.get(z_,(INF,))[0]: ny[z_]=(f,a_)
        D.append(ny)
    z_=len(Q); K=[]
    for i_ in range(N,0,-1): K.append(z_); z_=D[i_][z_][1]
    K=K[::-1]; C=[0]+[int(cut[z_]*R) for z_ in K[:-1]]+[len(x)]; P=[(Q[z_][1]-Q[z_][0])*10 for z_ in K[:-1]]
for k,p in KORT:
    if abs(p-C[k])<R*.05: continue
    v=[(lik(C[k-1],q,T[k-1])+lik(q,C[k+1],T[k]),q) if C[k-1]<q-R*.2<C[k+1]-R*.4 else (0,q) for q in (C[k],p)]; C[k]=int(146.2*R) if 'Særlig de andre' in T[k-1] else max(v)[1]; print('  kort pause etter',T[k-1][-30:],[round(o[0]/2,3) for o in v])
ut=[]; c=0
for k,t in enumerate(T):
    z=x[C[k]:C[k+1]]; q=np.flatnonzero(np.abs(z)>.008); z=z[max(0,q[0]-1200):q[-1]+2400]; c0,c=c,c+len(n(t)); g=' '.join(w[0] for w in W if C[k]/R-.1<=(w[1]+w[2])/2<=C[k+1]/R+.1); r=difflib.SequenceMatcher(None,n(t),g.replace(' ',''),autojunk=False).ratio(); ut.append(dict(text=t,p=round(r,3),s=round(len(z)/R,2),hort=g)); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(R),'-ac','1','-i','-',f'klipp/{i}-{k}.wav'],input=z.astype(np.float32).tobytes())
json.dump(ut,open(f'klipp/{i}.json','w'),ensure_ascii=False); print(i,len(T),'replikker, korteste pauser (ms)',sorted(P)[:5]); [print('  ?',u['p'],u['s'],u['text'],'|',u['hort']) for u in ut if u['p']<.9 or not .035<u['s']/len(u['text'])<.14]
