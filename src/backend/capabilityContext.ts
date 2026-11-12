import type {CapabilityLinkDto,CapabilityMapDto} from './types';

/** A relationship is visible to both ends; unrelated projects never enter a room's panel. */
export function scopeCapabilityMap(map:CapabilityMapDto,projectId?:string):CapabilityMapDto{
 if(projectId===undefined)return map;
 return {links:map.links.filter(l=>l.consumerProjectId===projectId||l.providerProjectId===projectId),calls:map.calls.filter(c=>c.consumerProjectId===projectId||c.providerProjectId===projectId),unmet:map.unmet.filter(u=>u.projectId===projectId)};
}
/** The existing tool runtime resolves by capability, so require one approved provider before creating a request. */
export function hasUniqueProvider(map:CapabilityMapDto,link:CapabilityLinkDto){
 const providers=map.links.filter(l=>l.consumerProjectId===link.consumerProjectId&&l.capability===link.capability&&l.status==='APPROVED');
 return providers.length===1&&providers[0].providerProjectId===link.providerProjectId;
}
