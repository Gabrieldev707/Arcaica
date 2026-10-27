use super::filesystem;
use crate::domain::{
    workspace::{WorkspaceSource, MAX_DOCUMENTS},
    AppError, AppResult,
};
use std::path::Path;
pub struct Inventory {
    pub paths: Vec<String>,
    pub skipped: i64,
    pub partial: bool,
}
pub fn excluded(path: &str) -> bool {
    path.split('/').any(|part| {
        let p = part.to_ascii_lowercase();
        crate::domain::workspace::EXCLUSIONS
            .iter()
            .filter(|v| !v.contains('*'))
            .any(|v| *v == p)
            || p.starts_with(".env.")
            || p.contains("credentials")
            || p.contains("secret")
            || [".pem", ".key", ".p12", ".pfx", ".sqlite", ".sqlite3", ".db"]
                .iter()
                .any(|ext| p.ends_with(ext))
    })
}
pub fn scan(source: &WorkspaceSource) -> AppResult<Inventory> {
    scan_until(source, || false)
}
/// Bounded metadata reconciliation; no file content is loaded to decide whether
/// an automatic index pass is needed. Current reads still revalidate hashes.
pub fn fingerprint(source:&WorkspaceSource)->AppResult<(String,bool)>{
 use sha2::{Digest,Sha256};let inventory=scan(source)?;let root=filesystem::open_source(source)?;let mut hash=Sha256::new();let mut partial=inventory.partial;
 for path in inventory.paths{match root.child(&path,false){Ok(file)=>{hash.update(path.as_bytes());hash.update([0]);hash.update(file.identity.as_bytes());hash.update(file.size()?.to_le_bytes());hash.update(file.modified()?.as_bytes());hash.update([0]);},Err(_)=>partial=true}}
 Ok((format!("{:x}",hash.finalize()),partial))
}
pub fn scan_until(source: &WorkspaceSource, stopped: impl Fn() -> bool) -> AppResult<Inventory> {
    let root = filesystem::open_source(source)?;
    let mut queue = vec![String::new()];
    let mut out = Inventory {
        paths: vec![],
        skipped: 0,
        partial: false,
    };
    let mut visited = 0usize;
    while let Some(relative) = queue.pop() {
        if stopped() {
            out.partial = true;
            break;
        }
        let guard = if relative.is_empty() {
            None
        } else {
            Some(root.child(&relative, true)?)
        };
        let path = guard
            .as_ref()
            .map_or(root.path.as_path(), |v| v.path.as_path());
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(path).map_err(|_| AppError::Unavailable)? {
            if stopped() {
                out.partial = true;
                break;
            }
            visited += 1;
            if visited > MAX_DOCUMENTS {
                out.partial = true;
                break;
            }
            match entry {
                Ok(e) => entries.push(e),
                Err(_) => out.partial = true,
            }
        }
        entries.sort_by_key(|e| e.file_name());
        for entry in entries {
            let Some(name) = entry.file_name().to_str().map(str::to_string) else {
                out.skipped += 1;
                continue;
            };
            let rel = if relative.is_empty() {
                name
            } else {
                format!("{relative}/{name}")
            };
            if filesystem::relative(&rel).is_err() || excluded(&rel) {
                out.skipped += 1;
                continue;
            }
            let metadata = match std::fs::symlink_metadata(entry.path()) {
                Ok(v) => v,
                Err(_) => {
                    out.partial = true;
                    continue;
                }
            };
            #[cfg(windows)]
            {
                use std::os::windows::fs::MetadataExt;
                if metadata.file_attributes() & 0x400 != 0 {
                    out.skipped += 1;
                    continue;
                }
            }
            if metadata.is_dir() {
                if Path::new(&rel).components().count() < 64 {
                    queue.push(rel)
                } else {
                    out.partial = true
                }
            } else if metadata.is_file() {
                out.paths.push(rel)
            } else {
                out.skipped += 1
            }
        }
        if out.partial && visited > MAX_DOCUMENTS {
            break;
        }
    }
    out.paths.sort();
    Ok(out)
}
