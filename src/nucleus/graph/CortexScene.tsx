import {memo,useMemo,useRef,useEffect,useState,useCallback,type MutableRefObject} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {BufferAttribute,BufferGeometry,CanvasTexture,PointsMaterial,ShaderMaterial,Vector3,AdditiveBlending} from 'three';
import {graphTopology} from './layout.mjs';
import {universeLayout,universeBackdrop,constellationDust} from './universe.mjs';
import {UniverseCamera} from './UniverseCamera';
import {livingGLSL,livingOffset} from './livingMotion.mjs';
import {navigationSignal} from './networkView.mjs';
import {createActivation} from './activation.mjs';
import type {GraphSnapshot} from './types';
import type {ActivitySignals} from './activitySignals.mjs';
import {useNativeForeground} from './useNativeForeground';
import {GraphKindMark,kindLabels} from './GraphInspector';

interface ActivityProps{signals:ActivitySignals;signalVersion:number;queryPulse?:{ids:string[];at:number}}
interface SceneProps extends ActivityProps{data:GraphSnapshot;selected?:string;onSelect:(id:string)=>void;onExplore:(id:string)=>void;focusId?:string;focusRequest?:{id:string;at:number};resetVersion?:number;breathing:boolean}
interface SceneInteraction{highlight:(id:string)=>void;activate:(id:string)=>void}
interface LabelBridge{interaction:MutableRefObject<SceneInteraction|undefined>;labelRefs:MutableRefObject<Map<string,HTMLButtonElement>>}
function lightTexture(){const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d')!;const gradient=c.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'white');gradient.addColorStop(.22,'rgba(255,255,255,.95)');gradient.addColorStop(.55,'rgba(255,255,255,.23)');gradient.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);return new CanvasTexture(canvas)}
function pointOnLink(a:number[],b:number[],t:number){return a.map((v,k)=>v+(b[k]-v)*t+Math.sin(Math.PI*t)*[.02,.07,-.03][k]) as [number,number,number]}
function Geometry({data,selected,onSelect,onExplore,focusId,focusRequest,resetVersion,breathing,active,reduced,signals,signalVersion,queryPulse,metrics,interaction,labelRefs}:{active:boolean;reduced:boolean;metrics:(frames:number,calls:number,triangles:number,clock:number)=>void}&SceneProps&LabelBridge){
 const topology=graphTopology(data);
 const layout=useMemo(()=>universeLayout(JSON.parse(topology)),[topology]);
 const positions=layout.positions;
 const byId=useMemo(()=>new Map((JSON.parse(topology).nodes as GraphSnapshot['nodes']).map(n=>[n.id,n])),[topology]);
 const uniforms=useMemo(()=>({livingTime:{value:0},livingMotion:{value:1},ambience:{value:0}}),[]);
 const texture=useMemo(lightTexture,[]),cloud=useMemo(universeBackdrop,[]);
 const {camera,invalidate,gl,raycaster,size}=useThree();
 const lookTarget=useRef(new Vector3(0,0,-25)),clock=useRef(0),previous=useRef(0),frames=useRef(0),telemetry=useRef(0),disposed=useRef(false);
 const labelPoint=useMemo(()=>new Vector3(),[]),previousHover=useRef<string|undefined>(undefined),labelBoxes=useRef<{x:number;y:number;w:number;h:number}[]>([]);
 const nav=useRef<{ids:string[];edgeIds:string[];at:number}|undefined>(undefined);
 const journey=useRef<{id:string;at:number;from:Vector3;to:Vector3;bend:Vector3;targetFrom:Vector3;targetTo:Vector3}|undefined>(undefined);
 const manual=useCallback(()=>{journey.current=undefined},[]);
 const timeline=useMemo(createActivation,[]),expiryTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(expiryTimer.current),[active]);
 const nodeGeometry=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(layout.selectableIds.flatMap(id=>positions[id])),3));g.setAttribute('color',new BufferAttribute(new Float32Array(layout.selectableIds.length*3),3));g.setAttribute('intensity',new BufferAttribute(new Float32Array(layout.selectableIds.length),1));g.setAttribute('nodeSize',new BufferAttribute(new Float32Array(layout.selectableIds.map(id=>['PROJECT','PERSONAL'].includes(byId.get(id)!.kind)?7.5:3.8)),1));return g},[layout,positions,byId]);
 const linkGeometry=useMemo(()=>{const points=layout.links.flatMap(e=>Array.from({length:8},(_,i)=>[...pointOnLink(positions[e.from],positions[e.to],i/8),...pointOnLink(positions[e.from],positions[e.to],(i+1)/8)]).flat());const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(points),3));g.setAttribute('intensity',new BufferAttribute(new Float32Array(points.length/3),1));return g},[layout,positions]);
 const ambientPoints=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(cloud.positions,3));return g},[cloud]);
 const dustGeometry=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(constellationDust(JSON.parse(topology),positions),3));return g},[topology,positions]);
 const rootsGeometry=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(layout.selectableIds.filter(id=>['PROJECT','PERSONAL'].includes(byId.get(id)!.kind)).flatMap(id=>positions[id])),3));return g},[layout,positions,byId]);
 const packetGeometry=useMemo(()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(Math.max(1,layout.links.length)*3).fill(1000),3));return g},[layout]);
 const materials=useMemo(()=>{
  const glow=new PointsMaterial({size:.34,map:texture,color:0x9bcede,vertexColors:true,transparent:true,opacity:.55,depthWrite:false,blending:AdditiveBlending});
  const ambient=new PointsMaterial({size:.28,map:texture,color:0xa8c8da,transparent:true,opacity:.8,depthWrite:false,blending:AdditiveBlending});
  const dust=new PointsMaterial({size:.3,map:texture,color:0x8ac9dc,transparent:true,opacity:.55,depthWrite:false,blending:AdditiveBlending});
  const atmosphere=new PointsMaterial({size:24,map:texture,color:0x388ba3,transparent:true,opacity:.24,depthWrite:false,blending:AdditiveBlending});
  const packet=new PointsMaterial({size:.22,map:texture,color:0xe2ffff,transparent:true,depthWrite:false,blending:AdditiveBlending});
  for(const material of [glow,ambient,packet,dust,atmosphere]){material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.vertexShader=livingGLSL+'varying float life;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += livingOffset(position);life=livingBreath(position);');shader.fragmentShader='varying float life;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= life;')};material.customProgramCacheKey=()=> 'arcadia-universe-living-v1'}
  const core=new ShaderMaterial({uniforms:{...uniforms,dpr:{value:1}},transparent:true,depthWrite:false,vertexShader:livingGLSL+`attribute vec3 color;attribute float intensity;attribute float nodeSize;varying vec3 c;varying float visibility;uniform float dpr;void main(){c=mix(color*livingBreath(position),vec3(.92,.99,1.),intensity);vec4 p=modelViewMatrix*vec4(position+livingOffset(position),1.);visibility=mix(.18,1.,max(step(5.,nodeSize),1.-smoothstep(18.,65.,-p.z)));gl_Position=projectionMatrix*p;gl_PointSize=clamp(nodeSize*32./-p.z,1.4,18.)*dpr*(1.+intensity*.8);}`,fragmentShader:`varying vec3 c;varying float visibility;void main(){float alpha=1.-smoothstep(.27,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(c,alpha*visibility);}`});
  const recorded=new ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:AdditiveBlending,vertexShader:livingGLSL+`attribute float intensity;varying float light;varying float nearby;void main(){light=intensity;vec4 p=modelViewMatrix*vec4(position+livingOffset(position),1.);nearby=1.-smoothstep(12.,42.,-p.z);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying float light;varying float nearby;void main(){gl_FragColor=vec4(mix(vec3(.38,.62,.73),vec3(.85,.98,1.),light),.018+nearby*.12+light*.75);}`});
  return {glow,ambient,packet,core,recorded,dust,atmosphere};
 },[texture,uniforms]);
 useEffect(()=>{disposed.current=false;return()=>{disposed.current=true;journey.current=undefined}},[]);
 useEffect(()=>{raycaster.params.Points={threshold:.65}},[raycaster]);
 useEffect(()=>{timeline.clear();nav.current=undefined;if(journey.current&&!positions[journey.current.id])journey.current=undefined;previousHover.current=undefined;if(queryPulse)timeline.observe({kind:'QUERY_EXPLICIT',ids:queryPulse.ids.filter(id=>positions[id]),at:queryPulse.at});invalidate();return()=>timeline.clear()},[positions,timeline,queryPulse,invalidate]);
 useEffect(()=>{if(!active||!breathing||reduced)return;const timer=setInterval(invalidate,50);return()=>clearInterval(timer)},[active,breathing,reduced,invalidate]);
 useEffect(()=>{invalidate()},[selected,signalVersion,active,breathing,reduced,invalidate]);
 useEffect(()=>()=>{for(const g of [nodeGeometry,linkGeometry,packetGeometry,dustGeometry,rootsGeometry])g.dispose()},[nodeGeometry,linkGeometry,packetGeometry,dustGeometry,rootsGeometry]);
 useEffect(()=>()=>{ambientPoints.dispose();texture.dispose();Object.values(materials).forEach(m=>m.dispose())},[ambientPoints,texture,materials]);
 const highlight=useCallback((id:string)=>{const from=selected||previousHover.current||focusId||'personal:local';nav.current={...navigationSignal(data,from,id),at:performance.now()};previousHover.current=id;invalidate()},[selected,focusId,data,invalidate]);
 const activate=useCallback((id:string)=>{const node=byId.get(id);if(!node)return;journey.current=undefined;onSelect(id);highlight(id);if(node.kind!=='PROJECT'||id===focusId)return;const target=new Vector3(...positions[id]),to=target.clone().add(new Vector3(0,1,10)),bend=to.clone().sub(camera.position).cross(camera.up).normalize().multiplyScalar(3.8).add(new Vector3(0,1.2,0));journey.current={id,at:performance.now(),from:camera.position.clone(),to,bend,targetFrom:lookTarget.current.clone(),targetTo:target};invalidate()},[byId,onSelect,highlight,focusId,positions,camera,invalidate]);
 useEffect(()=>{const handlers={highlight,activate};interaction.current=handlers;return()=>{if(interaction.current===handlers)interaction.current=undefined}},[interaction,highlight,activate]);
 useEffect(()=>{if(focusRequest&&positions[focusRequest.id])activate(focusRequest.id);/* explicit user focus request, never a receipt */
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[focusRequest]);
 useEffect(()=>{journey.current=undefined;if(focusId&&positions[focusId]){lookTarget.current.set(...positions[focusId]);camera.position.copy(lookTarget.current).add(new Vector3(0,1,10))}else{lookTarget.current.set(0,0,-25);camera.position.set(0,1,12)}camera.lookAt(lookTarget.current);invalidate();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[focusId,resetVersion]);
 useFrame(()=>{
  if(!active)return;
  const now=performance.now();if(breathing&&!reduced&&previous.current)clock.current+=Math.min(.1,(now-previous.current)/1000);previous.current=now;
  uniforms.livingTime.value=clock.current;uniforms.livingMotion.value=reduced?0:1;uniforms.ambience.value=breathing&&!reduced?.5:0;
  const operational=signals.sample(Date.now()),query=timeline.sample(now,reduced),navigation=nav.current&&now-nav.current.at<1500?nav.current:undefined;
  const operationalIds=new Set(operational.ids),queryIds=new Set(query.ids),navigationIds=new Set(navigation?.ids),litEdges=new Set(operational.edgeIds),navigationEdges=new Set(navigation?.edgeIds);
  const intensity=nodeGeometry.getAttribute('intensity') as BufferAttribute,colors=nodeGeometry.getAttribute('color') as BufferAttribute;
  layout.selectableIds.forEach((id,i)=>{const light=operationalIds.has(id)?1:navigationIds.has(id)?.8:queryIds.has(id)?.65:id===selected?.45:0;intensity.setX(i,light);colors.setXYZ(i,.6+light*.35,.82+light*.17,1)});intensity.needsUpdate=true;colors.needsUpdate=true;
  const edgeLight=linkGeometry.getAttribute('intensity') as BufferAttribute,packets=packetGeometry.getAttribute('position') as BufferAttribute;
  for(let i=0;i<layout.links.length;i++){const e=layout.links[i],lit=litEdges.has(e.id)||navigationEdges.has(e.id)||query.active&&queryIds.has(e.from)&&queryIds.has(e.to);(edgeLight.array as Float32Array).fill(lit?.95:0,i*16,(i+1)*16);const t=(operational.active?operational.progress:navigation?(now-navigation.at)/1500:query.progress);const p=lit&&!reduced&&e.state==='RECORDED'?pointOnLink(positions[e.from],positions[e.to],(t*2+i*.21)%1):[1000,1000,1000];packets.setXYZ(i,p[0],p[1],p[2])}edgeLight.needsUpdate=true;packets.needsUpdate=true;
  const moving=journey.current;
  if(moving){const t=reduced?1:Math.min(1,(now-moving.at)/2200),ease=t*t*(3-2*t);camera.position.lerpVectors(moving.from,moving.to,ease).addScaledVector(moving.bend,Math.sin(Math.PI*ease));lookTarget.current.lerpVectors(moving.targetFrom,moving.targetTo,ease);camera.lookAt(lookTarget.current);if(t===1){journey.current=undefined;queueMicrotask(()=>{if(!disposed.current)onExplore(moving.id)})}}
  // DOM labels belong to the application root, not independent roots inside
  // the R3F reconciler. Project the same animated positions without React state.
  camera.updateMatrixWorld();
  labelBoxes.current.length=0;
  // Batch layout reads before style writes to avoid read/write layout thrashing.
  const labels=[...labelRefs.current].map(([id,label])=>({id,label,w:label.offsetWidth,h:label.offsetHeight})).sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
  for(const {id,label,w,h}of labels){const p=positions[id];if(!p){label.style.visibility='hidden';continue}const d=livingOffset(p,clock.current,reduced?0:1);labelPoint.set(p[0]+d[0],p[1]+d[1],p[2]+d[2]).project(camera);const rawX=(labelPoint.x*.5+.5)*size.width+10,rawY=(-labelPoint.y*.5+.5)*size.height,x=Math.max(8,Math.min(size.width-w-8,rawX)),y=Math.max(h/2+8,Math.min(size.height-h/2-8,rawY));
   const overlaps=labelBoxes.current.some(b=>x<b.x+b.w+8&&x+w+8>b.x&&Math.abs(y-b.y)<(h+b.h)/2+5);
   const shown=labelPoint.z>=-1&&labelPoint.z<=1&&rawX<size.width&&rawX>0&&rawY>0&&rawY<size.height&&(!overlaps||id===selected||document.activeElement===label);
   label.style.visibility=shown?'visible':'hidden';label.style.transform=`translate3d(${x}px,${y}px,0) translateY(-50%)`;if(shown)labelBoxes.current.push({x,y,w,h});
  }
  frames.current++;if(now-telemetry.current>500){telemetry.current=now;gl.domElement.dataset.cameraPosition=camera.position.toArray().map(v=>v.toFixed(3)).join(',');metrics(frames.current,gl.info.render.calls,gl.info.render.triangles,clock.current)}
  clearTimeout(expiryTimer.current);
  if(reduced){const deadlines=[query.expiresAt,operational.expiresAt===undefined?undefined:now+operational.expiresAt-Date.now(),navigation?navigation.at+1500:undefined].filter((v):v is number=>v!==undefined);if(deadlines.length)expiryTimer.current=setTimeout(invalidate,Math.max(1,Math.min(...deadlines)-now+1))}
  if(journey.current||!reduced&&(navigation||query.active||operational.active))invalidate();
 });
 return <>
  <points geometry={ambientPoints} material={materials.ambient} raycast={()=>{}}/>
  <points geometry={rootsGeometry} material={materials.atmosphere} raycast={()=>{}}/>
  <points geometry={dustGeometry} material={materials.dust} raycast={()=>{}}/>
  <lineSegments geometry={linkGeometry} material={materials.recorded} raycast={()=>{}}/>
  <points geometry={nodeGeometry} material={materials.glow} raycast={()=>{}}/>
  <points geometry={nodeGeometry} material={materials.core} onClick={e=>{e.stopPropagation();if(e.delta<5&&e.index!==undefined)activate(layout.selectableIds[e.index])}} onPointerMove={e=>{if(e.index!==undefined&&previousHover.current!==layout.selectableIds[e.index])highlight(layout.selectableIds[e.index])}}/>
  <points geometry={packetGeometry} material={materials.packet} frustumCulled={false} raycast={()=>{}}/>

  <UniverseCamera active={active} lookTarget={lookTarget} onManual={manual}/>
 </>;
}
export const CortexScene=memo(function CortexScene(props:SceneProps){
 const foreground=useNativeForeground(),host=useRef<HTMLDivElement>(null),interaction=useRef<SceneInteraction|undefined>(undefined),labelRefs=useRef(new Map<string,HTMLButtonElement>());
 const labelNodes=props.data.nodes.filter(n=>n.kind==='PROJECT'||n.kind==='PERSONAL'||n.id===props.selected||n.kind==='SOURCE'&&props.focusId).sort((a,b)=>Number(b.id===props.selected)-Number(a.id===props.selected)).slice(0,24);
 const [visible,setVisible]=useState(!document.hidden),[intersecting,setIntersecting]=useState(true),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),motion=()=>setReduced(media.matches),visibility=()=>setVisible(!document.hidden);media.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);const observer=new IntersectionObserver(entries=>setIntersecting(entries[0].isIntersecting),{threshold:.01});if(host.current)observer.observe(host.current);return()=>{media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);observer.disconnect()}},[]);
 const active=visible&&intersecting&&foreground;
 const metrics=(frames:number,calls:number,triangles:number,clock:number)=>{if(host.current)Object.assign(host.current.dataset,{frameCount:String(frames),renderCalls:String(calls),triangles:String(triangles),ambientTime:clock.toFixed(3)})};
 return <div ref={host} className="cortex-scene" data-testid="cortex-scene" data-active={active} data-breathing={props.breathing&&!reduced&&active} role="group" aria-label="Universo de memória: arraste para olhar, use a roda para viajar e escolha um Project para entrar. Estrelas decorativas; registros e relações reais.">
  <Canvas frameloop={active?'demand':'never'} dpr={1} camera={{position:[0,1,12],fov:60,near:.2,far:300}} gl={{antialias:false,alpha:true,powerPreference:'low-power'}}>
   <Geometry {...props} active={active} reduced={reduced} metrics={metrics} interaction={interaction} labelRefs={labelRefs}/>
  </Canvas>
  <div className="cortex-node-labels">{labelNodes.map(n=><button key={n.id} ref={label=>{if(label)labelRefs.current.set(n.id,label);else labelRefs.current.delete(n.id)}} className="cortex-node-label" data-kind={n.kind} aria-pressed={n.id===props.selected} title={`${kindLabels[n.kind]} · ${n.title}`} aria-label={`Selecionar ${n.title}`} onFocus={()=>interaction.current?.highlight(n.id)} onPointerEnter={()=>interaction.current?.highlight(n.id)} onClick={()=>interaction.current?.activate(n.id)}><GraphKindMark kind={n.kind}/><span><small>{kindLabels[n.kind]}</small><span>{n.title}</span></span></button>)}</div>
 </div>;
});
