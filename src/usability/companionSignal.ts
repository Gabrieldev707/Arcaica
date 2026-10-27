/** Tiny bridge between the Companion panel and its body in the world (BMO in the Reino): the world can ask the
 * panel to open, and reads whether it is open and what it is doing, to set BMO's face. No Core state. */
export type CompanionMood = 'CLOSED' | 'IDLE' | 'INPUT' | 'ACTING' | 'ERROR';
let mood: CompanionMood = 'CLOSED';
const listeners = new Set<() => void>();
export const companionMood = () => mood;
export function setCompanionMood(next: CompanionMood) {if (next !== mood) {mood = next; listeners.forEach(l => l());}}
export function onCompanionMood(listener: () => void) {listeners.add(listener); return () => {listeners.delete(listener);};}
export const openCompanion = () => window.dispatchEvent(new CustomEvent('arcadia:companion-open'));
