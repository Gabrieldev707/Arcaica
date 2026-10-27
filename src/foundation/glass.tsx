import {useDismissLayer} from '../usability/dismissal';
import {useEffect,useRef} from 'react';
import type {HTMLAttributes,ReactNode} from 'react';
import type {GlassLevel} from './preferences';
type GlassProps=HTMLAttributes<HTMLElement>&{level?:GlassLevel};
const classes=(name:string,props:GlassProps)=>`glass g-surface g-${props.level||'regular'} ${name} ${props.className||''}`;
export function GlassPanel(props:GlassProps){const {level,...rest}=props;return <section {...rest} data-glass={level} className={classes('g-panel',props)}/>;}
export function GlassSidebar(props:GlassProps){const {level,...rest}=props;return <aside {...rest} data-glass={level} className={classes('g-sidebar',props)}/>;}
export function GlassDock(props:GlassProps){const {level,...rest}=props;return <nav {...rest} data-glass={level} className={classes('g-dock',props)}/>;}
export function GlassPopover(props:GlassProps){const {level,...rest}=props;return <aside {...rest} data-glass={level} className={classes('g-popover',props)}/>;}
export function GlassCard(props:HTMLAttributes<HTMLDivElement>){return <div {...props} className={`g-card ${props.className||''}`}/>;}
export function GlassToast(props:GlassProps){const {level,...rest}=props;return <aside role="status" {...rest} data-glass={level} className={classes('g-toast',props)}/>;}
export function GlassTooltip({label,children}:{label:string;children:ReactNode}) {return <span className="g-tooltip-anchor">{children}<span className="g-tooltip" aria-hidden="true">{label}</span></span>;}
export function GlassModal({label,close,children}:{label:string;close:()=>void;children:ReactNode}) {
 const ref=useRef<HTMLElement>(null);
 useDismissLayer({priority:110,selector:'.g-modal',close});
 useEffect(()=>{const prior=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLElement>('button,input')?.focus();const onKey=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopImmediatePropagation();return;}if(e.key==='Tab'){const items=ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]');if(!items?.length)return;const first=items[0],last=items[items.length-1];e.stopImmediatePropagation();if(!ref.current?.contains(document.activeElement)){e.preventDefault();(e.shiftKey?last:first).focus();}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};window.addEventListener('keydown',onKey,true);return()=>{window.removeEventListener('keydown',onKey,true);prior?.focus();};},[close]);
 return <div className="g-modal-backdrop"><section className="glass g-surface g-elevated g-modal" ref={ref} role="alertdialog" aria-modal="true" aria-label={label} onClick={e=>e.stopPropagation()}>{children}</section></div>;
}
