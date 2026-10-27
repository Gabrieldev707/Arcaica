import {Material,MeshStandardMaterial} from 'three';
/** Only deliberately authored immutable surfaces join the completion pool. */
export function isCompletionStatic(source:MeshStandardMaterial){
 return source.name.startsWith('CompletionStatic_')&&!/Face|LED|Display|Screen|Git|Energy|Glass/.test(source.name)&&source.emissive.getHex()===0&&source.onBeforeCompile===Material.prototype.onBeforeCompile;
}
