import json,os,subprocess,sys
G='/home/user/GTA-Amen/voice'; os.makedirs(G,exist_ok=True); L=json.load(open('linjer.json')); R=json.load(open('takes/res.json')); [r.update(p=1) for r in R.values() if r['h'].replace('Lidia','Lydia').strip('.!? ')=='Lydia']; from concurrent.futures import ThreadPoolExecutor as P
ok=[l for l in L if l['id'] in R and R[l['id']]['p']>=.88]; T="silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04"
def enc(l):
    o=f"{G}/{l['id']}.mp3"
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(f"takes/{l['id']}.wav"): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f"takes/{l['id']}.wav",'-af',f"{T},areverse,{T},areverse,loudnorm=I=-17:TP=-2:LRA=7",'-ar','24000','-ac','1','-b:a','40k',o],check=True)
    d=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o],capture_output=True,text=True).stdout; return l['id'],round(float(d),2)
secs=dict(P(4).map(enc,ok)); sc={}
for l in ok:
    if l['scene']!='prat': sc.setdefault(l['scene'],[]).append(l['id']) # samtalene hentes når de trengs
json.dump({'scenes':sc,'secs':secs},open(G+'/index.json','w'),separators=(',',':')); keep={i+'.mp3' for i in secs}|{'index.json'}
for f in os.listdir(G):
    if f not in keep: os.remove(f'{G}/{f}')
print(len(ok),'av',len(L),'pakket;',sum(os.path.getsize(f'{G}/{f}') for f in os.listdir(G))//1024,'KB'); [print('UTEN LYD',l['scene'],l['who'],R[l['id']]['p'],l['text'],'|',R[l['id']]['h']) for l in L if l['id'] in R and R[l['id']]['p']<.88]
