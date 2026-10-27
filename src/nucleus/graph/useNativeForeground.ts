import {useEffect,useState} from 'react';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {isTauri} from '../../backend/arcadiaApi';
import {renderForeground} from './foregroundPolicy.mjs';

/** WebView2 can keep document.visibilityState=visible while its native window is minimized. */
export function useNativeForeground(){
 const [foreground,setForeground]=useState(true);
 useEffect(()=>{
  if(!isTauri())return;
  const native=getCurrentWindow();let gone=false,epoch=0,nativeFocused=false,minimized=false;const stops:(()=>void)[]=[];
  const publish=()=>{if(!gone)setForeground(renderForeground(nativeFocused,document.hasFocus(),minimized))};
  const refresh=()=>{const ticket=++epoch;publish();void Promise.all([native.isFocused(),native.isMinimized()]).then(([focused,hidden])=>{if(!gone&&ticket===epoch){nativeFocused=focused;minimized=hidden;publish()}}).catch(()=>{})};
  const subscribe=(pending:Promise<()=>void>)=>void pending.then(stop=>{if(gone)stop();else{stops.push(stop);refresh()}}).catch(()=>{});
  subscribe(native.onFocusChanged(({payload})=>{nativeFocused=payload;refresh()}));
  subscribe(native.onResized(refresh));
  window.addEventListener('focus',refresh);window.addEventListener('blur',refresh);document.addEventListener('visibilitychange',refresh);refresh();
  return()=>{gone=true;epoch++;stops.forEach(stop=>stop());window.removeEventListener('focus',refresh);window.removeEventListener('blur',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[]);
 return foreground;
}
