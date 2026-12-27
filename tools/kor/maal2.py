import sys,os,re,difflib,numpy as np,librosa
from faster_whisper import WhisperModel
from sang import SANG,tekst
M=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=4); n=lambda t:re.sub("[^a-zæøå ]",'',t.lower()).split()
for f in sys.argv[1:]:
    k=os.path.basename(f).split('-')[0]; s=SANG[k]; x,r=librosa.load(f,sr=22050); b=60/s['bpm']; C=librosa.feature.chroma_cqt(y=x,sr=r,hop_length=512,fmin=librosa.note_to_hz('C3'),n_octaves=4); q=1.0; v=[]
    for l in s['linjer']:
        for _,N in l:
            for m,d in N:
                a,e=int((q+.1)*r/512),int((q+d*b*.9)*r/512); q+=d*b
                if m and e>a: v.append(np.argsort(-C[:,a:e].mean(1)).tolist().index(m%12)<3)
    S,_=M.transcribe(librosa.resample(x,orig_sr=r,target_sr=16000),language=s['lang'],beam_size=5,condition_on_previous_text=False); t=' '.join(o.text for o in S); w=n(' '.join(tekst(l) for l in s['linjer'])); h=n(t)
    print(os.path.basename(f),'melodi',round(float(np.mean(v)),2),'ord',round(sum(o.size for o in difflib.SequenceMatcher(None,w,h,autojunk=False).get_matching_blocks())/len(w),2),'|',t[:330],flush=True)
