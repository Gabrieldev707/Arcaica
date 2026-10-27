"""Local PBR maps for Command Room final art. No generated concept art."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
root=Path(__file__).resolve().parents[1]/'assets/textures'
rng=np.random.default_rng(2031);n=512;y,x=np.mgrid[:n,:n];u=x/(n-1);v=y/(n-1)
vein=np.exp(-((u-.5)/.013)**2)*.8
for i in range(1,12):
    diagonal=np.abs(v-(i/13+abs(u-.5)*.48))
    vein+=np.exp(-(diagonal/.004)**2)*.22
light=.88+.17*np.cos((u-.5)*np.pi)+vein*.055+rng.normal(0,.009,(n,n))
rgb=np.clip(np.stack([light*37,light*85,light*44],axis=2),0,255).astype('uint8')
Image.fromarray(rgb).save(root/'botanical-leaf.png')
h=vein*.010+rng.normal(0,.0007,(n,n));dy,dx=np.gradient(h)
normal=np.stack([-dx*10,-dy*10,np.ones_like(dx)],axis=2);normal/=np.linalg.norm(normal,axis=2,keepdims=True)
Image.fromarray(np.uint8((normal*.5+.5)*255)).save(root/'botanical-normal.png')
try: font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',22)
except OSError: font=ImageFont.load_default()
for name,title,subtitle in [('operator-left','ATLAS · COORDENAÇÃO','CONTEXTO / PLANO'),('operator-right','ÍRIS · REVISÃO','TASKS / PERMISSÕES'),('operator-front','RUNTIME LOCAL','EVENTOS / RESULTADOS')]:
    c=Image.new('RGB',(1024,512),(5,18,32));d=ImageDraw.Draw(c)
    d.text((34,24),title,font=font,fill=(220,239,251));d.text((34,64),subtitle,font=font,fill=(80,191,231))
    for yy in range(112,500,64):d.line((30,yy,994,yy),fill=(22,48,66),width=1)
    for i,label in enumerate(['Contexto da sala','Missão associada','Agentes presentes','Execução simulada','Estado operacional']):
        yy=135+i*64;d.text((40,yy),label,font=font,fill=(125,166,186));d.rounded_rectangle((620,yy+4,952,yy+18),5,fill=(17,43,61));d.rounded_rectangle((620,yy+4,725+(i*29)%151,yy+18),5,fill=(35,137,173))
    c.save(root/(name+'.png'))
# NASA's bundled western hemisphere is reprojected, never stretched over the
# sphere. The unseen hemisphere remains a blue scanning field, not invented land.
earth=np.asarray(Image.open(root/'earth-west.jpg').convert('RGB'))
y,x=np.mgrid[:512,:1024];lat=(.5-y/511)*np.pi;lon=(x/1023-.5)*2*np.pi
px=np.clip(np.rint((np.cos(lat)*np.sin(lon)*.447+.5)*2047).astype(int),0,2047);py=np.clip(np.rint((-.447*np.sin(lat)+.5)*2047).astype(int),0,2047)
brightness=np.where(np.cos(lon)>0,earth[py,px].astype(float).mean(axis=2)/255,.10)
rgb=np.stack([.018+brightness*.13,.075+brightness*.54,.125+brightness*.76],axis=2)
Image.fromarray(np.uint8(np.clip(rgb*255,0,255))).save(root/'command-hologram.png')
print('Final art maps generated locally.')
