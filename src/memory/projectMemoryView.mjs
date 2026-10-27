const labels={QUEUED:'Na fila',INDEXING:'Indexando',UPDATED:'Atualizado',PARTIAL:'Cobertura parcial',PAUSED:'Pausado',INTERRUPTED:'Interrompido',UNAVAILABLE:'Pasta indisponível',NOT_INDEXED:'Ainda não indexado'};
export function projectSourceView(item){
 if(item.source.status!=='ENABLED')return {label:'Acesso revogado',actions:[]};
 const actions=[],job=item.job?.state,m=item.monitor;
 if(item.canIndex){
  if(!m)actions.push('watch');
  else if(['RUNNING','QUEUED'].includes(job))actions.push('pause','cancel');
  else if(['CANCELLED','FAILED'].includes(job))actions.push('retry',...(m?.enabled?['pause']:[]));
  else if(job==='PAUSED'&&m.enabled)actions.push('resume','pause');
  else if(m&&!m.enabled)actions.push('resume');
  else actions.push('check','pause');
 }
 actions.push('revoke');
 return {label:!item.canRead?'Leitura não autorizada':labels[item.coverage?.state]||(m?.enabled?'Aguardando indexação':'Pausado'),actions};
}
export function connectionError(code){return ({VALIDATION:'Confira o nome, o caminho e escolha um único destino.',PERMISSION_DENIED:'Acesso negado. Confira as permissões da fonte; reconectar não remove uma negação.',SOURCE_CHANGED:'A identidade da pasta mudou ou ela foi substituída. Confira o cadastro antes de reconectar.',CONFLICT:'O estado mudou, a pasta já tem outro acompanhamento ou o limite de 16 acompanhamentos foi atingido. Atualize os dados e confira as fontes.',NOT_FOUND:'Project ou pasta não encontrados. Confira o caminho e atualize os Projects.',UNAVAILABLE:'O backend está ocupado. Seu cadastro confirmado permanece salvo; tente novamente.',DATABASE:'Não foi possível salvar. Os dados anteriores foram preservados.'})[code]||'Não foi possível concluir. Confira a pasta, o acesso e o backend; tente novamente.'}
