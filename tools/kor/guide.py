# lager et ledespor: menneskelignende stemmer på melodien, orgel under
import numpy as np,subprocess,glob,re,sys,soundfile as sf
from noter import SALMER
R=48000; O={int(re.search(r'orgel(\d+)',f)[1]):np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-ar',str(R),'-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32) for f in glob.glob('/home/user/GTA-Amen/musikk/orgel*.mp3')}
def org(m,d):
    k=min(O,key=lambda q:abs(q-m)); r=2**((m-k)/12); n=int((d+.25)*R); a=np.interp(np.arange(n)*r%(len(O[k])-1),np.arange(len(O[k])),O[k]); e=np.ones(n); f=int(.03*R); e[:f]=np.linspace(0,1,f); g=int(.25*R); e[-g:]*=np.linspace(1,0,g); return a*e
def stemme(m,d,seed=0):
    n=int((d+.08)*R); t=np.arange(n)/R; g=np.random.default_rng(seed); y=np.zeros(n)
    f=440*2**((m-69)/12); ph=2*np.pi*np.cumsum(f*(1+.006*np.sin(2*np.pi*5.2*t+g.random()*6)*np.clip(t*3,0,1)))/R
    for h in range(1,24):
        F=f*h; a=sum(q/(1+((F-c)/b)**2) for c,b,q in((700,110,1),(1150,130,.6),(2700,220,.25),(3400,300,.1)))+.12/h
        if F<9000: y+=a*np.sin(h*ph)/h**.4
    e=np.ones(n); f1=int(.06*R); e[:f1]=np.linspace(0,1,f1); e[-int(.1*R):]*=np.linspace(1,0,int(.1*R)); return y*e
def lag(navn,forspill=4):
    s=SALMER[navn]; b=60/s['bpm']; lengde=sum(l for _,l in s['mel']); tot=forspill*b+lengde*b*s['ganger']+3; x=np.zeros(int(tot*R)+R)
    def inn(y,t,v): i=int(t*R); y=y[:len(x)-i]; x[i:i+len(y)]+=y*v
    steg=s['bar'] if navn in('glade','grace') else (2 if s['bar']==2 else 4)
    for g in range(-1,s['ganger']):
        t0=(forspill+g*lengde)*b if g>=0 else 0
        for k,(r,mi) in enumerate(s['ch']):
            if g<0 and k*steg>=forspill: break
            for m,v in((r-12 if r>44 else r,.5),(r+12,.3),(r+12+(3 if mi else 4),.25),(r+19,.25)): inn(org(m,min(steg,forspill if g<0 else 99)*b*.97),t0+k*steg*b,v*.5)
        if g<0:
            if s.get('opptakt'): m,l=s['opptakt']; inn(stemme(m,l*b*.95),(forspill-l)*b,.09)
            continue
        q=0
        for m,l in s['mel']:
            if m: inn(stemme(m,l*b*.95,1),t0+q*b,.09); inn(org(m,l*b*.95),t0+q*b,.25)
            q+=l
    x/=np.abs(x).max()*1.2; sf.write(f'guide-{navn}.wav',np.stack([x,x],1),R); return tot
if __name__=='__main__':
    for n in SALMER: print(n,round(lag(n),1),'s')
