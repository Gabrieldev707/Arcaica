//! Best-effort delivery after a service has committed. Durable state is queried
//! from SQLite; a failed UI notification cannot turn a commit into an error.
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EventNotice {
    pub event_id: String,
    pub entity_id: String,
    pub occurred_at: String,
}

pub fn emit<E>(
    event: Option<(String, String)>,
    entity_id: &str,
    channels: &[&str],
    mut transport: impl FnMut(&str, &EventNotice) -> Result<(), E>,
) {
    if let Some((event_id, occurred_at)) = event {
        let notice = EventNotice { event_id, entity_id: entity_id.to_owned(), occurred_at };
        for channel in channels {
            let _ = transport(channel, &notice);
        }
        let _ = transport("arcadia://activity-created", &notice);
    }
}
