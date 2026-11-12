import pack from './catalog.json';
import campus from './campusPlacements.json';
import secondary from './secondaryPlacements.json';
import {botanicalCompositions} from '../botanicalLayout';
import type {Settings,WorldTheme} from '../../core/types';

export const naturePack=pack;
export const protectedPrincipalTree=secondary.protectedPrincipal;
export type NatureAsset=keyof typeof pack.models;
type Vec3=[number,number,number];
export type NaturePlacement={id:string;asset:NatureAsset;position:Vec3;rotation:number;scale:number;role:'forest'|'meadow'|'planter'|'pocket'|'secondary-tree'|'secondary-bush'|'horizon';tier:number;shadow?:boolean;tint?:string};
type SecondaryPlant={id:string;kind:'broad'|'pine'|'bush';zone:'village'|'horizon';x:number;y:number;z:number;height:number;radius?:number};
export const natureClearances={cameraRadius:46,walkHalf:46,plazaRadius:8.8,soilRadius:.27089,soilHeight:.41612,crownRadius:.68} as const;
const colours=['#e8eddf','#dce8d2','#e2ead8','#d5e2ce'];
const radiusOf=(asset:NatureAsset)=>{const b=pack.models[asset].bounds;return Math.hypot(Math.max(Math.abs(b.min[0]),Math.abs(b.max[0])),Math.max(Math.abs(b.min[2]),Math.abs(b.max[2])));};
const heightOf=(asset:NatureAsset)=>pack.models[asset].bounds.max[1]-pack.models[asset].bounds.min[1];

const forest: NaturePlacement[]=campus.placements.map((p,i)=>{
 let asset:NatureAsset=p.asset as NatureAsset,scale=p.scale;
 if(/Tree/.test(p.asset)){asset=p.asset.startsWith('Maple')?'NormalTree_3':p.asset==='BirchTree_2'?'NormalTree_2':'PineTree_3';scale=p.scale*4.8/heightOf(asset);}
 if(p.asset==='Bush_Small'||p.asset==='Bush_Small_Flowers'){asset=p.asset==='Bush_Small'?'Bush_Large':'Bush_Large_Flowers';scale=p.scale*.8/heightOf(asset);}
 return {...p,asset,scale,position:p.position as Vec3,role:p.role as NaturePlacement['role'],tint:colours[i%colours.length]};
});

function secondaryPlacements(graphics:Settings['graphics']):NaturePlacement[]{
 const result:NaturePlacement[]=[];
 (secondary.placements as SecondaryPlant[]).forEach((p,i)=>{
  const horizon=p.zone==='horizon';
  if(horizon&&(graphics==='PERFORMANCE'?i%3!==0:graphics!=='HIGH'&&i%5===0&&i%3!==0))return;
  let asset:NatureAsset=p.kind==='bush'?(i%5===0?'Bush_Large_Flowers':'Bush_Large'):p.kind==='pine'?(i%2===0?'PineTree_1':'PineTree_3'):(i%2===0?'NormalTree_2':'NormalTree_3');
  if(p.kind!=='bush'&&(horizon||graphics==='PERFORMANCE'))asset=(asset+'_Far')as NatureAsset;
  const height=p.kind==='bush'?Math.max(.35,Math.min(1.05,p.height)):(horizon?1.05:.97)*p.height;
  let scale=height/heightOf(asset);
  if(!horizon)scale=Math.min(scale,(p.kind==='bush'?Math.max(.45,Math.min(.95,p.radius??.7))*1.3:2.6)/radiusOf(asset));
  result.push({id:'refined-'+p.id,asset,position:[p.x,p.y,p.z],rotation:i*2.399963,scale,role:horizon?'horizon':p.kind==='bush'?'secondary-bush':'secondary-tree',tier:0,shadow:!horizon&&Math.abs(p.x)<38&&Math.abs(p.z+8)<38,tint:colours[i%colours.length]});
 });
 return result;
}

function vesselPlacements():NaturePlacement[]{
 const result:NaturePlacement[]=[];
 botanicalCompositions.forEach((family,f)=>family.forEach((p,i)=>{
  const x=Math.sin(p.angle)*p.radius,z=Math.cos(p.angle)*p.radius,y=-.11+natureClearances.soilHeight*p.scale;
  const asset:NatureAsset=f===0?'NormalTree_2':f===1?'Flower_2_Clump':'NormalTree_3';
  const fit=Math.min([1.4,.7,1.55][f]*p.scale/heightOf(asset),natureClearances.crownRadius*p.scale/radiusOf(asset),.25*p.scale/pack.models[asset].baseRadius);
  result.push({id:`planter-${f}-${i}`,asset,position:[x,y,z],rotation:p.angle+i*.43,scale:fit,role:'planter',tier:i});
  for(const side of [-1,1])result.push({id:`planter-${f}-${i}-grass-${side}`,asset:'Grass_Small',position:[x+Math.cos(p.angle)*side*.13*p.scale,y,z-Math.sin(p.angle)*side*.13*p.scale],rotation:p.angle,scale:.24*p.scale,role:'planter',tier:i});
 }));
 for(const [i,a]of [1.76,3.10].entries())for(const [j,offset]of [-.11,.11].entries())result.push({id:`pocket-${i}-${j}`,asset:i===0?'Flower_1_Clump':'Flower_2_Clump',position:[Math.sin(a+offset)*3.65,.38,Math.cos(a+offset)*3.65],rotation:a,scale:.33,role:'pocket',tier:0});
 return result;
}
const vessel=vesselPlacements();
const layouts=new Map<string,NaturePlacement[]>();
export function naturePlacements(world:WorldTheme,graphics:Settings['graphics']):NaturePlacement[]{
 const key=world+':'+graphics;let result=layouts.get(key);if(result)return result;
 const tier=graphics==='PERFORMANCE'?0:graphics==='HIGH'?2:1;
 result=world==='CAMPUS'?[...forest.filter(p=>p.tier<=tier),...secondaryPlacements(graphics)]:vessel.filter(p=>p.tier<=tier);
 layouts.set(key,result);return result;
}
function transformedBounds(p:NaturePlacement,bounds:{min:number[];max:number[]}){
 const c=Math.cos(p.rotation),s=Math.sin(p.rotation),min:Vec3=[Infinity,Infinity,Infinity],max:Vec3=[-Infinity,-Infinity,-Infinity];
 for(const x of [bounds.min[0],bounds.max[0]])for(const y of [bounds.min[1],bounds.max[1]])for(const z of [bounds.min[2],bounds.max[2]]){
  const q=[p.position[0]+(x*c+z*s)*p.scale,p.position[1]+y*p.scale,p.position[2]+(-x*s+z*c)*p.scale];q.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});
 }
 return {min,max};
}
export const naturePlacementBounds=(p:NaturePlacement)=>transformedBounds(p,pack.models[p.asset].bounds);
/** Stable physics silhouettes, independent of rendering density or LOD. Never scan an instanced prototype at origin. */
export function secondaryObstacles(){
 return naturePlacements('CAMPUS','HIGH').filter(p=>p.role==='secondary-tree'||p.role==='secondary-bush').map(p=>{
  const model=pack.models[p.asset];
  return {id:p.id,position:p.position,radius:p.role==='secondary-bush'?radiusOf(p.asset)*p.scale:Math.max(.18,model.baseRadius*p.scale),bounds:naturePlacementBounds(p),crown:transformedBounds(p,'crownBounds'in model?model.crownBounds:model.bounds)};
 });
}
