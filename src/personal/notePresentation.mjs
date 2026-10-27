export const noteTints=['cyan','amber','rose','violet','mint'];
export function noteTint(id,preferences={}){if(noteTints.includes(preferences[id]))return preferences[id];let hash=0;for(const char of id)hash=(hash*31+char.charCodeAt(0))>>>0;return noteTints[hash%noteTints.length]}
export function sanitizeNoteTints(value){if(!value||Array.isArray(value)||typeof value!=='object')return {};return Object.fromEntries(Object.entries(value).filter(([id,tint])=>/^[a-zA-Z0-9-]{1,64}$/.test(id)&&noteTints.includes(tint)).slice(0,1000))}
