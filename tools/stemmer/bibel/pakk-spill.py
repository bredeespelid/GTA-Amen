# Samler Google-stemmene for filmscenene og samtalene i byen: én pakke per scene og tolv og tolv replikker for byen. Kjøres når ALLE personene er lest inn (spill.py) og klippet (klipp.py S<person>-<del> --dp).
# ferdig/ har klippene som alt er klare, så de ikke må leses inn på nytt. Bibelpakkene i voice/ blir stående.
import hashlib,json,os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor as P
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/../../../voice'; F=H+'/ferdig'; os.makedirs(F,exist_ok=True); L=list({l['id']:l for l in json.load(open(H+'/linjer.json'))}.values()); K={}
if os.path.isdir('klipp'):
    for f in sorted(os.listdir('klipp')):
        if f[0]=='S' and f.endswith('.json'):
            for k,u in enumerate(json.load(open('klipp/'+f))): K[f[1:].split('-')[0],u['text']]=f'klipp/{f[:-5]}-{k}.wav'
def enc(l):
    o=f"{F}/{l['id']}.mp3"; w=K.get(('j' if l['who']=='jl' else l['who'],l['text']))
    if w and (not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(w)): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','40k','-map_metadata','-1','-id3v2_version','0',o],check=True)
    if not os.path.exists(o): return l['id'],None
    return l['id'],round(float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o],capture_output=True,text=True).stdout),2)
S={i:s for i,s in P(3).map(enc,L) if s}; mangler=[l for l in L if l['id'] not in S]; print(len(S),'klare, mangler',len(mangler),{l['who'] for l in mangler})
if mangler and '--likevel' not in sys.argv: sys.exit('Ikke pakket: vent til alle er lest inn, så gamle og nye stemmer ikke blandes')
J=json.load(open(G+'/index.json')); bib=set(J['bib'].values()); at={i:a for i,a in J['at'].items() if a[0] in bib}; secs={i:J['secs'][i] for i in at}; secs.update(S); B={}; sc={}; by=[l for l in L if l['id'] in S and l['scene']=='prat']
for l in L:
    if l['id'] in S and l['scene']!='prat': B.setdefault(l['scene'],[]).append(l['id']); sc.setdefault(l['scene'],[]).append(l['id'])
for i,l in enumerate(by): B.setdefault(f'by{i//12}',[]).append(l['id'])
keep={n+'.mp3' for n in bib}|{'index.json'}
for n,ids in B.items():
    X=[open(f'{F}/{i}.mp3','rb').read() for i in ids]; n=n.replace('å','a').replace('ø','o').replace('æ','ae')+'-'+hashlib.sha1(b''.join(X)).hexdigest()[:6]; keep.add(n+'.mp3'); d=0
    for i,x in zip(ids,X): at[i]=[n,d,len(x)]; d+=len(x)
    open(f'{G}/{n}.mp3','wb').write(b''.join(X))
order={n:sc[n] for n in J['scenes'] if n in sc}; order.update(sc)
json.dump({'scenes':order,'secs':secs,'at':at,'bib':J['bib']},open(G+'/index.json','w'),separators=(',',':'))
for f in os.listdir(G):
    if f not in keep: os.remove(f'{G}/{f}')
print(len(B),'pakker',sum(os.path.getsize(f'{G}/{f}') for f in os.listdir(G))//1024,'KB')
