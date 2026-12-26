# les.py: leser inn alle fortellerreplikkene i seks bolker, uten regibeskjed (modellen leser den ellers høyt)
import json,sys,subprocess,base64,os
U=json.load(open('../tts/bibel-raa.json')); L=list(dict.fromkeys(u['text'] for u in U if u['hvem']=='BO')); N=6; tot=sum(map(len,L)); B=[[] for _ in range(N)]; c=0
for t in L: B[min(N-1,c*N//tot)].append(t); c+=len(t)
json.dump(B,open('bolker.json','w'),ensure_ascii=False)
for i in map(int,sys.argv[1:]):
    o=f'opptak/b{i}'
    if os.path.exists(o+'.wav'): continue
    json.dump({'contents':[{'parts':[{'text':'\n\n'.join(B[i])}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':'Sulafat'}}}}},open(o+'.json','w'))
    d=json.loads(subprocess.run(['curl','-s','--max-time','110','-H','@h.txt','-H','Content-Type: application/json','-d','@'+o+'.json','https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent'],capture_output=True,text=True).stdout or '{"error":"tidsavbrudd"}')
    if 'error' in d: print(i,'FEIL',json.dumps(d['error'])[:900]); break
    k=d['candidates'][0]; b=b''.join(base64.b64decode(p['inlineData']['data']) for p in k['content']['parts'] if 'inlineData' in p); open(o+'.wav','wb').write(b); print(i,len(B[i]),'replikker',sum(map(len,B[i])),'tegn',len(b)//48000,'s',k.get('finishReason'),b[:4])
