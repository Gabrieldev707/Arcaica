export type AmbientKind='AGENT'|'GIT_CHASSIS'|'MAINTENANCE_CHASSIS'|'DRONE';
export type AmbientPoint=readonly[number,number,number];
export type AmbientActor={key:string;kind:AmbientKind;region:'RING'|'DOME'|'OUTER';route:readonly AmbientPoint[];phaseOffset:number};
const polar=(r:number,a:number,y:number):AmbientPoint=>[Math.sin(a)*r,y,Math.cos(a)*r];
/** Industrial extras only. Keys identify instances, never operational entities. */
export const ambientPopulation:readonly AmbientActor[]=[
 {key:'ring-service-a',kind:'AGENT',region:'RING',route:[polar(23.42,.40,.18),polar(23.42,.64,.18)],phaseOffset:1.8},
 {key:'ring-service-b',kind:'AGENT',region:'RING',route:[polar(23.42,1.45,.18),polar(23.42,1.69,.18)],phaseOffset:4.1},
 {key:'ring-service-c',kind:'AGENT',region:'RING',route:[polar(23.42,2.70,.18),polar(23.42,2.94,.18)],phaseOffset:8.6},
 {key:'ring-service-d',kind:'AGENT',region:'RING',route:[polar(23.42,4.0,.18),polar(23.42,4.24,.18)],phaseOffset:11.2},
 {key:'plaza-inspector',kind:'MAINTENANCE_CHASSIS',region:'DOME',route:[[-3.6,.06,-2.5],[-3.8,.06,-2.4]],phaseOffset:54},
 {key:'ring-industrial',kind:'GIT_CHASSIS',region:'RING',route:[polar(23.42,5.35,.06),polar(23.42,5.59,.06)],phaseOffset:3.2},
 {key:'dome-industrial',kind:'GIT_CHASSIS',region:'DOME',route:[[0,.06,-8.7],[1.7,.06,-8.7]],phaseOffset:36},
 {key:'outer-surveyor',kind:'DRONE',region:'DOME',route:[[-10,5,0],[-10,5,3]],phaseOffset:11},
 {key:'dome-surveyor-a',kind:'DRONE',region:'DOME',route:[[-4,5,-6],[-4,5,-1]],phaseOffset:47},
 {key:'dome-surveyor-b',kind:'DRONE',region:'DOME',route:[[4,6,3],[6,6,6]],phaseOffset:79},
];
