use super::{error::AppErrorDto, BackendState};
use crate::{
    domain::{access::LOCAL_USER, workspace::SourceRef},
    repositories::history,
    services::knowledge::KnowledgeService,
};
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::State;
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
enum Input {
    ActivityCursor,
    Activity {query:crate::domain::knowledge_activity::ActivityQuery},
    Graph { query: crate::domain::knowledge_graph::GraphRequest },
    List {
        query: String,
        limit: i64,
    },
    Get {
        id: String,
    },
    Evidence {
        id: String,
    },
    SessionEvents,
    Propose {
        kind: String,
        content: String,
        evidence: Vec<SourceRef>,
        #[serde(rename = "sessionEvent")]
        session_event: Option<String>,
    },
    Confirm {
        id: String,
        #[serde(rename = "expectedUpdatedAt")]
        expected_updated_at: String,
    },
    Correct {
        id: String,
        #[serde(rename = "expectedUpdatedAt")]
        expected_updated_at: String,
        content: String,
    },
    Archive {
        id: String,
        #[serde(rename = "expectedUpdatedAt")]
        expected_updated_at: String,
    },
}
#[tauri::command]
pub async fn knowledge_request(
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
    if matches!(&input,Input::ActivityCursor|Input::Activity{..}){
        return state.db()?.run_service(move|c|match input{
            Input::ActivityCursor=>Ok(json!({"cursor":crate::services::knowledge_activity::KnowledgeActivityService::cursor(c,LOCAL_USER)?})),
            Input::Activity{query}=>Ok(json!(crate::services::knowledge_activity::KnowledgeActivityService::activity(c,LOCAL_USER,&query)?)),
            _=>Err(crate::domain::AppError::InvalidInput),
        }).await.map_err(Into::into);
    }
    // A graph is a read projection; it must not emit a knowledge mutation event.
    if let Input::Graph { query } = &input {
        let query = query.clone();
        return state.db()?.run_service(move |c| {
            Ok(json!(crate::services::knowledge_graph::KnowledgeGraphService::snapshot(c, LOCAL_USER, &query)?))
        }).await.map_err(Into::into);
    }
    let (result, event) = state
        .db()?
        .run_service(move |c| {
            let cursor = history::event_cursor(c)?;
            let result = match input {
                Input::Graph { .. } | Input::ActivityCursor | Input::Activity { .. } => return Err(crate::domain::AppError::InvalidInput),
                Input::List { query, limit } => {
                    json!(KnowledgeService::list(c, LOCAL_USER, &query, limit)?)
                }
                Input::Get { id } => json!(KnowledgeService::get(c, LOCAL_USER, &id)?),
                Input::Evidence { id } => json!(KnowledgeService::evidence(c, LOCAL_USER, &id)?),
                Input::SessionEvents => json!(crate::repositories::knowledge::session_events(c)?),
                Input::Propose {
                    kind,
                    content,
                    evidence,
                    session_event,
                } => json!(KnowledgeService::propose_with_event(
                    c,
                    LOCAL_USER,
                    &kind,
                    &content,
                    "USER",
                    &evidence,
                    session_event.as_deref()
                )?),
                Input::Confirm {
                    id,
                    expected_updated_at,
                } => json!(KnowledgeService::confirm(
                    c,
                    LOCAL_USER,
                    &id,
                    &expected_updated_at
                )?),
                Input::Correct {
                    id,
                    expected_updated_at,
                    content,
                } => json!(KnowledgeService::correct(
                    c,
                    LOCAL_USER,
                    &id,
                    &expected_updated_at,
                    &content
                )?),
                Input::Archive {
                    id,
                    expected_updated_at,
                } => {
                    KnowledgeService::archive(c, LOCAL_USER, &id, &expected_updated_at)?;
                    Value::Null
                }
            };
            Ok((result, history::latest_event_after(c, cursor, None, None)?))
        })
        .await?;
    super::commands::emit_change(&app, event, "knowledge", &["arcadia://knowledge-changed"]);
    Ok(result)
}
