import {secondaryObstacles} from '../nature/natureLayout';
import {Box3,Mesh, Vector3} from 'three';
import {flightHeight} from './movementPolicy.mjs';
import {findRoute,pointFree,snapPoint,validateSegments} from './navigationGrid.mjs';
import type {NavigationGrid} from './navigationGrid.mjs';
import type {BufferAttribute, Object3D} from 'three';

/** Walkable map of the Reino, derived from the exported scenery itself: every triangle of the static GLBs that
 * reaches into the body band above the local ground (walls, trunks, fences, parapets, stalls, barrels, bushes)
 * blocks its cells; low stone triangles (roads, plaza, yards) make cells cheaper so robots keep to the roads.
 * A* over the grid + line-of-sight smoothing gives paths that never cut through scenery. Presentation only. */

const CELL = .25, HALF = 46, N = Math.round(HALF * 2 / CELL);
const BODY_LO = .14, BODY_HI = 1.25;   // body band (m above ground) and robot radius in cells

type Ground = (x: number, z: number) => number;
type Nav = NavigationGrid;
let nav: Nav | null = null;
let airBoxes:{min:number[];max:number[]}[]=[];

const cellOf = (v: number) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
const isRotor=(o:Object3D)=>o.name==='ReinoLand_WindmillSails';
function rotorAncestor(o:Object3D){let parent=o.parent;while(parent){if(isRotor(parent))return parent;parent=parent.parent}return null;}
/** Decorative rotating crystals are not navigation revisions or physical obstacles. */
export function reinoLayoutRevision(roots:Object3D[]){
 const parts:string[]=[];for(const root of roots){root.updateMatrixWorld(true);parts.push(root.uuid);root.traverse(o=>{
  if(isRotor(o)){parts.push(o.uuid+':'+o.getWorldPosition(new Vector3()).toArray()+':'+o.getWorldScale(new Vector3()).toArray().map(v=>Math.round(v*1e6)/1e6));return}
  if(!(o instanceof Mesh)||o.userData.supportCharacter||o.userData.agentId)return;
  if(rotorAncestor(o)){parts.push(o.geometry.uuid+':'+o.visible+':'+o.matrix.elements.join(','));return}
  const material=Array.isArray(o.material)?o.material[0]:o.material;
  if(/glow|arcane|flag|crystal|lily/i.test(String(material?.name??'')))return;
  parts.push(o.geometry.uuid+':'+o.visible+':'+o.matrixWorld.elements.join(','));
 })}return parts.join('|');
}

/** Build once the Reino scenery has mounted (cheap to call again: no-op when built). */
export function buildReinoNav(roots: Object3D[], ground: Ground, revision = roots.map(root => root.uuid).sort().join('|')) {
  if (nav?.revision === revision) return nav;
  const t0 = performance.now();
  const solid = new Uint8Array(N * N), road = new Uint8Array(N * N);
  airBoxes=[];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if(isRotor(o)){
        // All possible sail orientations occupy this swept sphere, not a new grid every turn.
        const hub=o.getWorldPosition(new Vector3()),point=new Vector3();let radius=0;
        o.traverse(part=>{if(!(part instanceof Mesh))return;const positions=part.geometry.getAttribute('position');for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);radius=Math.max(radius,point.distanceTo(hub))}});
        airBoxes.push({min:[hub.x-radius,hub.y-radius,hub.z-radius],max:[hub.x+radius,hub.y+radius,hub.z+radius]});
        for(let j=cellOf(hub.z-radius);j<=cellOf(hub.z+radius);j++)for(let i=cellOf(hub.x-radius);i<=cellOf(hub.x+radius);i++){
          const x=-HALF+(i+.5)*CELL,z=-HALF+(j+.5)*CELL;if(Math.hypot(x-hub.x,z-hub.z)<=radius+CELL&&hub.y-radius-ground(x,z)<BODY_HI)solid[j*N+i]=1;
        }return;
      }
      if (!(o instanceof Mesh) || !o.visible || o.userData.supportCharacter || o.userData.agentId) return;
      if(rotorAncestor(o))return;
      const material = Array.isArray(o.material) ? o.material[0] : o.material;
      const name = String(material?.name ?? '');
      if (/glow|arcane|flag|crystal|lily/i.test(name)) return;      // light, banners and floating bits never block
      const bounds=new Box3().setFromObject(o);if(bounds.max.y>3)airBoxes.push({min:bounds.min.toArray(),max:bounds.max.toArray()});
      const water = /water/i.test(name), stone = /stone|grout/i.test(name);
      const g = o.geometry; const pos = g.getAttribute('position') as BufferAttribute; const index = g.index;
      const count = index ? index.count : pos.count; const m = o.matrixWorld;
      for (let t = 0; t < count; t += 3) {
        const ia = index ? index.getX(t) : t, ib = index ? index.getX(t + 1) : t + 1, ic = index ? index.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(m); b.fromBufferAttribute(pos, ib).applyMatrix4(m); c.fromBufferAttribute(pos, ic).applyMatrix4(m);
        const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x), minZ = Math.min(a.z, b.z, c.z), maxZ = Math.max(a.z, b.z, c.z);
        if (maxX < -HALF || minX > HALF || maxZ < -HALF || minZ > HALF) continue;
        // Walk the triangle surface in steps under half a cell (vertical walls project to a line; this still hits it).
        const steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (CELL * .45)));
        const sample = (fn: (x: number, z: number, y: number) => void) => {
          for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
            const u = i / steps, v = j / steps;
            fn(a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.z + (b.z - a.z) * u + (c.z - a.z) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v);
          }
        };
        const gx = (minX + maxX) / 2, gz = (minZ + maxZ) / 2, base = ground(gx, gz);
        const lo = Math.min(a.y, b.y, c.y) - base, hi = Math.max(a.y, b.y, c.y) - base;
        if (water) {                       // rivers are not walkable except where a deck crosses them
          if (base > .05) continue;
          sample((x, z) => {solid[cellOf(z) * N + cellOf(x)] = 1;});
          continue;
        }
        if (hi < BODY_LO) {
          if (stone && maxX - minX < 1.5 && maxZ - minZ < 1.5) sample((x, z) => {road[cellOf(z) * N + cellOf(x)] = 1;});
          continue;
        }
        if (lo > BODY_HI) continue;
        // Only the parts of the triangle that sit inside the body band block (a sloped roof or awning far above
        // the ground does not; its low corner might).
        sample((x, z, y) => {const h = y - ground(x, z); if (h > BODY_LO && h < BODY_HI) solid[cellOf(z) * N + cellOf(x)] = 1;});
      }
    });
  }
  // Instanced secondary trees are stamped from their real roots, never from the prototype mesh at (0,0).
  for(const obstacle of secondaryObstacles()){
    const [x,y,z]=obstacle.position,r=obstacle.radius;
    airBoxes.push({min:obstacle.bounds.min,max:obstacle.bounds.max});
    if(obstacle.bounds.max[1]-ground(x,z)<BODY_LO||y-ground(x,z)>BODY_HI)continue;
    for(let j=cellOf(z-r);j<=cellOf(z+r);j++)for(let i=cellOf(x-r);i<=cellOf(x+r);i++){
      const px=-HALF+(i+.5)*CELL,pz=-HALF+(j+.5)*CELL;
      if(Math.hypot(px-x,pz-z)<=r+CELL*.71)solid[j*N+i]=1;
    }
  }
  // Raw occupancy: the route core applies actor clearance once, per radius/revision.
  const blocked = solid;
  const cost = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) cost[k] = road[k] ? 1 : 1.8;
  nav = {blocked, cost, size:N, cell:CELL, half:HALF, revision};
  if (import.meta.env?.DEV) Object.assign(window, {__REINO_NAV__: {N, CELL, HALF, blocked, road, ms: performance.now() - t0}});
  return nav;
}
export const reinoNavReady = () => !!nav;

/** Reset when the mounted scene/layout changes; callers stay stopped until rebuilt. */
export function clearReinoNav(){nav=null;airBoxes=[];}
export function navAirHeight(point:[number,number,number],radius=.7){return nav?flightHeight(point,airBoxes,radius):null;}
export const navRevision=()=>nav?.revision;
export const navReadyRoute=(a:[number,number],b:[number,number],radius=.25)=>findRoute(nav,a,b,radius);
export function navPath(a:[number,number],b:[number,number],radius=.25):[number,number][]{return navReadyRoute(a,b,radius).points;}
export function navFree(x:number,z:number,radius=.25){return pointFree(nav,[x,z],radius);}
export function navSnap(x:number,z:number,radius=.25):[number,number]{return snapPoint(nav,[x,z],radius)??[x,z];}
export function navSegments(points:[number,number][],radius=.25){return validateSegments(nav,points,radius);}
if (import.meta.env.DEV) Object.assign(window, {__REINO_ROUTE__: navReadyRoute});
