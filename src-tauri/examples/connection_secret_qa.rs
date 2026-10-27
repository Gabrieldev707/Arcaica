use arcadia_lib::{
    db,
    secrets::{SecretRef, SecretStore, WindowsCredentialSecretStore},
    services::connections::ConnectionRuntime,
};
use std::path::Path;
use uuid::Uuid;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    if args.len() < 3 {
        return Err("usage: connection_secret_qa stage|cleanup QA_DB_PATH [ID]".into());
    }
    let path = Path::new(&args[2]);
    if !path.to_string_lossy().contains("local.arcadia.connectionsqa") {
        return Err("QA database path required".into());
    }
    std::fs::create_dir_all(path.parent().ok_or("invalid QA path")?)?;
    let mut conn = db::open_connection(path)?;
    db::migrate_to(&mut conn, db::LATEST_VERSION)?;
    let store = WindowsCredentialSecretStore::new();
    let runtime = ConnectionRuntime::new(store);
    match args[1].as_str() {
        "stage" => {
            let id = Uuid::new_v4();
            let marker = format!("qa-{}", Uuid::new_v4());
            runtime.stage_oauth(&mut conn, id, "google-calendar", marker.as_bytes())
                .map_err(|_| "stage failed")?;
            let reference = SecretRef::connection_oauth(id);
            if !store.exists(&reference)? { return Err("credential missing".into()); }
            let bytes = std::fs::read(path)?;
            if bytes.windows(marker.len()).any(|slice| slice == marker.as_bytes()) {
                return Err("database leak".into());
            }
            println!("{id}");
        }
        "cleanup" => {
            let id = Uuid::parse_str(args.get(3).ok_or("missing id")?)?;
            runtime.disconnect(&mut conn, id).map_err(|_| "cleanup failed")?;
            println!("cleaned");
        }
        "verify-absent" => {
            let id = Uuid::parse_str(args.get(3).ok_or("missing id")?)?;
            let reference = SecretRef::connection_oauth(id);
            if store.exists(&reference)? { return Err("credential still present".into()); }
            println!("absent");
        }
        _ => return Err("unknown command".into()),
    }
    Ok(())
}
