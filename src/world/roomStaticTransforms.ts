import type {Object3D} from 'three';
/** Authored room pivots stay live; fixed furniture keeps its imported local matrix. */
export function freezeRoomTransforms<T extends Object3D>(root:T):T{
 root.traverse(node=>{if(node===root||/Repair|Pivot|Handle|TaskLight|SampleSupport|Pendulum|LoadSupport/.test(node.name))return;const material=Reflect.get(node,'material');if(material&&!Array.isArray(material)&&/HologramMap/.test(material.name))return;node.updateMatrix();node.matrixAutoUpdate=false;});return root;
}
