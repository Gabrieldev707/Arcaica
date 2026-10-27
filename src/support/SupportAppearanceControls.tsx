import {supportAppearanceActions,useSupportAppearance} from './appearance';
import {supportAppearanceKey} from './appearanceModel.mjs';
export function SupportAppearanceControls({id}:{id:string}){
 const state=useSupportAppearance();if(!supportAppearanceKey(id))return null;
 const appearance=state.values[id]||{};
 return <fieldset className="support-appearance"><legend>Aparência</legend>
  <label className="as-color">Carcaça<input aria-label="Cor da carcaça do auxiliar" type="color" value={appearance.shell||'#e5edf3'} onChange={event=>supportAppearanceActions.set(id,{shell:event.target.value})}/><span>{appearance.shell||'Original'}</span></label>
  <label className="as-color">Detalhes<input aria-label="Cor dos detalhes do auxiliar" type="color" value={appearance.accent||'#768a9b'} onChange={event=>supportAppearanceActions.set(id,{accent:event.target.value})}/><span>{appearance.accent||'Original'}</span></label>
  <div className="as-actions"><button onClick={()=>supportAppearanceActions.reset(id)}>Restaurar cores originais</button></div>
  <p className="as-note">Preferência visual salva neste dispositivo. Os LEDs continuam indicando o estado do personagem.</p>
  {state.storageError&&<p role="alert" className="personal-error">Não foi possível salvar as cores neste dispositivo.</p>}
 </fieldset>;
}
