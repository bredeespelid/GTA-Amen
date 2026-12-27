import sys,time,torch,os
from bak import *
from diffusers import StableDiffusionXLImg2ImgPipeline as Pi, EulerDiscreteScheduler
torch.set_num_threads(4); P0=Pi.from_pretrained('xl',torch_dtype=torch.bfloat16,variant='fp16',use_safetensors=True); P0.scheduler=EulerDiscreteScheduler.from_config(P0.scheduler.config,timestep_spacing='trailing'); P0.unet.to(memory_format=torch.channels_last); P0.vae.to(torch.float32); P0.set_progress_bar_config(disable=True); sf=P0.vae.config.scaling_factor
TX={'jonas':'photo of a norwegian man, 33 years old, curly strawberry blond hair, short natural blond beard, blue-grey eyes, kind face, visible skin pores, light freckles','lydia':'photo of a woman, 32 years old, straight dark brown hair, brown eyes, visible skin pores, light freckles, no makeup'}
HV={'f':'front view portrait, soft hairline','q':'three quarter view portrait, soft hairline','s':'side profile portrait, ear, soft hairline','b':'view from behind, back of head, hair','n':'extreme close-up of face, detailed skin texture'}
def foto(n,hv,A,st,fr):
    x=torch.tensor(A.astype(np.float32)*2-1).permute(2,0,1)[None]
    with torch.no_grad():
        lat=(P0.vae.encode(x).latent_dist.mean*sf).to(torch.bfloat16); r=P0(prompt=TX[n]+', '+HV[hv]+', raw photo, 85mm, even soft studio light, grey background, sharp',negative_prompt='cartoon, 3d render, cgi, plastic skin, airbrushed, painting, makeup, harsh shadows, blur, text',image=lat,strength=st,num_inference_steps=8,guidance_scale=1.8,generator=torch.Generator().manual_seed(fr),output_type='latent').images; y=P0.vae.decode(r.to(torch.float32)/sf).sample[0]
    return (y.permute(1,2,0).numpy()/2+.5).clip(0,1)
PLAN=[('f',0,29.,-1.5,None),('q',.8,31.,0.,.38),('q',-.8,31.,0.,.38),('s',1.55,33.,0.,.4),('s',-1.55,33.,0.,.4),('b',2.6,33.,0.,.4),('b',-2.6,33.,0.,.4),('n',0,20.,-2.5,.38)]
for n in sys.argv[1:]:
    H=last(n); H['haar']=H['haar'].copy(); F=flate(H); tex=stor(H['farge'])
    for k,(hv,yaw,br,dy,st) in enumerate(PLAN):
        t=time.time(); im=np.asarray(Image.open(f'gen/{n}0-.38-1.png'),np.float32)/255 if st is None else foto(n,hv,bilde(H,yaw,midtp(H,dy),br,1024,farge=tex)[0],st,k+3)
        Image.fromarray((im*255).astype('u1')).save(f'gen/k-{n}-{k}.png'); C,D,W=bak(H,F,tex,im,yaw,br=br,dy=dy,terskel=.25 if k else .2); bakhaar(H,tex,im,yaw,br,dy) if k<7 else None; tex=flett(C,D,W)
        Image.fromarray((tex*255).round().astype('u1')).save(f'ny-{n}.png'); Image.fromarray((np.clip(H['haar'],0,1)*255).round().astype('u1')).save(f'ny-{n}-h.png'); print(n,k,hv,round(time.time()-t),'s',flush=True)
