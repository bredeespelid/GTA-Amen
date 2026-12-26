# Bytter stemmene i noen få filmscener som er helt ferdige: python3 pakk-scener.py opening byen kallet (kjøres i mappa med klipp/, som pakk-spill.py). Resten av voice/ blir stående.
import hashlib,json,os,subprocess,sys
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/../../../voice'; F=H+'/ferdig'; K={}; L=json.load(open(H+'/linjer.json')); J=json.load(open(G+'/index.json'))
for f in sorted(os.listdir('klipp')):
    if f[0]=='S' and f.endswith('.json'):
        for k,u in enumerate(json.load(open('klipp/'+f))): K[f[1:].split('-')[0],u['text']]=f'klipp/{f[:-5]}-{k}.wav'
for sc in sys.argv[1:]:
    ids=J['scenes'][sc]; X=[]
    for i in ids:
        o=f'{F}/{i}.mp3'; l=next(l for l in L if l['id']==i); w=K.get((l['who'],l['text']))
        if not os.path.exists(o): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','40k','-map_metadata','-1','-id3v2_version','0',o],check=True)
        X.append(open(o,'rb').read()); J['secs'][i]=round(float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o],capture_output=True,text=True,check=True).stdout),2)
    n=f'{sc}-'+hashlib.sha1(b''.join(X)).hexdigest()[:6]; gml=J['at'][ids[0]][0]; d=0
    for i,x in zip(ids,X): J['at'][i]=[n,d,len(x)]; d+=len(x)
    open(f'{G}/{n}.mp3','wb').write(b''.join(X)); brukt={a[0] for a in J['at'].values()}
    if gml not in brukt: os.remove(f'{G}/{gml}.mp3')
    print(sc,len(ids),'replikker',d//1024,'KB',gml,'->',n)
json.dump(J,open(G+'/index.json','w'),separators=(',',':'))
