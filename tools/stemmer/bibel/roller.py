import json,collections
U=json.load(open('../tts/bibel-raa.json')); 
for u in U: u['hvem']=u['hvem'].replace("\\'","'")
X=lambda fn,h,*t:[dict(fn=fn,hvem=h,text=a) for a in t]
U+=X('jona','Jona','Jeg ropte fra dypet, og du hørte meg.','Tang rundt hodet, vann over alt. Og likevel er du her.','Jeg skal gjøre det jeg har lovet. Hjelpen kommer fra deg.')
U+=X('samuel','Samuel','Her er jeg! Du ropte?','Her er jeg! Du ropte jo.','Her er jeg. Og nå er jeg helt sikker på at du ropte.')+X('samuel','Eli','Jeg? Nei. Legg deg igjen.','Mmf. Nei, gutten min. Sov.','Vent nå litt. Kanskje det ikke er meg du hører.')
U+=X('samson','Dalila','Hva er det som gjør deg så sterk?','Du lurte meg. Si det nå, da.','Du ler av meg. Hva er det, egentlig?')
U+=X('jul','Husfaren','Fullt! Tanta mi sover i trappa.')+X('jul','Vertinnen','Her ligger fetterne tre i bredden. Beklager.')+X('jul','Den gamle','Huset er fullt. Men i stallen er det tørt og lunt. Ta den.')
U+=X('berg','Jesus','Salige er de som sørger,','Salige er de som skaper fred,')
import re; s=open('/home/user/GTA-Amen/src/bible6.js').read(); sal=re.findall(r"'(Salige er [^']*)'",s); U+=X('berg','Jesus',*[t for t in dict.fromkeys(sal) if t not in('Salige er de som sørger,','Salige er de som skaper fred,')])
KV={'Maria':'Kore','Eva':'Leda','Maria Magdalena':'Leda','Ester':'Leda','Sara':'Gacrux','Dalila':'Kore','No\'omi':'Gacrux','Rut':'Leda','Orpa':'Kore','Rebekka':'Gacrux','Marta':'Gacrux','Rahab':'Kore','Mirjam':'Kore','Salome':'Gacrux','Datteren':'Leda','Kvinnen':'Kore','Den ene kvinnen':'Kore','Den andre kvinnen':'Leda','Vertinnen':'Gacrux','Gutten':'Leda','Gjetergutten':'Leda','Samuel':'Leda','Engelen':'Gacrux','Engel':'Kore','Spøkefuglen':'Puck','Slangen':'Umbriel'}
GUD={'Gud','En stemme fra himmelen','En stemme','Goliat','Kong Nebukadnesar','Farao','Kong Herodes','Haman','Offiseren','Gartneren'}
GAMLE={'Eli','Isak','Noah','Abraham','Jakob','Moses','Faren','Den gamle','Den vise mannen','Kong Salomo','Mordekai','Kong Dareios','Elia','Kjøkemesteren','Byggmesteren','Josef fra Arimatea','Den skriftlærde','Rådgiveren'}
MENN=['Orus','Puck','Achird','Algenib','Umbriel','Charon']; ST={}
for fn in dict.fromkeys(u['fn'] for u in U):
    R=collections.Counter(u['hvem'] for u in U if u['fn']==fn and u['hvem']!='BO'); b=collections.Counter()
    for h in sorted(R,key=lambda h:(h!='Jesus',h not in KV,h not in GUD,h not in GAMLE,-R[h])):
        v='Achird' if h=='Jesus' else KV.get(h)
        if not v:
            o=(['Algenib'] if h in GUD else ['Umbriel'] if h in GAMLE and not (fn=='jakob' and h=='Jakob') else [])+([] if h!='Peter' else ['Orus'])+MENN; v=min(o,key=lambda q:(b[q],o.index(q)))
        b[v]+=1; ST[fn,h]=v
for u in U: u['v']='BO' if u['hvem']=='BO' else ST[u['fn'],u['hvem']]
# samme person og samme tekst i to historier: én stemme
sett={}
for u in U: u['v']=sett.setdefault((u['hvem'],u['text']),u['v'])
json.dump(U,open('roller.json','w'),ensure_ascii=False)
L=collections.defaultdict(dict)
for u in U:
    if u['v']!='BO': L[u['v']][u['text']]=1
json.dump({v:list(t) for v,t in L.items()},open('stemmer.json','w'),ensure_ascii=False)
print({v:(len(t),sum(map(len,t))) for v,t in L.items()}); print(sal)
for fn in ('josef','eden','jakob','jona','elia','damaskus'): print(fn,{h:v for (f,h),v in ST.items() if f==fn})
