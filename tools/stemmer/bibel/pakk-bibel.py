# Samler klippene fra klipp.py i én pakke per bibelhistorie og fører dem inn i voice/index.json. Kjøres etter pakk.py, som skriver index.json på nytt.
import hashlib,json,os,re,subprocess
from concurrent.futures import ThreadPoolExecutor as P
G='/home/user/GTA-Amen/voice'; os.makedirs('mp3',exist_ok=True); U=json.load(open('roller.json')); K={}
for f in os.listdir('klipp'):
    if f.endswith('.json'):
        n=f[:-5]; v='BO' if n.isdigit() else n.split('-')[0]
        for k,u in enumerate(json.load(open('klipp/'+f))): K[v,u['text']]=(f'klipp/{n}-{k}.wav',u)
def vid(w,t):
    h=2166136261
    for c in f'bibel:{w}|{t}': h=((h^ord(c))*16777619)&0xffffffff
    s=''
    while h: h,r=divmod(h,36); s='0123456789abcdefghijklmnopqrstuvwxyz'[r]+s
    return s
def enc(a):
    i,w=a; o=f'mp3/{i}.mp3'
    if not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(w): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','40k','-map_metadata','-1','-id3v2_version','0',o],check=True)
    return i,round(float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o],capture_output=True,text=True).stdout),2)
J=json.load(open(G+'/index.json')); gml=set(J.get('bib',{}).values()); ut={i for i,(n,_,_) in J['at'].items() if n in gml}
for d in (J['secs'],J['at']): [d.pop(i,None) for i in ut]
F={}; W={}; mangler=[]
for u in U:
    k=K.get((u['v'] if u['v']!='Charon' else 'Achird',u['text'])); i=vid(u['hvem'],u['text'])
    if not k: mangler.append((u['fn'],u['hvem'],u['text'])); continue
    if i not in W: W[i]=k[0]; F.setdefault(u['fn'],[]).append(i)
J['secs'].update(P(3).map(enc,W.items())); J['bib']={}
for f in os.listdir(G):
    if f.startswith('bibel-'): os.remove(f'{G}/{f}')
for fn,ids in F.items():
    X=[open(f'mp3/{i}.mp3','rb').read() for i in ids]; n=f"bibel-{fn}-{hashlib.sha1(b''.join(X)).hexdigest()[:6]}"; J['bib'][fn]=n; d=0
    for i,x in zip(ids,X): J['at'][i]=[n,d,len(x)]; d+=len(x)
    open(f'{G}/{n}.mp3','wb').write(b''.join(X))
json.dump(J,open(G+'/index.json','w'),separators=(',',':')); print(len(W),'replikker,',len(F),'historier,',sum(os.path.getsize(f'{G}/{n}.mp3') for n in J['bib'].values())//1024,'KB; mangler',len(mangler),mangler[:9])
