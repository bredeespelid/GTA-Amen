# Hver sang: linjer av (stavelse, [(tone, slag), ...]). '-' foran = samme ord som forrige. P(x) = pause
def L(s):
    ut=[]
    for q in s.split():
        if q.startswith('P'): ut.append(('',[(None,float(q[1:]))])); continue
        t,n=q.split('|'); ut.append((t.replace('_',"'"),[(int(a.split(':')[0]),float(a.split(':')[1])) for a in n.split('+')]))
    return ut
SANG={
'bli':dict(bpm=76,bar=4,lang='no',ch='F C Dm B F B C F',linjer=[
 L('Bli|69:1.5 her|67:.5 nå|65:2 bli|67:1.5 en|65:.5 stund|64:2'),L('nat|65:1 -ta|69:1 er|72:2 lang|70:1.5 og|69:.5 kald|67:2'),L('Snø|69:1.5 -en|67:.5 fal|65:1 -ler|72:1 stil|74:1.5 -le|72:.5 her|72:2'),L('bli|70:1 til|69:1 det|67:1 er|65:1 lyst|65:4'),
 L('Dø|69:1.5 -ra|67:.5 står|65:2 all|67:1.5 -tid|65:.5 på|64:2'),L('gløtt|65:1 for|69:1 deg|72:2 år|70:1.5 for|69:.5 år|67:2'),L('Sett|69:1.5 deg|67:.5 ned|65:1 og|72:1 syng|74:1.5 med|72:.5 oss|72:2'),L('bli|70:1 til|69:1 det|67:1 er|65:1 lyst|65:4')]),
'glade':dict(bpm=84,bar=3,lang='no',ch='C C C C G G C C F F C C F F C C G G C C C G C C',linjer=[
 L('Gla|67:1.5+69:.5 -de|67:1 jul|64:3 hel|67:1.5 -li|69:.5 -ge|67:1 jul|64:3'),L('Eng|74:2 -ler|74:1 da|71:2 -ler|71:1 ned|72:2 i|72:1 skjul|67:3'),L('Hit|69:2 de|69:1 fly|72:1.5 -ver|71:.5 med|69:1 pa|67:1.5 -ra|69:.5 -dis|67:1 -grønt|64:3'),L('hvor|69:2 de|69:1 ser|72:1.5 hva|71:.5 for|69:1 Gud|67:1.5+69:.5 er|67:1 skjønt|64:3'),L('Lønn|74:2 -lig|74:1 i|77:1.5 -blant|74:.5 oss|71:1 de|72:3 går|76:3'),L('lønn|72:1.5 -lig|67:.5 i|64:1 -blant|67:1.5 oss|65:.5 de|62:1 går|60:6')]),
'grace':dict(bpm=80,bar=3,lang='en',opptakt=1,ch='G G C G G Em D D G G C G G D G G',linjer=[
 L('A|62:1 -ma|67:2 -zing|71:.5+67:.5 grace|71:2 how|69:1 sweet|67:2 the|64:1 sound|62:2'),L('that|62:1 saved|67:2 a|71:.5+67:.5 wretch|71:2 like|69:1 me|74:5'),L('I|71:1 once|74:2 was|71:.5+67:.5 lost|71:2 but|69:1 now|67:2 am|64:1 found|62:2'),L('was|62:1 blind|67:2 but|71:.5+67:.5 now|71:2 I|69:1 see|67:6')]),
'saints':dict(bpm=126,bar=4,lang='en',ch='C C C C C C C G C C C F C C G C',linjer=[
 L('P1 Oh|60:1 when|64:1 the|65:1 saints|67:4 P1 go|60:1 mar|64:1 -ching|65:1 in|67:4'),L('P1 oh|60:1 when|64:1 the|65:1 saints|67:2 go|64:2 mar|60:2 -ching|64:2 in|62:4'),L('P1 I|64:1 want|64:1 to|62:1 be|60:3 in|60:1 that|64:2 num|67:2 -ber|65:4'),L('P2 when|64:1 the|65:1 saints|67:2 go|64:2 mar|60:2 -ching|62:2 in|60:4')]),
'naer':dict(bpm=80,bar=2,lang='en',ch='G G C C G G D D G G C C G D G G G C G G G C G D G G C C G D G G',linjer=[
 L('Near|71:2 -er|69:1 my|67:1 God|67:1 to|64:1 thee|64:2 near|62:2 -er|67:1 to|71:1 thee|69:4'),L('E_en|71:2 though|69:1 it|67:1 be|67:1 a|64:1 cross|64:2 that|62:2 rai|66:1 -seth|69:1 me|67:4'),L('still|74:2 all|76:1 my|74:1 song|74:1 shall|71:1 be|74:2 near|74:2 -er|76:1 my|74:1 God|74:1 to|71:1 thee|69:2'),L('near|71:2 -er|69:1 my|67:1 God|67:1 to|64:1 thee|64:2 near|62:2 -er|66:1 to|69:1 thee|67:4')]),
'amen':dict(bpm=66,bar=1,lang='no',ch='F C C',linjer=[L('A|72:1 -men|72:2')]),
'halleluja':dict(bpm=104,bar=1,lang='no',ch='C F C C',linjer=[L('Hal|72:1 -le|72:.5 -lu|72:.5 -ja|72:2')]),
}
for k,n,bpm in(('grace',1,96),('saints',1,170),('glade',1,104)): SANG['d'+k]=dict(SANG[k],linjer=SANG[k]['linjer'][:n],bpm=bpm)
def tekst(l):
    s=''
    for t,_ in l:
        if t: s+=t[1:] if t[0]=='-' else ' '+t
    return s.strip()
if __name__=='__main__':
    for k,s in SANG.items():
        n=sum(b for l in s['linjer'] for _,N in l for _,b in N); print(k,n,'slag', n*60/s['bpm'],[tekst(l) for l in s['linjer']][:2], 'akkorder',len(s['ch'].split())*(4 if s['bar']==4 else s['bar']))
