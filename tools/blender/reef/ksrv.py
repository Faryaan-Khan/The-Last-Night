# usage: ksrv.py jobs.json : [{out,w,h,seed,steps,start,refs,init,prompt}]
import sys,time,gc,json,torch,numpy as np
from PIL import Image
from diffusers import Flux2KleinPipeline
from transformers import Qwen3ForCausalLM
J=json.load(open(sys.argv[1]));M='model';t=time.time();torch.set_num_threads(4)
te=Qwen3ForCausalLM.from_pretrained(M,subfolder='text_encoder',torch_dtype=torch.bfloat16,low_cpu_mem_usage=True)
p=Flux2KleinPipeline.from_pretrained(M,text_encoder=te,transformer=None,vae=None,torch_dtype=torch.bfloat16)
with torch.inference_mode():E=[p.encode_prompt(j['prompt'],device='cpu')[0] for j in J]
del te,p;gc.collect()
p=Flux2KleinPipeline.from_pretrained(M,text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
S=p.scheduler;osig=S.set_timesteps
def cb(pp,i,ts,k):print('step',i,round(time.time()-t),flush=True);return k
for j,e in zip(J,E):
    w,h=j['w'],j['h'];g=torch.Generator().manual_seed(j['seed']);O=lambda r:Image.open(r).convert('RGB').resize((w,h),3)
    kw={}
    with torch.inference_mode():
        if j.get('init'):
            x=p.image_processor.preprocess(O(j['init'])).to(torch.bfloat16);z=p._encode_vae_image(x,g).float();n=torch.randn(z.shape,generator=g);s=j['start']
            kw=dict(latents=(z*(1-s)+n*s).to(torch.bfloat16))
            def st(*a,_s=s,_n=j['steps'],**k):
                t0=_s/(4-3*_s);u=torch.linspace(t0,0,_n+1);q=4*u/(1+3*u);S.sigmas=q;S.timesteps=q[:-1]*1000;S.num_inference_steps=_n;S._step_index=None;S._begin_index=None
            def st2(num_inference_steps=None,device=None,sigmas=None,mu=None,timesteps=None):st()
            S.set_timesteps=st2
        else:S.set_timesteps=osig
        im=p(image=[O(r) for r in j['refs']] or None,prompt_embeds=e,width=w,height=h,num_inference_steps=j['steps'],guidance_scale=1.0,generator=g,callback_on_step_end=cb,**kw).images[0]
    im.save(j['out']);print('done',j['out'],round(time.time()-t),flush=True)
