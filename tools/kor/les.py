import json,subprocess,base64,os,sys,time
from sang import SANG,tekst
T=[]
for s in SANG.values():
    for l in s['linjer']:
        t=tekst(l); t=t[0].upper()+t[1:]+'.'
        if t not in T: T.append(t)
json.dump(T,open('kor/linjer.json','w'),ensure_ascii=False); print(len(T),sum(map(len,T)))
for v in sys.argv[1:]:
    o=f'kor/{v}.wav'
    if os.path.exists(o): continue
    json.dump({'contents':[{'parts':[{'text':'\n\n'.join(T)}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':v}}}}},open('kor/f.json','w'))
    d=json.loads(subprocess.run(['curl','-s','--max-time','200','-H','@../gem/h.txt','-H','Content-Type: application/json','-d','@kor/f.json','https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent'],capture_output=True,text=True).stdout or '{"error":"tomt"}')
    if 'error' in d: print(v,json.dumps(d)[:200]); break
    b=b''.join(base64.b64decode(q['inlineData']['data']) for q in d['candidates'][0]['content']['parts'] if 'inlineData' in q)
    if b[:4]!=b'RIFF': b=subprocess.run(['ffmpeg','-loglevel','error','-f','s16le','-ar','24000','-ac','1','-i','-','-f','wav','-'],input=b,capture_output=True).stdout
    open(o,'wb').write(b); print(v,len(b)//48000,'s',flush=True); time.sleep(5)
