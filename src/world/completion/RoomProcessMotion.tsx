import {useMemo,useRef} from 'react';import {useFrame} from '@react-three/fiber';import {Group} from 'three';import {useArcadia} from '../../core/store';import {useQuietMotion} from '../HabitatLife';import {completionRoomSample} from './roomPresentation';
/** Imperceptible task-light settling. Does not imply a completed operation. */
export function RoomProcessMotion({scene,roomId}:{scene:Group;roomId:string}){
 const {core,command}=useArcadia(),quiet=useQuietMotion(),clock=useRef(0);
 const pivots=useMemo(()=>{const handle=scene.getObjectByName('ResistanceHandlePivot');return{light:scene.getObjectByName('CreativeTaskLight'),optics:scene.getObjectByName('AnalysisOpticsPivot'),sample:scene.getObjectByName('AnalysisSampleSupport'),pendulum:scene.getObjectByName('TrainingPendulum'),handle,handleY:handle?.position.y??0,load:scene.getObjectByName('LoadSupport')};},[scene]);
 const agents=core.agents.filter(a=>a.roomId===roomId);
 const stopped=command.emergency!=='CLEAR'||agents.every(a=>a.presence==='OFFLINE')||agents.some(a=>['BLOCKED','WAITING','ALERT','EXHAUSTED'].includes(a.presence));
 useFrame((_,dt)=>{if(quiet||stopped)return;clock.current+=Math.min(dt,.1);const t=clock.current;if(pivots.light)pivots.light.rotation.x=Math.sin(t*.28)*.018;if(pivots.optics){pivots.optics.rotation.y=Math.sin(t*.32)*.045;pivots.optics.rotation.x=Math.sin(t*.24)*.03;}if(pivots.sample)pivots.sample.rotation.y=Math.sin(t*.16)*.12;if(pivots.handle){const pose=completionRoomSample('ACADEMY',0,t),engaged=pose.station==='RESISTANCE_STATION'&&!pose.moving;pivots.handle.position.y=pivots.handleY-(engaged?.028*Math.sin(pose.phase*1.7)**2:0);}if(pivots.pendulum)pivots.pendulum.rotation.z=Math.sin(t*.55)*.018;scene.userData.illustrativeTime=t;});return null;
}
