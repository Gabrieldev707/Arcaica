use super::error::AppErrorDto;
use serde::de::DeserializeOwned;
pub fn validate_args(args: &serde_json::Value, allowed: &[&str]) -> Result<(), AppErrorDto> {
    let obj = args
        .as_object()
        .ok_or_else(|| AppErrorDto::new("VALIDATION", "Dados inválidos."))?;
    if serde_json::to_vec(args).map_or(true, |v| v.len() > 65536)
        || obj.keys().any(|key| !allowed.contains(&key.as_str()))
    {
        return Err(AppErrorDto::new("VALIDATION", "Dados inválidos."));
    }
    Ok(())
}
pub fn field<T: DeserializeOwned>(args: &serde_json::Value, key: &str) -> Result<T, AppErrorDto> {
    serde_json::from_value(args.get(key).cloned().unwrap_or(serde_json::Value::Null))
        .map_err(|_| AppErrorDto::new("VALIDATION", "Dados inválidos."))
}
