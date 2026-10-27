import type {Color,MeshStandardMaterial} from 'three';
export type SupportAppearance={shell?:string;accent?:string};
export function supportAppearanceKey(value:unknown):string|null;
export function parseSupportAppearance(value:unknown):SupportAppearance;
export function applySupportAppearance(originals:Map<MeshStandardMaterial,Color>,appearance:SupportAppearance):void;
