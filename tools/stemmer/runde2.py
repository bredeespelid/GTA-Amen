from studio import *
REF={'j':'jonas','l':'lydB','b':'bodil','m':'magnus','g':'gunvor','t':'tone','radio':'radio','jl':'jonas'}
EX={'sint':.75,'glad':.65,'ler':.75,'varm':.55,'trist':.4,'alvor':.4,'undrer':.55}
D='takes/res.json'; R=json.load(open(D)) if os.path.exists(D) else {}
import fcntl
torch.set_num_threads(2)
def lagre(i,r):
    with open('takes/lås','w') as f:
        fcntl.flock(f,fcntl.LOCK_EX); X=json.load(open(D)); X[i]=r; json.dump(X,open(D+'.tmp','w'),ensure_ascii=False); os.replace(D+'.tmp',D); return X
LL=json.load(open('linjer.json'))
A=[a for a in sys.argv[1:] if '/' in a]; k0,n0=map(int,A[0].split('/')) if A else (0,1)
for l in LL[k0::n0]:
    R=json.load(open(D))
    if l['id'] not in R or R[l['id']]['p']>=.9 or R[l['id']].get('r2'): continue
    best=(None,'',R[l['id']]['p']); t0=time.time(); n=len(norm(l['text']))
    for k,(cfg,temp) in enumerate([(.5,.55),(.3,.65),(.5,.75),(.5,.6),(.4,.75)]):
        try: w,h,p=opptak(REF[l['who']],l['text'],EX.get(l['feel'],.5),cfg,200+k,temp)
        except Exception as e: print('feil',e,flush=True); continue
        s=w.shape[-1]/m.sr
        if s>2+n*.6: p-=.3 # hale med støy eller gjentakelse
        if p>best[2]: best=(w,h,p)
        if p>=.94 or (n<=2 and p>=.8): break
    if best[0] is None: lagre(l['id'],dict(R[l['id']],r2=1)); continue
    ta.save(f"takes/{l['id']}.wav",best[0],m.sr); R=lagre(l['id'],dict(p=round(best[2],3),h=best[1],n=k+1,s=round(best[0].shape[-1]/m.sr,2),r2=1))
    print('R2',l['scene'],l['who'],R[l['id']]['p'],k+1,'opptak',round(time.time()-t0),'s |',l['text'],'|',best[1],flush=True)
