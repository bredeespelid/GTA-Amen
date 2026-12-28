# Klipper og jevner ut koropptakene i musikk/kor-*.mp3. Kildene står i musikk/KILDE.txt; last dem ned og gi dem navnene under.
import subprocess,json,re,sys
from concurrent.futures import ThreadPoolExecutor
K={'grace':('h-grace',.9,42.45,.3,.5,0),'glade':('m-silent',.6,47.6,.3,.9,1),'hark':('m-hark',.9,66.75,.3,.9,1),'rock':('h-rock',.2,45.5,.3,.6,0),'glory':('h-glory',7.3,68.05,.15,.7,0),'himmel':('m-heavens',183.4,248.2,.5,.8,1),'amen':('x-306',219.75,225.3,.04,1.2,1),'halleluja':('x-213',174.15,180.0,.05,1.5,1),'dgrace':('h-grace',.9,11.6,.3,.5,0),'dglade':('m-silent',1.6,11.1,.5,.8,1),'dglory':('h-glory',36.35,44,.06,.6,0)}
def k(i):
    f,s,e,a,b,rens=K[i]; d=e-s; F=f"highpass=f=55,{'afftdn=nr=9:nf=-52,' if i in('glade','dglade') else ''}afade=t=in:d={a},afade=t=out:st={d-b}:d={b}"; I=['ffmpeg','-hide_banner','-y','-ss',str(s),'-t',str(d),'-i',f+'.mp3']
    r=subprocess.run(I+['-af',F+',loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr; m=json.loads(r[r.rindex('{'):])
    g=min(-18-float(m['input_i']),40); 
    subprocess.run(I+['-af',F+f",volume={g}dB,alimiter=limit=0.84:level=false:attack=4:release=120",'-ar','44100','-ac','2','-b:a','96k','-map_metadata','-1','-loglevel','error',f'ut/kor-{i}.mp3'],check=True)
    n=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'ut/kor-{i}.mp3'],capture_output=True,text=True).stdout); return i,round(n,1),'løft %.1f'%g,'topp',m['input_tp']
with ThreadPoolExecutor(3) as p:
    for r in p.map(k,K): print(*r)
