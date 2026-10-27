import {useEffect, useMemo} from 'react';
import {useTexture} from '@react-three/drei';
import {CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace, type Object3D} from 'three';
import {useArcadia} from '../core/store';
import {roomContext} from '../rooms/context';

/** Diegetic artwork only: observes approved Core state, never dispatches actions. */
export function useCommandArtwork(scene:Object3D,roomId:string){
  const {core,command}=useArcadia();
  const earth=useTexture('/assets/arcadia/earth-west.png');
  const displays=useMemo(()=>{
    const materials=new Set<MeshStandardMaterial>();
    scene.traverse(o=>{if(o instanceof Mesh)materials.add(o.material as MeshStandardMaterial);});
    return [...materials].filter(m=>m.name==='CommandDisplay'||m.name.startsWith('OperatorDisplay_')).map(material=>{
      const canvas=document.createElement('canvas');canvas.width=material.name==='CommandDisplay'?1920:1024;canvas.height=512;
      const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.flipY=material.map?.flipY??false;texture.anisotropy=4;
      return {material,canvas,texture,map:material.map,emissiveMap:material.emissiveMap};
    });
  },[scene]);
  useEffect(()=>()=>displays.forEach(d=>{d.material.map=d.map;d.material.emissiveMap=d.emissiveMap;d.texture.dispose();}),[displays]);
  useEffect(()=>{
    const context=roomContext(core,command,roomId);if(!context)return;
    const agents=core.agents.filter(a=>context.agentIds.includes(a.id));
    const mission=core.missions.find(m=>context.missionIds.includes(m.id)&&m.status==='ACTIVE');
    const goal=core.goals.find(g=>g.id===context.goalId);
    const tasks=core.tasks.filter(t=>context.taskIds.includes(t.id));
    const run=command.runs.find(r=>context.runIds.includes(r.id));
    const lines={
      left:[['MISSION',mission?.title||'Nenhuma missão ativa'],['GOAL',goal?.title||'Sem objetivo ativo'],['PLANO',run?.plan.title||'Aguardando plano'],['AGENTES',agents.map(a=>`${a.name} · ${a.presence}`).join(' / ')]],
      right:[['TASKS',`${tasks.filter(t=>t.status==='DONE').length} / ${tasks.length} concluídas`],...tasks.slice(0,2).map(t=>[t.status,t.objective]),['PERMISSIONS',`${context.permissionIds.length} aguardando decisão`]],
      front:[['RUNTIME',run?.status||'IDLE'],['RESULTADOS',`${context.artifactIds.length} artifacts · ${context.findingIds.length} findings`],['BLOQUEIOS',context.blockers.join(' / ')||'Sem bloqueios'],['EVENTO',command.events.filter(e=>e.entity?.id===run?.id).at(-1)?.message||'Simulação local disponível']]
    };
    displays.forEach(({material,canvas,texture})=>{
      const c=canvas.getContext('2d');if(!c)return;const w=canvas.width;
      c.fillStyle='#051421';c.fillRect(0,0,w,512);
      c.strokeStyle='#102b3e';c.lineWidth=1;for(let x=0;x<w;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,512);c.stroke();}for(let y=0;y<512;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
      const text=(value:string,x:number,y:number,size=25,color='#c5e6f3',width=w-72)=>{c.font=`${size>=30?'600':'400'} ${size}px "Segoe UI", sans-serif`;c.fillStyle=color;let line=value;while(c.measureText(line).width>width&&line.length>1)line=line.slice(0,-2);c.fillText(line===value?line:`${line}…`,x,y);};
      if(material.name==='CommandDisplay'){
        text('ARCÁDIA',40,60,34);text('CENTRO DE COMANDO',40,91,16,'#64bfdb');
        text(`${context.room.projectId?core.projects.find(p=>p.id===context.room.projectId)?.name:'LOCAL'} / SIMULAÇÃO LOCAL`,w-540,58,19,'#64bfdb');
        c.drawImage(earth.image as CanvasImageSource,690,108,340,340);
        c.strokeStyle='#2581ac';c.lineWidth=2;c.beginPath();c.ellipse(860,278,181,181,0,0,Math.PI*2);c.stroke();
        text('ESTADO DA SALA',42,151,18,'#64bfdb');agents.forEach((a,i)=>{text(a.name,42,210+i*74,30);text(`${a.role} / ${a.presence}`,42,240+i*74,19,'#83b8cd',570);});
        text('MISSION',1120,155,18,'#64bfdb');text(mission?.title||'Aguardando missão',1120,203,30,'#c5e6f3',740);
        text('GOAL',1120,267,18,'#64bfdb');text(goal?.title||'Sem objetivo ativo',1120,308,24,'#c5e6f3',740);
        text(`${tasks.filter(t=>t.status==='DONE').length}/${tasks.length} TASKS   ·   ${context.permissionIds.length} PERMISSIONS`,1120,382,23,'#83b8cd');
        c.fillStyle='#16354a';c.fillRect(1120,410,700,6);c.fillStyle='#3cacd2';c.fillRect(1120,410,700*(goal?.progress||0)/100,6);
        text(context.blockers.length?'ATENÇÃO · '+context.blockers[0]:'CORE → EVENT → PRESENCE → WORLD',42,480,19,context.blockers.length?'#dfb47d':'#64bfdb',1800);
      }else{
        const role=material.name.slice('OperatorDisplay_'.length) as keyof typeof lines;
        text(role==='left'?'ATLAS / COORDENAÇÃO':role==='right'?'ÍRIS / REVISÃO':'RUNTIME / RESULTADOS',34,52,30);
        text('SENTINELA · SIMULAÇÃO LOCAL',34,86,18,'#64bfdb');
        lines[role].forEach(([label,value],i)=>{const y=140+i*90;text(label,36,y,18,'#64bfdb');text(value,36,y+34,25,'#c5e6f3',950);c.strokeStyle='#24455a';c.beginPath();c.moveTo(34,y+55);c.lineTo(w-34,y+55);c.stroke();});
      }
      texture.userData={readOnly:true,roomId,missionId:mission?.id,agentStates:agents.map(a=>({id:a.id,presence:a.presence})),tasks:tasks.length,permissions:context.permissionIds.length};
      material.map=texture;material.emissiveMap=texture;material.emissiveIntensity=.72;material.roughness=.38;material.metalness=0;material.needsUpdate=true;texture.needsUpdate=true;
    });
  },[core,command,roomId,displays,earth]);
}
