# Nye bilder på klær og hender. Fargen på klærne låses; bare lys/mørkt fornyes. python kroppkjede.py mgenser fgenser
import sys,torch,time
from kropp import *
from diffusers import StableDiffusionXLImg2ImgPipeline as Pi, EulerDiscreteScheduler
torch.set_num_threads(4); P0=Pi.from_pretrained('xl',torch_dtype=torch.bfloat16,variant='fp16',use_safetensors=True); P0.scheduler=EulerDiscreteScheduler.from_config(P0.scheduler.config,timestep_spacing='trailing'); P0.unet.to(memory_format=torch.channels_last); P0.vae.to(torch.float32); P0.set_progress_bar_config(disable=True); sf=P0.vae.config.scaling_factor
TX={'mgenser':('beige ribbed wool knit v-neck sweater','black cotton trousers, brown leather shoes'),'fgenser':('light grey wool knit sweater over light blue shirt with collar','blue denim jeans, brown leather boots')}
def foto(tx,A,st,fr):
    x=torch.tensor(A.astype(np.float32)*2-1).permute(2,0,1)[None]
    with torch.no_grad():
        lat=(P0.vae.encode(x).latent_dist.mean*sf).to(torch.bfloat16); r=P0(prompt=tx+', raw photo, even soft studio light, grey background, sharp, highly detailed',negative_prompt='cartoon, 3d render, cgi, plastic, painting, blur, text, logo, extra fingers, deformed',image=lat,strength=st,num_inference_steps=8,guidance_scale=1.8,generator=torch.Generator().manual_seed(fr),output_type='latent').images; y=P0.vae.decode(r.to(torch.float32)/sf).sample[0]
    return (y.permute(1,2,0).numpy()/2+.5).clip(0,1)
for n in sys.argv[1:]:
    H=lastk(n); a,b=TX[n]; j=H['ledd'][11]; k=H['ledd'][21]; hv='close-up photo of a human hand, relaxed, natural skin, knuckles, fingernails'
    PLAN=[(f'close-up of person wearing {a}, front, torso',0,[0,122,0],72.,.34),(f'close-up of person wearing {a}, back, torso',np.pi,[0,122,0],72.,.34),(f'legs of person wearing {b}, front',0,[0,50,0],104.,.32),(f'legs of person wearing {b}, back',np.pi,[0,50,0],104.,.32),
      (hv+', back of hand',np.pi/2,j+[4,-6,0],25.,.36),(hv+', side view',.25,j+[4,-6,0],25.,.36),(hv+', back of hand',-np.pi/2,k+[-4,-6,0],25.,.36),(hv+', side view',-.25,k+[-4,-6,0],25.,.36)]
    h,w=H['farge'].shape[:2]; S=2048; F=B.flate(H,S); tex=np.asarray(Image.fromarray((H['farge']*255).round().astype('u1')).resize((S,S),Image.LANCZOS),np.float32)/255; g0=tex.copy(); mk=np.asarray(Image.fromarray((H['maske']*255).round().astype('u1')).resize((S,S),Image.BILINEAR),np.float32)/255; toy=np.clip(mk.max(-1)*2-.4,0,1)[...,None]
    for q,(tx,yaw,m,br,st) in enumerate(PLAN):
        t=time.time(); B.midtp=lambda H_,dy=0,m=np.array(m,float): m
        im=foto(tx,bilde(H,yaw,np.array(m,float),br,1024,farge=tex)[0],st,q+5); Image.fromarray((im*255).astype('u1')).save(f'gen/b-{n}-{q}.png'); C,D,W=B.bak(H,F,tex,im,yaw,br=br,dy=0)
        if q<4: # bare detaljene i lyset fra bildet, så fargen og maskene består
            v=np.array([.3,.6,.1]); l0=g0@v; l1=D@v; r=(l1+.03)/(gf(l1,60)+.03)*(gf(l0,60)+.03)/(l0+.03); D=np.clip(g0*np.clip(r,.4,2.2)[...,None],0,1); W=W*toy[...,0]*.9
        else: W=W*(1-toy[...,0])
        tex=B.flett(C,D,W); Image.fromarray((tex*255).round().astype('u1')).resize((w*(2 if w<1500 else 1),h*2 if w<1500 else h),Image.LANCZOS).save(f'nyk-{n}.png'); print(n,q,round(time.time()-t),'s',flush=True)
