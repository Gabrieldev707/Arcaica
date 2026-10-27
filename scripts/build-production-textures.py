"""Deterministic material maps, not concept art. NASA image stays local at runtime."""
from pathlib import Path
import urllib.request
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]/'assets/textures'
root.mkdir(exist_ok=True)
url='https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/globe_west_2048.tif'
source=root/'nasa-blue-marble-west.tif'
if not source.exists():
    urllib.request.urlretrieve(url,source)
try:
    Image.open(source).convert('RGB').resize((2048,2048)).save(root/'earth-west.jpg',quality=94)
except Exception:
    # NASA also publishes the ordinary RGB JPEG alongside its scientific TIFF.
    jpeg=root/'earth-west.jpg'
    if not jpeg.exists(): urllib.request.urlretrieve(url.replace('.tif','.jpg'),jpeg)
    Image.open(jpeg).verify()
rng=np.random.default_rng(720)
n=512
y,x=np.mgrid[:n,:n]
weave=(np.sin(x*np.pi/2)*np.cos(y*np.pi/2))*.07+rng.normal(0,.008,(n,n))
grain=rng.normal(0,.008,(n,n))+np.sin(y*.7)*.012
for name,height,rough in [('fabric',weave,.65),('brushed',grain,.29),('porcelain',rng.normal(0,.0015,(n,n)),.27)]:
    dy,dx=np.gradient(height)
    normal=np.stack([-dx*2,-dy*2,np.ones_like(dx)],axis=2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    Image.fromarray(np.uint8(np.clip((normal*.5+.5)*255,0,255))).save(root/(name+'-normal.png'))
    value=np.uint8(np.clip((rough+height*.3)*255,0,255))
    # glTF metallic-roughness G channel; B supplied by the scalar metal factor.
    Image.fromarray(np.stack([np.full_like(value,255),value,np.full_like(value,255)],axis=2)).save(root/(name+'-roughness.png'))
print('Production maps ready; NASA source:',url)
earth=np.array(Image.open(root/'earth-west.jpg').convert('RGB'))
# Orthographic hemisphere -> sphere atlas. The unseen hemisphere stays a dark
# scanning field; do not invent continents on the unavailable side of the photo.
yy,xx=np.mgrid[:512,:1024]
lat=(.5-yy/511)*np.pi;lon=(xx/1023-.5)*2*np.pi
px=np.clip(np.rint((np.cos(lat)*np.sin(lon)*.447+.5)*2047).astype(int),0,2047)
py=np.clip(np.rint((-.447*np.sin(lat)+.5)*2047).astype(int),0,2047)
visible=np.cos(lon)>0
brightness=earth[py,px].astype(float).mean(axis=2)/255
brightness=np.where(visible,brightness,.06)
rgb=np.stack([brightness*.13,brightness*.65,brightness*.90],axis=2)
Image.fromarray(np.uint8(np.clip(rgb*255,0,255))).save(root/'globe-map.png')
