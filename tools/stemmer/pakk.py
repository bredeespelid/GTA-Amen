# Gjør opptakene om til mp3 og samler dem i pakker: én per filmscene, og tolv og tolv replikker for samtalene i byen.
# index.json sier hvor i pakken hver replikk ligger. En mp3 kan klippes rett ut av pakken og spilles som den er.
import hashlib,json,os,subprocess
from concurrent.futures import ThreadPoolExecutor as P
G='/home/user/GTA-Amen/voice'; K='enk'; os.makedirs(G,exist_ok=True); os.makedirs(K,exist_ok=True); L=json.load(open('linjer.json')); R=json.load(open('takes/res.json')); [r.update(p=1) for r in R.values() if r['h'].replace('Lidia','Lydia').strip('.!? ')=='Lydia']
GODE={'Hm.','Ja?','HIMMELFERD!','Verge bak oss!','På tide.','Måker de fortauene i Oslo?','Hvilket bryllup?'} # riktig lest, men ordgjenkjenneren staver dem annerledes
T="silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04"; ok=list({l['id']:l for l in reversed(L) if l['id'] in R and (R[l['id']]['p']>=.88 or l['text'] in GODE)}.values())[::-1]
def enc(l):
    o=f"{K}/{l['id']}.mp3"
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(f"takes/{l['id']}.wav"): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f"takes/{l['id']}.wav",'-af',f"{T},areverse,{T},areverse,loudnorm=I=-17:TP=-2:LRA=7",'-ar','24000','-ac','1','-b:a','40k','-map_metadata','-1','-id3v2_version','0',o],check=True)
    d=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o],capture_output=True,text=True).stdout; return l['id'],round(float(d),2)
secs=dict(P(2).map(enc,ok)); B={}; sc={}; at={}; by=[l for l in ok if l['scene']=='prat']
for l in ok:
    if l['scene']!='prat': sc.setdefault(l['scene'],[]).append(l['id']); B.setdefault(l['scene'],[]).append(l['id'])
for i,l in enumerate(by): B.setdefault(f'by{i//12}',[]).append(l['id'])
keep={'index.json'}
for n,ids in B.items():
    d=b''
    X=[open(f'{K}/{i}.mp3','rb').read() for i in ids]; n+='-'+hashlib.sha1(b''.join(X)).hexdigest()[:6]; keep.add(n+'.mp3') # nytt innhold gir nytt navn, så ingen får gamle filer fra mellomlageret
    for i,x in zip(ids,X): at[i]=[n,len(d),len(x)]; d+=x
    open(f'{G}/{n}.mp3','wb').write(d)
json.dump({'scenes':sc,'secs':secs,'at':at},open(G+'/index.json','w'),separators=(',',':'))
for f in os.listdir(G):
    if f not in keep and not f.startswith("bibel-"): os.remove(f'{G}/{f}')
print(len(ok),'av',len({l['id'] for l in L}),'replikker i',len(B),'pakker;',sum(os.path.getsize(f'{G}/{f}') for f in os.listdir(G))//1024,'KB'); [print('UTEN LYD',l['scene'],l['who'],R[l['id']]['p'],l['text'],'|',R[l['id']]['h']) for l in L if l['id'] in R and R[l['id']]['p']<.88]
