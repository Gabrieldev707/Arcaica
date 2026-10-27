import type {ProjectMemorySource} from './types';
export type SourceAction='check'|'pause'|'resume'|'retry'|'cancel'|'revoke'|'watch';
export function projectSourceView(item:ProjectMemorySource):{label:string;actions:SourceAction[]};
export function connectionError(code?:string):string;
