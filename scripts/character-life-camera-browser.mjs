/** Camera-only private QA. Actors keep their real route, pose and clock. */
export async function frameCharacter(request){
 const cfg=typeof request==='string'?{id:request}:request,id=cfg.id,angles=cfg.angles??(cfg.headOnly?[0,.3,-.3,.6,-.6,.9,-.9]:[0,.45,-.45,.75,-.75,1,-1,1.25,-1.25]);
 const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;
 const {scene,controls,camera}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();
 const {Box3,Vector3,Quaternion,Raycaster,Mesh}=await import('/node_modules/.vite/deps/three.js');scene.updateMatrixWorld(true);
 const node=scene.getObjectByName(id);if(!node)throw Error('Missing actor '+id);const head=node.getObjectByName('HeadPivot')??node;
 const visible=o=>{for(let a=o;a;a=a.parent)if(!a.visible)return false;return true;};
 const bounds=new Box3(),faceBounds=new Box3();let lens=null;
 (cfg.headOnly?head:node).traverse(o=>{if(o.isMesh&&visible(o)&&!/Wake|Contact|Thruster|Propulsion|Thrust/.test(o.name))bounds.union(new Box3().setFromObject(o,true));});
 head.traverse(o=>{if(o.isMesh&&visible(o)&&(o.name==='LifeSafeFace'||/^(?:Support)?FaceGlass$/.test(o.material?.name??''))){faceBounds.union(new Box3().setFromObject(o,true));lens=o;}});
 const target=bounds.getCenter(new Vector3()),height=bounds.getSize(new Vector3()).y;
 const front=faceBounds.isEmpty()?new Vector3(0,0,1).applyQuaternion(head.getWorldQuaternion(new Quaternion())):faceBounds.getCenter(new Vector3()).sub(head.getWorldPosition(new Vector3()));front.y=0;if(front.lengthSq()<.00001)front.set(0,0,1).applyQuaternion(head.getWorldQuaternion(new Quaternion()));front.normalize();
 const points=[cfg.headOnly&&!cfg.rear&&!faceBounds.isEmpty()?faceBounds.getCenter(new Vector3()):new Box3().setFromObject(head,true).getCenter(new Vector3())],targets=[head];
 if(!cfg.headOnly){for(const name of ['MascotTorsoPivot','BodyPivot','PawFrontLeft','PawFrontRight','PawRearLeft','PawRearRight']){const part=node.getObjectByName(name);if(part){points.push(new Box3().setFromObject(part,true).getCenter(new Vector3()));targets.push(part);}}}
 if(points.length===1){points.push(target.clone());targets.push(cfg.headOnly?head:node);}
 const meshes=[],previous=new Map();scene.traverse(o=>{if(o.isMesh&&visible(o)&&!o.material?.transparent){meshes.push(o);if(!o.isInstancedMesh){previous.set(o,o.raycast);o.raycast=Mesh.prototype.raycast;}}});
 const ray=new Raycaster(),direction=new Vector3(),eye=new Vector3(),axis=new Vector3(0,1,0);let best=null;
 try{search:for(const distance of [Math.max(cfg.headOnly?.6:1.3,height*1.85),Math.max(cfg.headOnly?.5:1.2,height*1.50),Math.max(cfg.headOnly?.7:1.4,height*2.05),...(cfg.headOnly?[]:[1.1,.85])]){for(const rise of cfg.headOnly?[.08,.16,.3]:[.45,.85,1.15,1.6,2.0])for(const angle of angles){eye.copy(target).addScaledVector(direction.copy(front).applyAxisAngle(axis,angle),distance);eye.y+=rise;let score=0,headVisible=false;for(let pi=0;pi<points.length;pi++){direction.copy(points[pi]).sub(eye);const length=direction.length();ray.set(eye,direction.normalize());ray.far=length+.002;const hit=ray.intersectObjects(meshes,false)[0];let own=!hit;for(let p=hit?.object;p;p=p.parent)if(p===targets[pi])own=true;if(own){score++;if(pi===0)headVisible=true;}}if(headVisible&&(!best||score>best.score))best={eye:eye.toArray(),target:target.toArray(),score,samples:points.length,angle,rise,distance};if(headVisible&&score>=Math.max(2,points.length-1))break search;}if(best?.score===points.length)break;}}
 finally{previous.forEach((fn,o)=>o.raycast=fn);}
 if(!best||best.score<Math.max(2,points.length-1))throw Error('Actor framing occluded '+id+': '+JSON.stringify(best));
 controls.minDistance=.1;controls.maxDistance=100;controls.enableDamping=false;window.__ARCADIA_VISUAL_CAMERA__(best.eye,best.target);camera.updateMatrixWorld(true);const projected=points.map(p=>p.clone().project(camera).toArray());if(projected.some(p=>Math.abs(p[0])>.95||Math.abs(p[1])>.95||p[2]<-1||p[2]>1))throw Error('Actor framing outside screen '+id);return{...best,id,projected,headOnly:!!cfg.headOnly,rear:!!cfg.rear,hasLens:!!lens};
}
