//! Initialize a new application database; refuses existing files. No demo Projects/accounts.
use arcadia_lib::db::Db;
use std::path::PathBuf;
fn main() {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    if args.len() != 1 {
        eprintln!("Usage: init_local_db <absolute path to new arcadia.db>");
        std::process::exit(2);
    }
    let path = PathBuf::from(&args[0]);
    if !path.is_absolute() || path.file_name().is_none_or(|n| n != "arcadia.db") || path.exists() {
        eprintln!("Expected an absolute path to a NEW arcadia.db; existing files are preserved.");
        std::process::exit(2);
    }
    let db = Db::open(&path).expect("Unable to initialize local SQL database");
    db.with_conn(|c|{
  assert_eq!(c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0))?,"ok");
  assert_eq!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?,0);
  c.execute_batch("PRAGMA wal_checkpoint(TRUNCATE)")?;
  println!("{}",serde_json::json!({"path":path,"schemaVersion":arcadia_lib::db::LATEST_VERSION,"integrity":"ok","projects":c.query_row("SELECT count(*) FROM projects",[],|r|r.get::<_,i64>(0))?}));Ok(())
 }).expect("Database validation failed");
}
