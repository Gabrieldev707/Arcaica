use serde::Deserialize;
#[derive(Debug,Deserialize)]
#[serde(tag="action",rename_all="camelCase",deny_unknown_fields)]
pub enum MonitoringInput{
 List{},
 ConnectProject{input:crate::domain::project_memory::ConnectProjectInput},
 DetachProjectSource{#[serde(rename="projectId")]project_id:String,#[serde(rename="sourceId")]source_id:String,#[serde(rename="expectedUpdatedAt")]expected_updated_at:String,#[serde(rename="expectedPolicyRevision")]expected_policy_revision:i64},
 ProjectMemory{#[serde(rename="projectId")]project_id:String},
 Check{#[serde(rename="sourceId")]source_id:String},
 Retry{#[serde(rename="sourceId")]source_id:String,#[serde(rename="expectedRevision")]expected_revision:i64},
 RegisterRoot{#[serde(rename="displayName")]display_name:String,#[serde(rename="selectedPath")]selected_path:String},
 Candidates{#[serde(rename="sourceId")]source_id:String},
 Scan{#[serde(rename="sourceId")]source_id:String},
 SetEnabled{#[serde(rename="sourceId")]source_id:String,enabled:bool},
 Associate{#[serde(rename="candidateId")]candidate_id:String,#[serde(rename="projectId")]project_id:Option<String>,name:String,#[serde(rename="expectedUpdatedAt")]expected_updated_at:String},
 Ignore{#[serde(rename="candidateId")]candidate_id:String},
}
#[cfg(test)]mod tests{
 use super::MonitoringInput;
 #[test]fn list_rejects_extra_fields(){assert!(serde_json::from_value::<MonitoringInput>(serde_json::json!({"action":"list","extra":true})).is_err());}
 #[test]fn malformed_and_unknown_inputs_are_rejected(){for v in [serde_json::json!({"action":"setEnabled","sourceId":"x","enabled":"yes"}),serde_json::json!({"action":"unknown"}),serde_json::json!({"action":"scan","sourceId":"x","extra":true})]{assert!(serde_json::from_value::<MonitoringInput>(v).is_err())}assert!(serde_json::from_value::<MonitoringInput>(serde_json::json!({"action":"list"})).is_ok());}
}
