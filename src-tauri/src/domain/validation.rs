use super::{AppError, AppResult};
pub fn id(value: &str) -> AppResult<()> {
    if value.len() != 36 || uuid::Uuid::parse_str(value).is_err() {
        return Err(AppError::InvalidInput);
    }
    Ok(())
}
pub fn optional_id(value: Option<&str>) -> AppResult<()> {
    if let Some(v) = value {
        id(v)?;
    }
    Ok(())
}
pub fn page(limit: i64, offset: i64) -> AppResult<()> {
    if !(1..=100).contains(&limit) || !(0..=1_000_000).contains(&offset) {
        return Err(AppError::InvalidInput);
    }
    Ok(())
}
pub fn revision(actual: &str, expected: &str) -> AppResult<()> {
    if chrono::DateTime::parse_from_rfc3339(expected).is_err() {
        return Err(AppError::InvalidInput);
    }
    if actual != expected {
        return Err(AppError::Conflict);
    }
    Ok(())
}
