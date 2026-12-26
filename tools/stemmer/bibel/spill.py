# spill.py: leser inn replikkene i filmscenene og samtalene, én person per forespørsel. Hver person har fast stemme og modell.
import json,sys,subprocess,base64,os
L=list({l['id']:l for l in json.load(open('../tts/linjer.json'))}.values()); LITE,BEST='gemini-3.8-flash-lite-tts','gemini-3.8-flash-tts'
ST={'j':('Puck',BEST,4),'l':('Aoede',BEST,4),'b':('Sulafat',LITE,1),'m':('Algenib',LITE,1),'radio':('Rasalgethi',LITE,1),'g':('Gacrux',LITE,1),'t':('Zephyr',LITE,1)}
B=json.load(open('rollebolker.json')); PL=[]
for w,(v,mo,N) in ST.items():
    T=list(dict.fromkeys(l['text'] for l in L if l['who']==w or (w=='j' and l['who']=='jl'))); tot=sum(map(len,T)); c=0; D=[[] for _ in range(N)]
    for t in T: D[min(N-1,c*N//tot)].append(t); c+=len(t)
    for k,d in enumerate(D): B[f'S{w}-{k}']=d; PL.append((f'S{w}-{k}',v,mo))
json.dump(B,open('rollebolker.json','w'),ensure_ascii=False)
for i,v,mo in PL:
    o=f'opptak/b{i}'
    if os.path.exists(o+'.wav') or (len(sys.argv)>1 and not any(i.startswith('S'+a) for a in sys.argv[1:])): continue
    json.dump({'contents':[{'parts':[{'text':'\n\n'.join(B[i])}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':v}}}}},open(o+'.json','w'))
    d=json.loads(subprocess.run(['curl','-s','--max-time','400','-H','@h.txt','-H','Content-Type: application/json','-d','@'+o+'.json',f'https://generativelanguage.googleapis.com/v1beta/models/{mo}:generateContent'],capture_output=True,text=True).stdout or '{"error":"tidsavbrudd"}')
    if 'error' in d or 'content' not in d['candidates'][0]: print(i,mo,'FEIL',json.dumps(d)[:700],flush=True); break
    k=d['candidates'][0]; p=[q['inlineData'] for q in k['content']['parts'] if 'inlineData' in q]; b=b''.join(base64.b64decode(q['data']) for q in p)
    if b[:4]!=b'RIFF': b=subprocess.run(['ffmpeg','-loglevel','error','-f','s16le','-ar','24000','-ac','1','-i','-','-f','wav','-'],input=b,capture_output=True).stdout
    open(o+'.wav','wb').write(b); print(i,v,len(B[i]),'replikker',sum(map(len,B[i])),'tegn',len(b)//48000,'s',k.get('finishReason'),p[0]['mimeType'],flush=True)
