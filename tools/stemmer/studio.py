import sys,time,json,re,os,subprocess,difflib,numpy as np,torch,torchaudio as ta,warnings; warnings.filterwarnings('ignore')
torch.set_num_threads(3)
from chatterbox.mtl_tts import ChatterboxMultilingualTTS as C
from faster_whisper import WhisperModel
m=C.from_local('m','cpu'); MODE=os.environ.get('M','')
if 'q' in MODE: m.t3.tfmr=torch.ao.quantization.quantize_dynamic(m.t3.tfmr,{torch.nn.Linear},dtype=torch.qint8)
W=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=3)
TALL={'etter 21':'etter tjueen','1994':'nitten nittifire','HIMMELFERD':'Himmelferd','FLØY':'fløy','FØRST':'Først','VI VANT':'Vi vant','91':'nittién','17.00':'sytten','24.':'tjuefjerde','2,4':'to komma fire','1316':'tretten seksten','48 000':'førtiåtte tusen','PS:':'P S:','740 000':'sju hundre og førti tusen'}
def uttale(t):
    if t.strip().lower() in ('ok.','ok'): return 'Okei, okei.'
    for a,b in TALL.items(): t=t.replace(a,b)
    return re.sub(r'[«»]','',t).replace('…','...')
def norm(t): return re.sub(r'[^a-zæøåé0-9 ]','',uttale(t).lower().replace('dét','det').replace('én','en').replace('é','e')).split()
def hør(w):
    a=ta.functional.resample(w,m.sr,16000)[0].numpy(); s,_=W.transcribe(a,language='no',beam_size=5,condition_on_previous_text=False); return ' '.join(x.text.strip() for x in s)
def poeng(t,h):
    a,b=''.join(norm(t)),''.join(norm(h)); return difflib.SequenceMatcher(None,a,b,autojunk=False).ratio() if b else 0
import contextlib
if 'b' in MODE:
    ti=m.t3.inference
    def ti2(*a,**k):
        with torch.autocast('cpu',dtype=torch.bfloat16): r=ti(*a,**k)
        return r
    m.t3.inference=ti2
if 's' in MODE:
    E=m.s3gen.flow.decoder.estimator; ef=E.forward
    def ef2(*a,**k):
        with torch.autocast('cpu',dtype=torch.bfloat16): r=ef(*a,**k)
        return r.float()
    E.forward=ef2
fi=m.s3gen.flow.decoder.forward
def fi2(*a,**k):
    k['n_timesteps']=min(k.get('n_timesteps',10),6); return fi(*a,**k)
m.s3gen.flow.decoder.forward=fi2
KOND={}
def stemme(ref,ex):
    if ref not in KOND: m.prepare_conditionals(f'ref/{ref}.wav',exaggeration=.5); KOND[ref]=m.conds
    m.conds=KOND[ref]
def opptak(ref,t,ex,cfg,seed,temp=.75):
    stemme(ref,ex); torch.manual_seed(seed); w=m.generate(uttale(t),language_id='no',exaggeration=ex,cfg_weight=cfg,temperature=temp); h=hør(w); return w,h,poeng(t,h)
