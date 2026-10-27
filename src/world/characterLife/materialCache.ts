import type {Material} from 'three';
/** Dispose stale owned shader clones after every live mesh has its new assignment. */
export function pruneOwnedMaterials(pool:Map<Material,Material>,active:ReadonlySet<Material>):number{let released=0;for(const[base,owned]of pool)if(!active.has(base)){owned.dispose();pool.delete(base);released++;}return released;}
