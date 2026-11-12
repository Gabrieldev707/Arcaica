import type {Settings} from '../core/types';
/** Rendering budgets only. No automatic downgrade or operational state. */
export const artProfiles={
 HIGH:{aoScale:.5,aoSamples:20,aoStrength:.85,bloom:.085,glass:'TRANSMISSION',environment:.46,reflection:256,shadow:4096},
 BALANCED:{aoScale:.35,aoSamples:10,aoStrength:.68,bloom:.04,glass:'FRESNEL',environment:.42,reflection:0,shadow:2048},
 PERFORMANCE:{aoScale:0,aoSamples:0,aoStrength:0,bloom:0,glass:'FRESNEL',environment:.32,reflection:0,shadow:0},
} as const;
export function artProfile(preset:Settings['graphics']){return artProfiles[preset==='AUTO'?'BALANCED':preset];}

/** Vessel-specific budgets. Campus retains its existing profile unchanged. */
const vesselHigh={...artProfiles.HIGH,aoScale:.35,aoSamples:12,glass:'FRESNEL',shadow:4096} as const;
export function vesselArtProfile(preset:Settings['graphics']){return preset==='HIGH'?vesselHigh:artProfile(preset);}
