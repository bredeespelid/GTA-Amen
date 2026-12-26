# les2.py: leser inn de andre rollene, én stemme per forespørsel. Stopper når dagens kvote er brukt opp, og fortsetter der den slapp.
import json,sys,subprocess,base64,os
S=json.load(open('stemmer.json')); S['Achird']+=S.pop('Charon',[]); o=S.pop('Orus'); h=len(o)//2; S['Orus-0'],S['Orus-1']=o[:h],o[h:]
json.dump(S,open('rollebolker.json','w'),ensure_ascii=False)
for i in sys.argv[1:] or ['Achird','Orus-0','Orus-1','Umbriel','Puck','Algenib','Leda','Gacrux','Kore']:
    o=f'opptak/b{i}'
    if os.path.exists(o+'.wav'): continue
    json.dump({'contents':[{'parts':[{'text':'\n\n'.join(S[i])}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':i.split('-')[0]}}}}},open(o+'.json','w'))
    d=json.loads(subprocess.run(['curl','-s','--max-time','170','-H','@h.txt','-H','Content-Type: application/json','-d','@'+o+'.json','https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent'],capture_output=True,text=True).stdout or '{"error":"tidsavbrudd"}')
    if 'error' in d: print(i,'FEIL',json.dumps(d['error'])[:1100],flush=True); break
    k=d['candidates'][0]; b=b''.join(base64.b64decode(p['inlineData']['data']) for p in k['content']['parts'] if 'inlineData' in p); open(o+'.wav','wb').write(b); print(i,len(S[i]),'replikker',sum(map(len,S[i])),'tegn',len(b)//48000,'s',k.get('finishReason'),flush=True)
