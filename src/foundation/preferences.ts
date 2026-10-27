export type NavigationMode='EXPANDED'|'COMPACT'|'HIDDEN';
export type GlassLevel='subtle'|'regular'|'elevated';
export interface PresentationPreferences {navigation:NavigationMode;opacity:number}
export function parsePreferences(value:unknown):PresentationPreferences {
 const input=value&&typeof value==='object'?value as Partial<PresentationPreferences>:{};
 return {navigation:['EXPANDED','COMPACT','HIDDEN'].includes(input.navigation||'')?input.navigation!:'COMPACT',opacity:typeof input.opacity==='number'&&Number.isFinite(input.opacity)?Math.min(.94,Math.max(.35,input.opacity)):.78};
}
type RGB=readonly number[];
function luminance(rgb:RGB) {return rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);}
export function contrastRatio(a:RGB,b:RGB) {const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
/** Composite extremes in sRGB, matching CSS alpha blending. No screenshot sampling or render-loop updates. */
export function glassPolicy(theme:'dark'|'light',requested:number,level:GlassLevel='regular') {
 const surface=theme==='dark'?[32,38,44]:[225,229,233];
 const foreground=theme==='dark'?[245,247,249]:[28,34,40];
 const secondary=theme==='dark'?[212,218,224]:[48,55,61];
 const worst=theme==='dark'?255:0;
 let low=0,high=1;
 for(let i=0;i<24;i++) {const middle=(low+high)/2;const backdrop=surface.map(v=>v*middle+worst*(1-middle));if(Math.min(contrastRatio(foreground,backdrop),contrastRatio(secondary,backdrop))>=4.5)high=middle;else low=middle;}
 const minimum=Math.max(high,level==='elevated'?(theme==='dark'?.82:.76):0);
 const alpha=Math.max(parsePreferences({opacity:requested}).opacity,minimum);
 return {alpha,minimum,surface,foreground,secondary,limited:requested<minimum};
}
