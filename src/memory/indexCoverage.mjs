const labels={NOT_INDEXED:'Ainda não indexado',QUEUED:'Na fila',INDEXING:'Indexando',UPDATED:'Atualizado',PARTIAL:'Cobertura parcial',PAUSED:'Pausado',INTERRUPTED:'Interrompido',UNAVAILABLE:'Indisponível'};
export function describeIndexCoverage(coverage){
 if(!coverage)return undefined;
 const sources=coverage.sourceCount||0,documents=coverage.indexedDocuments||0;
 const parts=[`${sources} ${sources===1?'fonte autorizada':'fontes autorizadas'}`,`${documents} ${documents===1?'documento indexado':'documentos indexados'}`];
 if(coverage.partialSources)parts.push(`${coverage.partialSources} ${coverage.partialSources===1?'fonte':'fontes'} com cobertura parcial`);
 if(coverage.unsupportedDocuments)parts.push(`${coverage.unsupportedDocuments} ${coverage.unsupportedDocuments===1?'formato sem interpretação':'formatos sem interpretação'}`);
 parts.push(coverage.monitoredSources?'Acompanhamento automático configurado':'Sem acompanhamento automático');
 return {label:labels[coverage.state]||'Estado indisponível',detail:parts.join(' · '),tone:coverage.state==='UPDATED'?'ready':['INDEXING','QUEUED'].includes(coverage.state)?'active':'attention'};
}

