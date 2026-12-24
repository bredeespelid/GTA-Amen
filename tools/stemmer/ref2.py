import sherpa_onnx as s, numpy as np, wave, subprocess, time
d='model/vits-piper-no_NO-talesyntese-medium/'
t=s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(vits=s.OfflineTtsVitsModelConfig(model=d+'no_NO-talesyntese-medium.onnx',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data'),num_threads=2)))
V={'Jonas':(1.0,1.0),'Lydia':(1.3,1.0),'Bodil':(1.18,.88),'Magnus':(.86,1.0)} # tonehøyde, tempo
T='Det var en kveld i desember, og snøen falt stille over fjorden. Jeg gikk hjem fra kirken og tenkte på alt som hadde skjedd. Noen ganger er det enkleste også det vanskeligste. Vi får bare begynne med kaffe, og se hvor langt vi kommer.'
V={'lydA':(1.3,.98),'lydB':(1.45,.96),'lydC':(1.52,1.0),'magnus':(.9,.95),'gunvor':(1.34,.82),'tone':(1.5,1.12)}
for n,(p,sp) in V.items():
    a=np.array(t.generate(T,sid=0,speed=sp/p).samples,dtype=np.float32); a=np.interp(np.arange(0,len(a)-1,p),np.arange(len(a)),a); a*=.85/abs(a).max(); R=t.sample_rate
    w=wave.open(f'ref/{n}.wav','wb'); w.setparams((1,2,R,0,'NONE','')); w.writeframes((a*32767).astype('<i2').tobytes()); w.close(); print(n,round(len(a)/R,1))
