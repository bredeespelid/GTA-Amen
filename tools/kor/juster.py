# finner når hver stavelse blir sagt i opplesningene (tvungen CTC-justering)
import json,re,sys,numpy as np,torch,soundfile as sf,librosa
from transformers import Wav2Vec2ForCTC
from sang import SANG,tekst
torch.set_num_threads(3); mdl={l:(Wav2Vec2ForCTC.from_pretrained(f'ctc-{l}').eval(),json.load(open(f'ctc-{l}/vocab.json'))) for l in('no','en')}
T=json.load(open('kor/linjer.json')); lin={}
for s in SANG.values():
    for l in s['linjer']: t=tekst(l); lin[t[0].upper()+t[1:]+'.']=([q for q,_ in l if q],s['lang'])
def lp(x,l):
    m,V=mdl[l]; x=(x-x.mean())/(x.std()+1e-7)
    with torch.no_grad(): return torch.log_softmax(m(torch.tensor(x,dtype=torch.float32)[None]).logits[0],-1).numpy()
def rett(P,ids,blank): # viterbi: rute for hvert tegn
    T_,N=len(P),len(ids); S=2*N+1; sym=[blank]+[q for i in ids for q in(i,blank)]; D=np.full((T_,S),-1e9); B=np.zeros((T_,S),int); D[0,0]=P[0,blank]; D[0,1]=P[0,ids[0]]
    for t in range(1,T_):
        for s in range(S):
            c=[(D[t-1,s],s)]+([(D[t-1,s-1],s-1)] if s else [])+([(D[t-1,s-2],s-2)] if s>1 and s%2 and sym[s]!=sym[s-2] else []); b=max(c); D[t,s]=b[0]+P[t,sym[s]]; B[t,s]=b[1]
    s=S-1 if D[-1,S-1]>D[-1,S-2] else S-2; path=[s]
    for t in range(T_-1,0,-1): s=B[t,s]; path.append(s)
    path=path[::-1]; return [[t for t,q in enumerate(path) if q==2*i+1] for i in range(N)]
def tegn(sy,l):
    V=mdl[l][1]; ut=[]; eier=[]
    for i,q in enumerate(sy):
        if i and q[0]!='-': ut.append(V['|']); eier.append(-1)
        for c in q.strip('-').replace('_',"'"):
            c=c.lower() if l=='no' else c.upper()
            if c in V: ut.append(V[c]); eier.append(i)
    return ut,eier
for v in sys.argv[1:]:
    if v[:2]=='j-': T=['Halleluja.','Amen.','Halleluja.','Amen.']
    x,_=librosa.load(f'kor/{v}.wav',sr=16000)
    # grovt: hele opplesningen mot hele teksten med den norske modellen, i biter på 20 s
    al=[]; ei=[]
    for k,t in enumerate(T):
        for w in t.split():
            q=re.sub('[^a-zæøå]','',w.lower()); al+=[mdl['no'][1][c] for c in q]+[mdl['no'][1]['|']]; ei+=[k]*(len(q)+1)
    P=np.concatenate([lp(x[i:i+320000],'no') for i in range(0,len(x),320000) if len(x)-i>4000]); bl=mdl['no'][1]['[PAD]']; sym=np.array([bl]+[q for i in al for q in(i,bl)]); S_=len(sym); D=np.full(S_,-1e9); D[0]=0; Bk=np.zeros((len(P),S_),np.int64)
    ok2=np.zeros(S_,bool); ok2[3::2]=sym[3::2]!=sym[1:-2:2]
    for t in range(len(P)):
        d1=np.concatenate([[-1e9],D[:-1]]); d2=np.where(ok2,np.concatenate([[-1e9]*2,D[:-2]]),-1e9); A=np.stack([D,d1,d2]); q=A.argmax(0); Bk[t]=q; D=A.max(0)+P[t,sym]
    s_=S_-1; path=[]
    for t in range(len(P)-1,-1,-1): path.append(s_); s_-=int(Bk[t,s_])
    path=np.array(path[::-1]); ki=np.array([ei[(q-1)//2] if q%2 else -1 for q in path]); fr=[np.flatnonzero(ki==k) for k in range(len(T))]; e=librosa.feature.rms(y=x,frame_length=640,hop_length=320)[0]; cut=[0]
    for k in range(1,len(T)): # kuttet legges midt i den lengste stille biten mellom linjene
        a_,b_=fr[k-1][len(fr[k-1])*2//3],fr[k][len(fr[k])//3]; st=e[a_:b_]<e.max()*.03; best=(0,(a_+b_)//2); r0=None
        for i,q in enumerate(list(st)+[False]):
            if q and r0 is None: r0=i
            if not q and r0 is not None: best=max(best,(i-r0,a_+(i+r0)//2)); r0=None
        cut.append(int(best[1])*320)
    cut.append(len(x)); ut={}; tot=[]
    for k,t in enumerate(T):
        y=x[cut[k]:cut[k+1]]; sy,l=lin[t]; P=lp(y,l); a,eier=tegn(sy,l); V=mdl[l][1]; blank=V.get('[PAD]',V.get('<pad>')); F=rett(P,a,blank); sk=np.mean([P[f,q].mean() for f,q in zip(F,a)]); tot.append(sk); S=[]
        for i in range(len(sy)): f=[g for g,o in zip(F,eier) if o==i]; S.append([f[0][0]*.02+cut[k]/16000,f[-1][-1]*.02+.02+cut[k]/16000])
        ut[t]=dict(fra=cut[k]/16000,til=cut[k+1]/16000,stav=S,skår=float(sk))
    json.dump(ut,open(f'kor/{v}.json','w'),ensure_ascii=False); print(v,'snitt',round(float(np.mean(tot)),2),'verst',sorted((round(float(q),2),t) for q,t in zip(tot,T))[:3],flush=True)
