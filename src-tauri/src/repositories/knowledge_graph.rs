use crate::domain::{knowledge_graph::{GraphNode,GraphKind,GraphEdge,GraphRelation},workspace::SourceRef};
use rusqlite::{params,Connection};

pub fn projects(c:&Connection,only:Option<&str>,after:&str,limit:usize)->rusqlite::Result<Vec<GraphNode>> {
    let mut stmt=c.prepare("SELECT id,name,status FROM projects WHERE status!='ARCHIVED' AND (?1 IS NULL OR id=?1) AND ('project:'||id)>?2 ORDER BY id LIMIT ?3")?;
    let rows=stmt.query_map(params![only,after,limit as i64],|r|{let id:String=r.get(0)?;Ok(GraphNode{id:format!("project:{id}"),kind:GraphKind::Project,title:r.get(1)?,project_ids:vec![id],state:r.get(2)?,source_ref:None,index_coverage:None})})?.collect();rows
}

pub fn leaves(c:&Connection,project:Option<&str>,personal:bool,source:Option<&str>,allowed:&[(String,Option<String>)],documents:bool,after:&str,limit:usize)->rusqlite::Result<Vec<GraphNode>> {
    // Allowed source/project pairs are resolved BEFORE this query. No chunk text is read.
    let allowed=serde_json::to_string(allowed).map_err(|_|rusqlite::Error::InvalidQuery)?;
    let mut stmt=c.prepare(r#"
WITH allowed AS (SELECT json_extract(value,'$[0]') source_id,json_extract(value,'$[1]') project_id FROM json_each(?1)),
items AS (
 SELECT 'agent:'||a.id id,'AGENT' kind,a.name title,a.status state,CASE WHEN a.project_id IS NULL THEN '[]' ELSE json_array(a.project_id) END projects,NULL source_id,NULL revision_id,NULL hash,NULL start_at,NULL end_at
 FROM agents a LEFT JOIN projects p ON p.id=a.project_id
 WHERE ?4 IS NULL AND a.status!='ARCHIVED' AND ((?2 IS NOT NULL AND a.project_id=?2) OR (?3=1 AND a.project_id IS NULL)) AND (p.id IS NULL OR p.status!='ARCHIVED')
 UNION ALL
 SELECT 'memory:'||m.id,'MEMORY',substr(m.content,1,120),m.kind,CASE WHEN coalesce(m.project_id,a.project_id) IS NULL THEN '[]' ELSE json_array(coalesce(m.project_id,a.project_id)) END,NULL,NULL,NULL,NULL,NULL
 FROM memory_entries m LEFT JOIN agents a ON a.id=m.agent_id LEFT JOIN projects p ON p.id=coalesce(m.project_id,a.project_id)
 WHERE ?4 IS NULL AND m.archived_at IS NULL AND (a.id IS NULL OR a.status!='ARCHIVED') AND (p.id IS NULL OR p.status!='ARCHIVED') AND ((?2 IS NOT NULL AND coalesce(m.project_id,a.project_id)=?2) OR (?3=1 AND coalesce(m.project_id,a.project_id) IS NULL))
 UNION ALL
 SELECT 'note:'||n.id,'NOTE',n.title,'ACTIVE',CASE WHEN coalesce(n.project_id,a.project_id) IS NULL THEN '[]' ELSE json_array(coalesce(n.project_id,a.project_id)) END,NULL,NULL,NULL,NULL,NULL
 FROM personal_notes n LEFT JOIN agents a ON a.id=n.agent_id LEFT JOIN projects p ON p.id=coalesce(n.project_id,a.project_id)
 WHERE ?4 IS NULL AND n.archived_at IS NULL AND (a.id IS NULL OR a.status!='ARCHIVED') AND (p.id IS NULL OR p.status!='ARCHIVED') AND ((?2 IS NOT NULL AND coalesce(n.project_id,a.project_id)=?2) OR (?3=1 AND coalesce(n.project_id,a.project_id) IS NULL))
 UNION ALL
 SELECT 'personal-memory:'||m.id,'PERSONAL_MEMORY',substr(m.content,1,120),m.status,CASE WHEN ?2 IS NULL THEN '[]' ELSE json_array(?2) END,NULL,NULL,NULL,NULL,NULL
 FROM personal_memories m WHERE ?4 IS NULL AND m.status IN ('PROPOSED','CONFIRMED') AND (?3=1 OR EXISTS(SELECT 1 FROM memory_evidence e WHERE e.personal_memory_id=m.id AND e.origin='WORKSPACE_PROJECT:'||?2))
 UNION ALL
 SELECT 'document:'||d.id,'DOCUMENT',d.relative_path,'INDEXED',json_group_array(DISTINCT a.project_id),d.source_id,r.id,r.hash,k.start_offset,k.end_offset
 FROM allowed a JOIN indexed_documents d ON d.source_id=a.source_id AND d.state='CURRENT'
 JOIN document_revisions r ON r.document_id=d.id AND r.state='CURRENT'
 LEFT JOIN document_chunks k ON k.revision_id=r.id AND k.ordinal=0
 WHERE ?5=1 AND (?4 IS NULL OR d.source_id=?4) AND (?2 IS NOT NULL OR ?4 IS NOT NULL OR a.project_id IS NULL OR EXISTS(SELECT 1 FROM memory_evidence e JOIN personal_memories m ON m.id=e.personal_memory_id WHERE e.document_id=d.id AND m.status IN ('PROPOSED','CONFIRMED')))
 GROUP BY d.id
)
SELECT * FROM items WHERE id>?6 ORDER BY id LIMIT ?7
"#)?;
    let rows=stmt.query_map(params![allowed,project,personal,source,documents,after,limit as i64],|r|{
        let kind:String=r.get(1)?;
        let kind=match kind.as_str(){"AGENT"=>GraphKind::Agent,"MEMORY"=>GraphKind::Memory,"NOTE"=>GraphKind::Note,"PERSONAL_MEMORY"=>GraphKind::PersonalMemory,_=>GraphKind::Document};
        let project_json:String=r.get(4)?;
        let project_ids:Vec<String>=serde_json::from_str::<Vec<Option<String>>>(&project_json).map_err(|_|rusqlite::Error::InvalidQuery)?.into_iter().flatten().collect();
        let source:Option<String>=r.get(5)?;let start:Option<i64>=r.get(8)?;let end:Option<i64>=r.get(9)?;
        let id:String=r.get(0)?;
        let source_ref=if let (Some(source_id),Some(start),Some(end))=(source,start,end){Some(SourceRef{source_id,document_id:id.trim_start_matches("document:").into(),revision_id:r.get(6)?,hash:r.get(7)?,start:start as usize,end:end as usize,project_id:project_ids.first().cloned(),freshness:"STALE".into()})}else{None};
        Ok(GraphNode{id,kind,title:r.get(2)?,project_ids,state:r.get(3)?,source_ref,index_coverage:None})
    })?.collect();rows
}

pub fn evidence(c:&Connection,ids:&[String])->rusqlite::Result<Vec<GraphEdge>> {
    let ids=serde_json::to_string(ids).map_err(|_|rusqlite::Error::InvalidQuery)?;
    let mut stmt=c.prepare("WITH selected AS (SELECT value id FROM json_each(?1)) SELECT e.id,coalesce('personal-memory:'||e.personal_memory_id,'memory:'||e.memory_entry_id),'document:'||e.document_id,CASE WHEN r.state='CURRENT' THEN 'RECORDED' ELSE 'HISTORICAL' END FROM memory_evidence e JOIN document_revisions r ON r.id=e.revision_id WHERE coalesce('personal-memory:'||e.personal_memory_id,'memory:'||e.memory_entry_id) IN (SELECT id FROM selected) AND ('document:'||e.document_id) IN (SELECT id FROM selected) AND r.state!='PURGED' ORDER BY e.id LIMIT 1001")?;
    let rows=stmt.query_map([ids],|r|{let id:String=r.get(0)?;Ok(GraphEdge{id:format!("evidence:{id}"),from:r.get(1)?,to:r.get(2)?,relation:GraphRelation::EvidencedBy,origin_id:id,state:r.get(3)?})})?.collect();rows
}
#[derive(serde::Serialize)]
pub struct GraphSourceCandidate { pub id:String, pub display_name:String, pub project_ids:Vec<String> }
/// Metadata-only candidate selection. AccessService still authorizes every returned scope.
pub fn source_candidates(c:&Connection,project:Option<&str>,source:Option<&str>)->rusqlite::Result<Vec<GraphSourceCandidate>>{
 let mut statement=c.prepare(r#"SELECT s.id,s.display_name,
 coalesce((SELECT json_group_array(project_id) FROM (SELECT project_id FROM project_sources WHERE source_id=s.id ORDER BY project_id)),'[]')
 FROM workspace_sources s WHERE s.status='ENABLED' AND (?1 IS NULL OR EXISTS(SELECT 1 FROM project_sources p WHERE p.source_id=s.id AND p.project_id=?1)) AND (?2 IS NULL OR s.id=?2) ORDER BY s.id LIMIT 200"#)?;
 let result=statement.query_map(params![project,source],|r|{let projects:String=r.get(2)?;Ok(GraphSourceCandidate{id:r.get(0)?,display_name:r.get(1)?,project_ids:serde_json::from_str(&projects).map_err(|_|rusqlite::Error::InvalidQuery)?})})?.collect();result
}

