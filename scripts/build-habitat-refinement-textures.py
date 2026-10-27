"""Deterministic local PBR maps. Technical surface textures, no concept imagery."""
from pathlib import Path
import numpy as np
from PIL import Image

OUT=Path(__file__).resolve().parents[1]/'assets/textures/habitat-refinement'
OUT.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(2303)
def save(name,array):
    Image.fromarray(np.clip(array,0,255).astype('uint8')).save(OUT/(name+'.png'),optimize=True)
def normal(height,strength):
    dy,dx=np.gradient(height);v=np.stack([-dx*strength,-dy*strength,np.ones_like(dx)],axis=-1)
    v/=np.linalg.norm(v,axis=-1,keepdims=True);return (v*.5+.5)*255

n=1024;y,x=np.mgrid[0:n,0:n]/n
grain=rng.normal(0,.42,(n,n))+np.sin(x*61+y*35)*.38+np.sin(x*137-y*89)*.24
albedo=np.stack([190+grain,194+grain,192+grain],axis=-1)
save('mineral-color',albedo);save('walk-color',np.stack([165+grain,177+grain,183+grain],axis=-1));save('mineral-normal',normal(grain,.09));save('mineral-roughness',np.repeat((116+grain*2)[...,None],3,axis=-1))
n=512;y,x=np.mgrid[0:n,0:n]/n
wood=np.sin(y*160+np.sin(x*17)*2)*2+np.sin(y*385+np.sin(x*23))*1.4+np.sin(y*840)*.7
save('wood-color',np.stack([132+wood*2,102+wood*1.4,72+wood],axis=-1));save('wood-normal',normal(wood,.13));save('wood-roughness',np.repeat((173+wood)[...,None],3,axis=-1))
vein=np.exp(-((x-.5)*85)**2)*.65+np.cos((np.abs(x-.5)*12-y*16)*np.pi)*.06
tone=np.sin(y*np.pi)*.13-np.abs(x-.5)*.12+vein*.06
save('leaf-color',np.stack([41+tone*45,88+tone*80,47+tone*42],axis=-1))
save('leaf-normal',normal(vein,4));save('leaf-roughness',np.repeat((171+np.abs(x-.5)*25)[...,None],3,axis=-1))
print('Habitat: 10 deterministic PBR maps (1024/512); all local.')
