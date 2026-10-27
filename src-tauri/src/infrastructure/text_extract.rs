use super::filesystem::{self, SafePath};
use crate::domain::{
    workspace::{WorkspaceSource, MAX_FILE_BYTES},
    AppResult,
};
use sha2::{Digest, Sha256};
pub struct Chunk {
    pub start: usize,
    pub end: usize,
    pub text: String,
}
pub struct Extracted {
    pub path: String,
    pub identity: String,
    pub size: u64,
    pub modified_at:String,
    pub hash: Option<String>,
    pub chunks: Vec<Chunk>,
    pub state: &'static str,
    pub _guard: SafePath,
}
pub fn chunks(text: &str) -> Vec<Chunk> {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut output = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let end = (i + 2048).min(chars.len());
        let start_byte = chars[i].0;
        let end_byte = chars.get(end).map_or(text.len(), |x| x.0);
        output.push(Chunk {
            start: start_byte,
            end: end_byte,
            text: text[start_byte..end_byte].into(),
        });
        if end == chars.len() {
            break;
        }
        i = end - 128;
    }
    output
}
pub fn read(source: &WorkspaceSource, path: &str) -> AppResult<Extracted> {
    let root = filesystem::open_source(source)?;
    let mut guard = root.child(path, false)?;
    let size = guard.size()?;
    let identity = guard.identity.clone();
    let ext = std::path::Path::new(path)
        .extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let supported = [
        "txt", "md", "mdx", "rs", "ts", "tsx", "js", "jsx", "mjs", "cjs", "json", "toml", "yaml",
        "yml", "py", "go", "java", "c", "cpp", "h", "css", "html", "sql", "xml", "csv", "log",
    ]
    .contains(&ext.as_str());
    let mut value = Extracted {
        path: path.into(),
        identity,
        size,
        modified_at:guard.modified()?,
        hash: None,
        chunks: vec![],
        state: "UNSUPPORTED",
        _guard: root,
    };
    if supported && size <= MAX_FILE_BYTES as u64 && !super::file_inventory::excluded(path) {
        let bytes = guard.read(MAX_FILE_BYTES)?;
        if !bytes.contains(&0) {
            if let Ok(text) = std::str::from_utf8(&bytes) {
                value.hash = Some(format!("{:x}", Sha256::digest(&bytes)));
                value.chunks = chunks(text);
                value.state = "CURRENT";
            }
        }
    }
    // Keep both root ancestry and file handles alive through publication.
    value._guard = guard;
    Ok(value)
}
