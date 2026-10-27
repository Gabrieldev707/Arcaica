import {MeshStandardMaterial} from 'three';

/** Sub-millimetre finish in world space, shared by instances. No texture fetch
 * or new geometry; preserves authored albedo instead of whitening every role. */
export function applySurfaceFinish(material:MeshStandardMaterial){
 const name=material.name;
 if(/Glass|LED|Cyan|Warm|Energy|Hologram|Screen|Sign/.test(name))return;
 const metal=/Titanium|Brushed|Metal|Anodized|Machined/.test(name);
 const stone=/Floor|Mineral|Plaza|Walk|Ceramic|Porcelain/.test(name);
 const leaf=/Leaf/.test(name);
 const fabric=/Fabric|Upholstery/.test(name);
 if(!metal&&!stone&&!leaf&&!fabric)return;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vFinishWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 finishPosition=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   finishPosition=instanceMatrix*finishPosition;
   #endif
   vFinishWorld=(modelMatrix*finishPosition).xyz;`);
  shader.fragmentShader='varying vec3 vFinishWorld;\nfloat finishHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float finishGrain=finishHash(floor(vFinishWorld*${fabric?'450.':metal?'900.':'320.'}));
   diffuseColor.rgb *= ${leaf?'mix(.82,1.08,finishHash(floor(vFinishWorld*12.)))':fabric?'(.93+.07*finishGrain)':metal?'(.98+.02*finishGrain)':'(.965+.035*finishGrain)'};`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+(finishGrain-.5)*${fabric?'.10':metal?'.055':'.07'},.12,1.);`);
 };
 material.customProgramCacheKey=()=>`ArcadiaSurfaceFinish3-${metal}-${stone}-${leaf}-${fabric}`;
}
