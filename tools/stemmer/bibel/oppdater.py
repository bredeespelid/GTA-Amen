# oppdaterer linjer.json fra scenene og småpraten, og henter ferdige klipp ut av dagens pakker
import re,json,os
H='/home/user/GTA-Amen/'; P=H+'tools/stemmer/bibel/linjer.json'; L=json.load(open(P)); J=json.load(open(H+'voice/index.json')); T=json.load(open('nye.json'))
def vid(w,t):
    h=2166136261
    for c in f'{w}|{t}': h=((h^ord(c))*16777619)&0xffffffff
    s='';d='0123456789abcdefghijklmnopqrstuvwxyz'
    while h: s=d[h%36]+s; h//=36
    return s
assert all(vid(l['who'],l['text'])==l['id'] for l in L)
F=H+'tools/stemmer/bibel/ferdig/'; os.makedirs(F,exist_ok=True)
for l in L:
    if l['id'] in J['at'] and not os.path.exists(F+l['id']+'.mp3'): n,o,k=J['at'][l['id']]; open(F+l['id']+'.mp3','wb').write(open(H+f'voice/{n}.mp3','rb').read()[o:o+k])
FIL=[f for f in('src/scenes.js','src/pave.js','src/lys.js') if os.path.exists(H+f)]; kilde='\n'.join(open(H+f).read() for f in FIL); sm=''.join(open(H+f).read() for f in('src/prat.js','src/pave.js','src/lys.js') if os.path.exists(H+f))
gml={(l['who'],l['text']):l for l in L}; ny=[]; scene=None
# replikker i scenene, i den rekkefølgen de sies
R={}
for m in re.finditer(r"^  '?([a-zæøå]+)'?: \{ (?:id|hour|clock)|S\.say\('(\w+)', '((?:[^'\\]|\\.)*)'",kilde,re.M):
    if m[1]: scene=m[1]
    else: R.setdefault(scene,[]).append((m[2],m[3].replace("\\'","'")))
nye={(w,t) for w in T for t in T[w]}; inn=0
for sc,S in R.items():
    for i,(w,t) in enumerate(S):
        if (w,t) in gml or (w,t) not in nye: continue
        e=dict(id=vid(w,t),scene=sc,who=w,text=t,feel=''); f=next((gml[q] for q in reversed(S[:i]) if q in gml and gml[q]['scene']==sc),None); at=L.index(f)+1 if f else len(L); L.insert(at,e); gml[w,t]=e; inn+=1
for w,t in sorted(nye):
    if (w,t) not in gml and t in sm: L.append(dict(id=vid(w,t),scene='prat',who=w,text=t,feel='')); gml[w,t]=L[-1]; inn+=1
alle={q for S in R.values() for q in S}; ut=[l for l in L if l['scene']!='prat' and (l['who'],l['text']) not in alle and l['text'] not in kilde]; print('nye',inn,'ut',[l['text'] for l in ut]); L=[l for l in L if l not in ut]
print('ikke brukt ennå',len([q for q in nye if q not in gml])); json.dump(L,open(P,'w'),ensure_ascii=False); json.dump(L,open('../tts/linjer.json','w'),ensure_ascii=False)
