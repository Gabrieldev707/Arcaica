"""Locally authored art-study prop surfaces, not concept art or screenshots."""
from pathlib import Path
from PIL import Image,ImageDraw
import random,math
root=Path(__file__).resolve().parents[2]/'assets/textures/frontend-completion'
rng=random.Random(10606)
def curve(points,steps=100):
    a,b,c,d=points;out=[]
    for i in range(steps+1):
        t=i/steps;s=1-t
        out.append((s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]))
    return out

painting=Image.new('RGB',(768,1024),'#d8c8ab');draw=ImageDraw.Draw(painting)
# Painterly study in blue/ochre, underpainting visible at the unfinished right edge.
for y in range(32,968):
    blend=y/1024;colour=(int(157-55*blend),int(181-42*blend),int(193-51*blend))
    draw.line((30,y,729,y),fill=colour)
for base,hill,col in [(464,165,'#647e80'),(572,170,'#3f6c76'),(710,190,'#244953'),(836,155,'#658073')]:
    pts=[(30,969),(30,base)]
    for x in range(30,730,12):pts.append((x,base+math.sin(x*.009+base)*hill*.48+math.sin(x*.023)*hill*.17))
    pts.extend([(729,969)]);draw.polygon(pts,fill=col)
for i in range(6000):
    x=rng.randrange(32,727);y=rng.randrange(40,966);colour=painting.getpixel((x,y))
    delta=rng.randrange(-13,14);c=tuple(max(0,min(255,n+delta)) for n in colour)
    draw.line((x,y,x+rng.randrange(2,18),y+rng.randrange(-2,3)),fill=c,width=rng.randrange(1,4))
for y in range(580,940,9):
    x=345+70*math.sin(y*.012);draw.line((x,y,x+20+(y-580)*.06,y-4),fill='#d1ad75',width=3)
painting.save(root/'paint-study-v3.png')

study=Image.new('RGB',(1460,770),'#d8ccb7');d=ImageDraw.Draw(study)
def pencil(points,width=2):
    for j in range(3):d.line(curve([(x+rng.uniform(-1,1),y+rng.uniform(-1,1))for x,y in points]),fill=(99+j*10,96+j*10,87+j*10),width=width)
# Classical three-quarter portrait contours, hatching, facial planes and neck.
for points in [
 [(118,415),(88,296),(112,157),(211,141)],[(211,141),(294,133),(326,223),(298,299)],
 [(298,299),(290,352),(253,421),(211,447)],[(211,447),(170,433),(135,430),(118,415)],
 [(127,396),(127,468),(113,496),(99,512)],[(253,412),(246,463),(270,484),(309,503)],
 [(99,512),(78,522),(56,545),(50,574)],[(309,503),(337,511),(369,543),(394,575)],
 [(139,246),(156,234),(182,237),(197,247)],[(227,244),(246,233),(268,236),(279,247)],
 [(145,255),(160,262),(181,261),(191,252)],[(234,253),(248,262),(267,260),(275,250)],
 [(217,253),(218,286),(225,309),(239,324)],[(239,324),(223,338),(206,340),(192,329)],
 [(178,369),(200,360),(220,363),(237,367)],[(178,369),(197,382),(218,385),(236,370)],
 [(134,287),(109,266),(99,291),(124,327)],[(132,330),(145,361),(155,374),(164,380)]]:pencil(points)
d.ellipse((157,246,171,260),fill='#6e6a60');d.ellipse((246,247,257,259),fill='#6e6a60')
for i in range(50):
    x=116+i*3.4;pencil([(x,200),(x-3,172-rng.randrange(30)),(x+8,145-rng.randrange(28)),(x+14,174)],1)
for i in range(75):
    y=281+i*1.8;x=266-(y-280)*.22;d.line((x,y,x+14,y-11),fill='#a49d8c',width=1)
for i in range(35):
    x=155+i*2;d.line((x,455,x+18,474),fill='#a49d8c',width=1)
# Geometric study objects stay as drawn references, not repeated artwork decor.
d.line([(555,191),(656,139),(742,184),(642,241),(555,191),(555,295),(642,351),(742,292),(742,184)],fill='#79766b',width=3)
d.line((642,241,642,351),fill='#79766b',width=2)
d.ellipse((845,168,1000,289),outline='#79766b',width=3)
d.line([(1050,290),(1144,140),(1235,290),(1050,290),(1143,255),(1144,140)],fill='#79766b',width=3)
for i in range(12):d.line((571,297-i*6,628,338-i*6),fill='#b0a895',width=1)
for i,col in enumerate(['#25393c','#42606a','#899591','#b3a284','#ddd0b5','#a87351']):d.rectangle((580+i*75,467,644+i*75,525),fill=col)
d.line((57,641,1389,641),fill='#bdb29e',width=2)
study.save(root/'reference-study-v3.png')
print('Two locally authored art-study textures; prior v1/v2 retained')
