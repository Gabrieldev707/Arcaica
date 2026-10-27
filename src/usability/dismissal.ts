import {useEffect,useRef} from 'react';
import {DismissStack,type DismissEntry} from './dismissalModel.mjs';
const stack=new DismissStack();
let installed=false;
let pointer:{x:number;y:number;entry:DismissEntry|undefined;stamp:unknown;target:Element;inside:boolean;dragged:boolean}|undefined;
function install(){
 if(installed)return;installed=true;
 window.addEventListener('keydown',event=>{if(event.key==='Escape'&&stack.dismissTop()){event.preventDefault();event.stopImmediatePropagation()}},true);
 document.addEventListener('pointerdown',event=>{if(event.button!==0||!(event.target instanceof Element))return;const entry=stack.top();pointer={x:event.clientX,y:event.clientY,entry,stamp:entry?.stamp?.(),target:event.target,inside:entry?.inside?.(event.target)===true,dragged:false}},true);
 document.addEventListener('pointermove',event=>{if(pointer&&Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>6)pointer.dragged=true},true);
 document.addEventListener('click',event=>{const down=pointer;pointer=undefined;const entry=stack.top();if(!down||down.dragged||down.inside||!entry||entry!==down.entry||!(event.target instanceof Element)||Math.hypot(event.clientX-down.x,event.clientY-down.y)>6)return;if(entry.stamp&&entry.stamp()!==down.stamp)return;if(entry.inside?.(down.target)||entry.inside?.(event.target))return;stack.dismissTop()});
}
/** No backdrop over the canvas: dragging the world never dismisses a sheet. */
export function useDismissLayer({enabled=true,priority,group,selector,close,canClose,identity,stamp}:{enabled?:boolean;priority:number;group?:string;selector:string;close:()=>void;canClose?:()=>boolean;identity?:unknown;stamp?:()=>unknown}){
 const latest=useRef({close,canClose,stamp});latest.current={close,canClose,stamp};
 useEffect(()=>{if(!enabled)return;install();return stack.register({priority,group,inside:target=>!!target.closest(selector),close:()=>latest.current.close(),canClose:()=>latest.current.canClose?.()!==false,stamp:()=>latest.current.stamp?.()})},[enabled,priority,group,selector,identity]);
}
