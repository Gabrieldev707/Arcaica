const keys=new Set(['support-git','support-maintenance','support-drone']);
export const supportAppearanceKey=value=>keys.has(value)?value:null;
export function parseSupportAppearance(value){
 const result={};if(!value||typeof value!=='object'||Array.isArray(value))return result;
 for(const key of ['shell','accent'])if(Object.hasOwn(value,key)&&typeof value[key]==='string'&&/^#[\da-f]{6}$/i.test(value[key]))result[key]=value[key].toLowerCase();
 return result;
}
/** Materials here are renderer-owned clones. Presence and face optics stay authoritative. */
export function applySupportAppearance(originals,appearance){
 for(const [material,color]of originals){
  const channel=material.name==='SupportCeramic'?'shell':['SupportMachined','SupportServiceAmber'].includes(material.name)?'accent':null;
  if(!channel)continue;
  if(appearance[channel])material.color.set(appearance[channel]);else material.color.copy(color);
 }
}
