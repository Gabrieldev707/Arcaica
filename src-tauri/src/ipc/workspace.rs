use super::{error::AppErrorDto, BackendState};
use crate::{
    domain::{
        access::LOCAL_USER,
        workspace::{KnowledgeQuery, SourceInput, SourceRef},
    },
    repositories::{access, history, workspace_index},
    services::{
        access::AccessService, indexer::Indexer, knowledge_search::KnowledgeSearch,
        workspace::WorkspaceService,
    },
};
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{Emitter, State};
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
enum Input {
    List,
    Register {
        input: SourceInput,
    },
    Disable {
        id: String,
        revision: i64,
    },
    Subjects,
    AgentSubject {
        #[serde(rename = "agentId")]
        agent_id: String,
    },
    Grants {
        #[serde(rename = "subjectId")]
        subject_id: String,
        #[serde(rename = "sourceId")]
        source_id: String,
        #[serde(rename = "projectId")]
        project_id: Option<String>,
    },
    Grant {
        #[serde(rename = "subjectId")]
        subject_id: String,
        #[serde(rename = "sourceId")]
        source_id: String,
        #[serde(rename = "projectId")]
        project_id: Option<String>,
        capability: String,
        decision: String,
    },
    Start {
        #[serde(rename = "sourceId")]
        source_id: String,
    },
    Control {
        id: String,
        state: String,
    },
    Jobs,
    Search {
        query: KnowledgeQuery,
    },
    Read {
        reference: SourceRef,
    },
    RequestRead {
        reference: SourceRef,
    },
    Resolve {
        id: String,
        token: String,
        allow: bool,
    },
    ApprovedRead {
        reference: SourceRef,
        id: String,
        token: String,
    },
    History {
        reference: SourceRef,
    },
}
#[tauri::command]
pub async fn workspace_request(
    app: tauri::AppHandle,
    request: tauri::ipc::Request<'_>,
    state: State<'_, BackendState>,
) -> Result<Value, AppErrorDto> {
    let value = match request.body() {
        tauri::ipc::InvokeBody::Json(v) => v,
        _ => return Err(AppErrorDto::new("VALIDATION", "Dados inválidos.")),
    };
    super::input::validate_args(value, &["input"])?;
    let input: Input = super::input::field(value, "input")?;
    let notice_entity = if matches!(&input, Input::RequestRead { .. } | Input::Resolve { .. }) {
        "source-approval"
    } else if matches!(&input, Input::Start { .. } | Input::Control { .. }) {
        "workspace-monitor"
    } else {
        "workspace"
    };
    let db = state.db()?;
    if matches!(&input, Input::Read { .. } | Input::ApprovedRead { .. }) {
        let result = match input {
            Input::Read { reference } => {
                KnowledgeSearch::read(db.clone(), LOCAL_USER.into(), reference).await?
            }
            Input::ApprovedRead {
                reference,
                id,
                token,
            } => {
                KnowledgeSearch::read_authorized(
                    db.clone(),
                    LOCAL_USER.into(),
                    reference,
                    Some((id, token)),
                )
                .await?
            }
            _ => unreachable!(),
        };
        let event = result.receipt.as_ref().map(|r|(r.event_id.clone(),r.occurred_at.clone()));
        super::commands::emit_change(&app, event, "source-read", &[]);
        return Ok(json!(result));
    }
    let (result, event, job) = db
        .run_service(move |c| {
            AccessService::user(c, LOCAL_USER)?;
            let before = history::event_cursor(c)?;
            let mut job = None;
            let result = match input {
                Input::List => json!(WorkspaceService::list(c)?),
                Input::Register { input } => json!(WorkspaceService::register(c, &input)?),
                Input::Disable { id, revision } => {
                    WorkspaceService::disable(c, &id, revision)?;
                    Value::Null
                }
                Input::Subjects => json!(access::subjects(c)?),
                Input::AgentSubject { agent_id } => {
                    json!(AccessService::agent_subject(c, &agent_id)?)
                }
                Input::Grants {
                    subject_id,
                    source_id,
                    project_id,
                } => {
                    crate::domain::validation::id(&subject_id)?;
                    crate::domain::validation::id(&source_id)?;
                    json!(access::grants(
                        c,
                        &subject_id,
                        &source_id,
                        project_id.as_deref()
                    )?)
                }
                Input::Grant {
                    subject_id,
                    source_id,
                    project_id,
                    capability,
                    decision,
                } => {
                    AccessService::set_grant(
                        c,
                        LOCAL_USER,
                        &subject_id,
                        &source_id,
                        project_id.as_deref(),
                        &capability,
                        &decision,
                    )?;
                    Value::Null
                }
                Input::Start { source_id } => {
                    let j = Indexer::start(c, LOCAL_USER, &source_id)?;
                    job = Some(j.job_id.clone());
                    json!(j)
                }
                Input::Control { id, state } => {
                    let j = Indexer::control(c, &id, &state)?;
                    if state == "QUEUED" {
                        job = Some(j.job_id.clone())
                    }
                    json!(j)
                }
                Input::Jobs => json!(workspace_index::list(c)?),
                Input::Search { query } => json!(KnowledgeSearch::search(c, LOCAL_USER, &query)?),
                Input::History { reference } => {
                    json!(KnowledgeSearch::history(c, LOCAL_USER, &reference)?)
                }
                Input::RequestRead { reference } => {
                    json!(KnowledgeSearch::request_read(c, LOCAL_USER, &reference)?)
                }
                Input::Resolve { id, token, allow } => {
                    AccessService::resolve(c, LOCAL_USER, &id, &token, allow)?;
                    Value::Null
                }
                Input::Read { .. } | Input::ApprovedRead { .. } => {
                    return Err(crate::domain::AppError::InvalidInput)
                }
            };
            Ok((
                result,
                history::latest_event_after(c, before, None, None)?,
                job,
            ))
        })
        .await?;
    super::commands::emit_change(&app, event, notice_entity, &["arcadia://workspace-changed"]);
    if let Some(id) = job {
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            let _ = Indexer::run(db.clone(), id.clone()).await;
            // Notification is only a hint; persisted job query is authoritative.
            let _ = app.emit("arcadia://workspace-changed", json!({"entityId":"workspace-monitor"}));
        });
    }
    Ok(result)
}
