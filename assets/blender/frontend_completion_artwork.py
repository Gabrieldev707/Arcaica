"""Authored prop surfaces, not concept art or replacement app evidence."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math, random

ROOT=Path(__file__).resolve().parents[2]/'assets/textures/frontend-completion'

def save(image,name):
    target=ROOT/name
    if target.exists():raise RuntimeError('Preserve historical textures: '+str(target))
    image.save(target)

def surface(width,height,colour,seed):
    rng=random.Random(seed);im=Image.new('RGB',(width,height));pixels=im.load()
    for y in range(height):
        for x in range(width):
            grain=rng.randint(-4,4)+(2 if x%3==0 else 0)
            pixels[x,y]=tuple(max(0,min(255,c+grain)) for c in colour)
    return im

def curve(draw,points,fill,width=3):
    # Cubic Bezier contours retain a hand-authored curved study at prop scale.
    p0,p1,p2,p3=points
    line=[tuple((1-t)**3*p0[k]+3*(1-t)**2*t*p1[k]+3*(1-t)*t*t*p2[k]+t**3*p3[k] for k in range(2)) for t in [i/64 for i in range(65)]]
    draw.line(line,fill=fill,width=width)

def reference():
    im=surface(1536,768,(219,207,184),31);d=ImageDraw.Draw(im)
    font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',26)
    ink=(67,67,64);soft=(124,116,103)
    d.text((42,25),'ESTUDOS / FORMA, LUZ E PROPORÇÃO',font=font,fill=ink)
    for rect in [(36,87,563,711),(599,87,1031,384),(1065,87,1500,384),(599,418,1031,711),(1065,418,1500,711)]:d.rectangle(rect,outline=(165,154,134),width=2)
    # Anatomical charcoal study: silhouette, brows, cheek, nose, mouth and drape.
    for pts in [[(244,148),(99,162),(93,442),(254,500)],[(244,148),(415,128),(453,425),(298,506)],[(254,500),(239,543),(213,547),(144,604)],[(298,506),(316,548),(375,550),(447,610)],[(144,604),(219,672),(347,675),(447,610)]]:curve(d,pts,ink,5)
    curve(d,[(246,213),(183,210),(173,274),(174,313)],soft,4)
    curve(d,[(316,219),(380,222),(396,276),(378,337)],soft,4)
    curve(d,[(176,309),(205,285),(237,292),(257,312)],ink,5)
    curve(d,[(300,310),(324,289),(356,291),(378,312)],ink,5)
    curve(d,[(278,305),(262,354),(246,382),(268,388)],ink,4)
    curve(d,[(269,389),(286,404),(305,395),(319,386)],ink,4)
    curve(d,[(244,432),(267,413),(297,413),(324,432)],ink,5)
    curve(d,[(245,434),(279,450),(295,451),(323,434)],soft,3)
    d.ellipse((205,302,214,318),fill=ink);d.ellipse((330,302,339,318),fill=ink)
    for i in range(12):
        y=329+i*9;d.line((365,y,389-i,y-7),fill=soft,width=2)
    d.line((279,115,279,570),fill=(169,153,128),width=1);d.line((135,316,430,316),fill=(169,153,128),width=1)
    d.text((66,650),'01   ESTUDO DE VOLUME',font=font,fill=soft)
    # Geometric references with visible faces and restrained charcoal hatching.
    a,b,c,e=(695,205),(861,205),(861,334),(695,334)
    d.polygon([a,(758,135),(924,135),b],fill=(188,176,153),outline=ink,width=3)
    d.polygon([b,(924,135),(924,264),c],fill=(123,121,111),outline=ink,width=3)
    d.polygon([a,b,c,e],fill=(213,201,177),outline=ink,width=3)
    for i in range(18):
        x=1121+i*17;v=int(96+110*i/17);d.ellipse((x,143,x+110,325),fill=(v,v-3,v-10))
    d.ellipse((1122,143,1464,326),outline=ink,width=3)
    d.polygon([(812,482),(692,638),(941,638)],fill=(162,149,126),outline=ink,width=3)
    d.line((812,482,807,638),fill=ink,width=3);d.polygon([(812,482),(807,638),(941,638)],fill=(117,118,108),outline=ink,width=3)
    for i in range(7):
        v=38+i*27;d.rectangle((1100+i*52,490,1147+i*52,562),fill=(v,v,v))
    d.text((1111,604),'VALORES / DIREÇÃO DE LUZ',font=font,fill=ink)
    save(im,'reference-study-v2.png')

def painting():
    im=surface(768,1024,(203,209,194),81);d=ImageDraw.Draw(im);rng=random.Random(19)
    # Preserve the existing mountain/landscape composition, finish its paint.
    d.rectangle((32,32,736,594),fill=(139,168,170))
    for i in range(105):
        y=rng.randrange(46,485);x=rng.randrange(38,630);d.line((x,y,x+rng.randrange(40,110),y+rng.randrange(-4,5)),fill=rng.choice([(154,178,175),(170,187,177),(116,153,161)]),width=rng.randrange(3,9))
    for points,colour in [([(35,680),(255,320),(442,647)],(67,101,111)),([(281,669),(511,379),(734,697)],(75,116,119)),([(35,791),(174,607),(334,775),(527,621),(734,794)],(41,79,68))]:d.polygon(points,fill=colour)
    d.polygon([(212,384),(255,320),(311,425),(257,397)],fill=(189,204,191))
    d.polygon([(480,419),(511,379),(553,434),(519,426)],fill=(172,198,191))
    d.rectangle((32,788,736,992),fill=(102,143,139))
    for i in range(125):
        y=rng.randrange(795,984);x=rng.randrange(40,672);d.line((x,y,x+rng.randrange(18,56),y),fill=rng.choice([(161,180,159),(72,119,124),(182,190,163)]),width=rng.randrange(2,6))
    # Visible untouched canvas margin and imperfect brush edge mark a process piece.
    for i in range(30):
        y=rng.randrange(56,960);d.line((33,y,39,y+rng.randrange(3,15)),fill=(203,209,194),width=3)
    save(im,'paint-study-v2.png')

if __name__=='__main__':
    reference();painting()
