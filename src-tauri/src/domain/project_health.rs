pub struct Observation {
    pub project_id: String,
    pub hash: String,
    pub dir_path: String,
    pub manifest_key: String,
    pub previous: Option<String>,
    pub status: &'static str,
    pub detail: String,
}
