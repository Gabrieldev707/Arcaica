export const noteTints:readonly string[];
export function noteTint(id:string,preferences?:Record<string,string>):string;
export function sanitizeNoteTints(value:unknown):Record<string,string>;
