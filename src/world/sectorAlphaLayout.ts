import type {Room,WorldTheme} from '../core/types';

/** World projection of the five existing Alpha slots; no registry writes. */
export const alphaSlots:Record<string,[number,number,number]>={
 'alpha-0':[-8.827619,0,-6.811435], 'alpha-1':[8.827619,0,-6.811435],
 'alpha-2':[-10.516353,0,3.705243], 'alpha-3':[0,0,11.15], 'alpha-4':[10.516353,0,3.705243],
};
/** Campus Reino slots around the Praça do Mercado. Mirrors SLOTS3 in assets/blender/campus_reino_kit.py. */
export const reinoSlots:Record<string,[number,number,number]>={
 COMMAND:[0,0,-21], LAB:[16,0,-4], ACADEMY:[-16,0,-4], WORKSHOP:[-18,0,7], STUDIO:[18,0,7],
};
export function roomPosition(room:Room,world:WorldTheme,integrated:boolean):[number,number,number]{
 if(world==='CAMPUS')return reinoSlots[room.template]||room.position;
 return world==='VESSEL'&&integrated&&room.sectorId==='sector-alpha'?(alphaSlots[room.slotId]||room.position):room.position;
}
/** Static extension anchors only. Destinations deliberately absent. */
export const alphaConnections=[.72,2.42,3.86,5.56].map(angle=>({angle,radius:16.9,innerRadius:16.35,outerRadius:20.81,width:3.2,door:{kind:'SLIDING',leafTravel:1.45,triggerRadius:2.2}}));
