// Local, reproducible art for approved screen/floor/globe props. No network assets.
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('assets/textures',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage();
try {
 const images=await page.evaluate(()=>{
  const outputs={};
  const land=[ [[-168,70],[-145,72],[-130,55],[-124,42],[-116,30],[-101,23],[-88,18],[-82,25],[-78,35],[-61,47],[-53,57],[-70,61],[-95,75]], [[-81,12],[-67,10],[-49,-2],[-35,-10],[-42,-23],[-55,-36],[-69,-55],[-74,-40],[-79,-15]], [[-53,60],[-43,59],[-20,75],[-38,84],[-58,80]], [[-17,35],[8,37],[33,31],[43,12],[51,10],[38,-14],[29,-32],[18,-35],[10,-14],[-1,5],[-15,14]], [[-11,36],[-10,55],[5,59],[15,71],[33,70],[39,56],[64,66],[100,77],[142,62],[179,66],[170,48],[140,36],[127,21],[112,0],[100,8],[92,23],[80,8],[69,26],[42,30],[34,41],[13,43]], [[112,-12],[136,-10],[153,-27],[144,-39],[123,-35],[113,-22]], [[48,-13],[50,-25],[44,-23]], [[130,31],[142,42],[146,44],[142,34]], [[166,-34],[178,-38],[174,-45]], [[-180,-72],[-120,-76],[-60,-80],[0,-78],[60,-74],[120,-78],[180,-72],[180,-90],[-180,-90]] ];
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];};
  const save=(name,c)=>{const width=name==='command-panel.png'?1536:name==='strategy-table.png'?1024:c.width;const [out,ctx]=canvas(width,Math.round(c.height*width/c.width));ctx.drawImage(c,0,0,out.width,out.height);outputs[name]=out.toDataURL('image/png').split(',')[1];};
  const line=(ctx,x,y,x2,y2,color='#2da0d9',width=1)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
  function globe(ctx,x,y,r){const grad=ctx.createRadialGradient(x-r*.3,y-r*.3,0,x,y,r);grad.addColorStop(0,'#145483');grad.addColorStop(1,'#071e3e');ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();ctx.strokeStyle='#299bc2';ctx.lineWidth=1;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.ellipse(x,y+i*r/4,Math.sqrt(1-(i/4)**2)*r,r*.12,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(x,y,Math.max(1,r*Math.cos(i*Math.PI/8)),r,0,0,Math.PI*2);ctx.stroke();}ctx.fillStyle='#51c9ff';ctx.shadowColor='#1886d0';ctx.shadowBlur=6;for(const p of land){ctx.beginPath();for(let i=0;i<p.length;i++){const [lng,lat]=p[i];const sx=x+Math.sin((lng+15)*Math.PI/180)*Math.cos(lat*Math.PI/180)*r,sy=y-Math.sin(lat*Math.PI/180)*r;if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);}ctx.closePath();ctx.fill();}ctx.restore();ctx.strokeStyle='#8adeff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();}
  const [main,ctx]=canvas(2048,768);const bg=ctx.createLinearGradient(0,0,0,768);bg.addColorStop(0,'#0b243e');bg.addColorStop(1,'#031027');ctx.fillStyle=bg;ctx.fillRect(0,0,2048,768);
  for(let x=0;x<2048;x+=32)line(ctx,x,0,x,768,'#102941');for(let y=0;y<768;y+=32)line(ctx,0,y,2048,y,'#102941');
  const label=(text,x,y,size=20,color='#9fdcf2')=>{ctx.font=`${size}px Arial`;ctx.fillStyle=color;ctx.fillText(text,x,y);};
  label('ARCÁDIA',58,75,37,'#e5f4ff');label('CENTRO DE COMANDO',58,110,15);label('ECOSSISTEMA LOCAL  /  VISUALIZAÇÃO SIMULADA',742,59,17);label('SECTOR ALPHA',1705,59,17);
  const card=(x,y,w,h,title)=>{ctx.strokeStyle='#276283';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);label(title,x+18,y+28,15);};
  card(38,146,310,558,'SISTEMA');globe(ctx,935,404,250);
  ctx.strokeStyle='#58c9ef';ctx.beginPath();ctx.arc(194,295,80,0,Math.PI*1.6);ctx.lineWidth=13;ctx.stroke();label('7',165,310,54,'#d7f7ff');label('AGENTES ONLINE',102,402,16);for(let i=0;i<6;i++){label(['Sentinela','SWA','AEGIS','LENS','Nodus','Runtime local'][i],65,458+i*37,17);ctx.fillStyle=i===5?'#cae4f7':'#52d2ca';ctx.beginPath();ctx.arc(311,450+i*37,4,0,Math.PI*2);ctx.fill();}
  card(370,146,230,252,'ATIVIDADE');for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#4fccff':'#137bb5';ctx.fillRect(392+i*24,337-(i*51%121),12,45+(i*51%121));}label('EVENTOS / SESSÃO',392,377,13);
  card(370,419,230,285,'REDE LOCAL');for(let i=0;i<5;i++){ctx.strokeStyle='#57cfea';ctx.beginPath();ctx.arc(415+(i%2)*110,490+Math.floor(i/2)*69,14,0,Math.PI*2);ctx.stroke();if(i<4)line(ctx,429+(i%2)*90,492+Math.floor(i/2)*69,490,545,'#3ba0d2');}
  card(1250,146,337,252,'CONEXÕES');for(let i=0;i<90;i++){const xx=1273+i*3.3;line(ctx,xx,310+Math.sin(i*.13)*23,xx+3.3,310+Math.sin((i+1)*.13)*23,'#52e5ff',2);line(ctx,xx,280+Math.cos(i*.2)*15,xx+3.3,280+Math.cos((i+1)*.2)*15,'#1785d3',1);}label('ADAPTERS / LOCAL',1270,377,14);
  card(1250,419,337,285,'MISSIONS');for(let i=0;i<4;i++){label(['Coordenação','Pesquisa','Construção','Revisão'][i],1270,480+i*57,17);ctx.fillStyle='#133650';ctx.fillRect(1270,493+i*57,289,6);ctx.fillStyle='#54c8f9';ctx.fillRect(1270,493+i*57,145+i*34,6);}
  card(1610,146,400,252,'PRESENCE');for(let i=0;i<5;i++){ctx.strokeStyle='#449fcc';ctx.beginPath();ctx.arc(1658+i*72,235,20,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#67dfff';ctx.fillRect(1650+i*72,231,5,7);ctx.fillRect(1662+i*72,231,5,7);}label('IDLE  /  THINKING  /  WORKING',1640,316,17);label('CORE → EVENT → WORLD',1640,350,15);
  card(1610,419,400,285,'CORTEX');globe(ctx,1810,556,81);label('SIMULADOR DETERMINÍSTICO',1640,677,14);
  label('MAPA DE CONTEXTO',803,716,15);save('command-panel.png',main);
  const [table,t]=canvas(1536,1536);t.fillStyle='#061b32';t.fillRect(0,0,1536,1536);const cx=768,cy=768;
  for(let r=120;r<745;r+=65){t.strokeStyle=r%2?'#184e73':'#1a537e';t.lineWidth=2;t.beginPath();t.arc(cx,cy,r,0,Math.PI*2);t.stroke();}
  for(let i=0;i<120;i++){const a=i*Math.PI/60;line(t,cx+Math.sin(a)*680,cy+Math.cos(a)*680,cx+Math.sin(a)*(i%5?693:719),cy+Math.cos(a)*(i%5?693:719),'#68d6ff',i%5?2:4);}
  for(let i=0;i<8;i++){const a=i*Math.PI/4;t.save();t.translate(cx+Math.sin(a)*480,cy+Math.cos(a)*480);t.rotate(-a);t.strokeStyle='#268bb8';t.strokeRect(-95,-65,190,115);t.font='20px Arial';t.fillStyle='#a5e5ff';t.fillText(['CORE','PRESENCE','PLAN','MISSIONS','CONTEXT','EVENTS','LOCAL','CORTEX'][i],-78,-34);for(let j=0;j<5;j++){t.fillStyle='#2daaf0';t.fillRect(-78+j*28,15-(j*17%44),16,12+(j*17%44));}t.restore();}
  globe(t,768,768,230);t.strokeStyle='#64deff';t.lineWidth=4;t.beginPath();t.arc(cx,cy,736,0,Math.PI*2);t.stroke();save('strategy-table.png',table);
  const [map,g]=canvas(1024,512);g.fillStyle='#051830';g.fillRect(0,0,1024,512);for(let x=0;x<=1024;x+=64)line(g,x,0,x,512,'#145789');for(let y=0;y<=512;y+=32)line(g,0,y,1024,y,'#145789');g.fillStyle='#24aada';g.strokeStyle='#66e8ff';g.lineWidth=1;for(const p of land){g.beginPath();p.forEach(([lng,lat],i)=>{const x=(lng+180)/360*1024,y=(90-lat)/180*512;if(i===0)g.moveTo(x,y);else g.lineTo(x,y);});g.closePath();g.fill();g.stroke();}save('globe-map.png',map);
  const [floor,f]=canvas(1024,1024);f.fillStyle='#d5dde4';f.fillRect(0,0,1024,1024);for(let y=0;y<1024;y+=256)for(let x=0;x<1024;x+=256){const tone=211+((x/256+y/256)%3)*3;f.fillStyle=`rgb(${tone},${tone+6},${tone+11})`;f.fillRect(x+1,y+1,254,254);}for(let i=0;i<=1024;i+=256){line(f,i,0,i,1024,'#a7b3bf',2);line(f,0,i,1024,i,'#a7b3bf',2);}save('porcelain-tile.png',floor);
  return outputs;
 });
 for(const [name,data] of Object.entries(images))await writeFile(`assets/textures/${name}`,Buffer.from(data,'base64'));
 console.log(`Generated ${Object.keys(images).length} local texture sheets.`);
}finally{await browser.close();}
