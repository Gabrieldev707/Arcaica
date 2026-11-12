import {useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Mesh,Object3D,BasicShadowMap} from 'three';
import {useArcadia} from '../core/store';
function movingCaster(node:Object3D){for(let p:Object3D|null=node;p;p=p.parent)if(p.userData.agentId||p.userData.supportCharacter||p.userData.ambientKind||['AGENT','GIT','MAINTENANCE','MASCOT','DRONE'].includes(p.userData.kind)||/AmbientPopulation|AlphaDoors|Repair|Pendulum|HandlePivot|CreativeTaskLight|AnalysisOpticsPivot|AnalysisSampleSupport|HabitatEnergy/.test(p.name))return true;return false;}
/** Architecture owns the cached sun map. Moving bodies use their existing analytic contact shadows. */
export function VesselShadowCache(){
 const {gl,scene}=useThree(),{navigation,worldPhase}=useArcadia(),dynamic=useRef<Mesh[]>([]),original=useRef(new Map<Mesh,boolean>());
 useEffect(()=>{const auto=gl.shadowMap.autoUpdate,type=gl.shadowMap.type;
 const dropTargets=()=>scene.traverse(o=>{const shadow=Reflect.get(o,'shadow');if(shadow){shadow.map?.dispose();shadow.map=null;shadow.mapPass?.dispose();shadow.mapPass=null;}});
 gl.shadowMap.autoUpdate=false;gl.shadowMap.type=BasicShadowMap;dropTargets();let count=-1;const originalFlags=original.current;
 const scan=()=>{let casters=0;const bodies:Mesh[]=[];scene.traverse(o=>{if(!(o instanceof Mesh))return;if(movingCaster(o)){if(!originalFlags.has(o))originalFlags.set(o,o.castShadow);bodies.push(o);}else if(o.castShadow)casters++;});dynamic.current=bodies;if(casters!==count){count=casters;gl.shadowMap.needsUpdate=true;}};scan();const timer=setInterval(scan,500);return()=>{clearInterval(timer);gl.shadowMap.autoUpdate=auto;gl.shadowMap.type=type;dropTargets();gl.shadowMap.needsUpdate=true;originalFlags.forEach((flag,m)=>{m.castShadow=flag});originalFlags.clear();dynamic.current=[];};},[gl,scene]);
 useEffect(()=>{gl.shadowMap.needsUpdate=true;const timers=[300,1000,2500].map(ms=>setTimeout(()=>{gl.shadowMap.needsUpdate=true},ms));return()=>timers.forEach(clearTimeout);},[gl,navigation.mode,navigation.roomId,worldPhase]);
 useFrame(()=>{gl.shadowMap.type=BasicShadowMap;gl.shadowMap.autoUpdate=false;for(const node of dynamic.current)node.castShadow=false;},.5);
 return null;
}
