import {StrictMode} from 'react';
import {createRoot,createPortal,useStore} from '@react-three/fiber';
import {Group,Mesh,BoxGeometry,MeshBasicMaterial,SphereGeometry,MeshStandardMaterial} from 'three';
import type {StoreApi} from 'zustand';
import {FaceDisplay} from '../src/world/characterLife/FaceDisplay';
import {Propulsion} from '../src/world/characterLife/Propulsion';
import {SupportActionProps} from '../src/support/SupportActionProps';
import {mapRig} from '../src/world/characterLife/rig';
import {createLifeState} from '../src/world/characterLife/clock';
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
// Browser-only fixture of the installed R3F path; no product entities or Core writes.
export async function runPortalRetentionFixture(scenario:'product'|'dependency'='product'){
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;document.body.appendChild(canvas);
 const root=createRoot(canvas);await root.configure({frameloop:'never',size:{width:64,height:64,top:0,left:0}});
 let store:StoreApi<unknown>|undefined;
 function Probe(){store=useStore() as unknown as StoreApi<unknown>;return <group/>;}
 root.render(<Probe/>);for(let i=0;i<100&&!store;i++)await wait(10);if(!store)throw Error('Fixture store not ready');
 let created=0,released=0;const subscribe=store.subscribe;
 store.subscribe=(listener)=>{const portal=listener.name==='onMutate';if(portal)created++;const stop=subscribe(listener);let done=false;return()=>{if(done)return;done=true;if(portal)released++;stop();};};
 const geometry=new BoxGeometry(.1,.1,.1),material=new MeshBasicMaterial(),lensGeometry=new SphereGeometry(.09,8,6),lensMaterial=new MeshStandardMaterial();lensMaterial.name='FaceGlass';let attachmentsLeft=0;
 for(let i=0;i<12;i++){const parent=new Group(),mesh=new Mesh(geometry,material);parent.name='PortalRetentionFixture-'+i;
  const head=new Group();head.name='HeadPivot';head.position.y=.195;head.add(new Mesh(lensGeometry,lensMaterial));parent.add(head);const rig=mapRig(parent,'AGENT'),socket=new Group(),life={current:createLifeState(i)},drive={current:{value:.32,length:.05,alpha:.145}},gate={presence:'IDLE' as const,emergency:false,reducedMotion:false,active:true};parent.add(socket);
  root.render(<StrictMode>{scenario==='dependency'?createPortal(<primitive object={mesh} dispose={null}/>,parent):<><FaceDisplay rig={rig} family="AGENT" life={life} presenceColor="#24caff" gate={gate}/><Propulsion socket={socket} drive={drive} gate={gate} life={life} groundY={0}/><SupportActionProps kind="GIT" action="IDLE" paused={false} life={life} socket={socket}/></>}</StrictMode>);await wait(80);root.render(<Probe/>);await wait(80);parent.traverse(o=>{if(/^LifeSafeFace$|^LifeSocketPropulsion$|^GitActivityProjection$/.test(o.name))attachmentsLeft++;});
 }
 const result={scenario,cycles:12,created,released,retainedSubscriptions:created-released,attachmentsLeft,scope:'Real Arcadia FaceDisplay/Propulsion/SupportActionProps in installed R3F; no mocked portal;0renderedframes, expected0 after unmount before root disposal'};
 root.unmount();await wait(550);geometry.dispose();material.dispose();lensGeometry.dispose();lensMaterial.dispose();canvas.remove();return result;
}
