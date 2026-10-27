use crate::db::DbError;
use crate::domain::AppError;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppErrorDto {
    pub code: &'static str,
    pub message: &'static str,
    pub request_id: String,
}

impl AppErrorDto {
    pub fn new(code: &'static str, message: &'static str) -> Self {
        Self {
            code,
            message,
            request_id: uuid::Uuid::new_v4().to_string(),
        }
    }
}

impl From<AppError> for AppErrorDto {
    fn from(e: AppError) -> Self {
        match e {
            AppError::InvalidInput => Self::new("VALIDATION", "Dados inválidos."),
            AppError::SourceChanged => Self::new("SOURCE_CHANGED", "A fonte mudou; atualize o índice para conferir a versão atual."),
            AppError::NotFound => Self::new("NOT_FOUND", "Registro não encontrado."),
            AppError::Conflict => {
                Self::new("CONFLICT", "Operação incompatível com o estado atual.")
            }
            AppError::PermissionDenied => {
                Self::new("PERMISSION_DENIED", "Operação não autorizada.")
            }
            AppError::InvalidState => {
                Self::new("INVALID_STATE", "Estado incompatível com a operação.")
            }
            AppError::Runtime => Self::new("RUNTIME", "Runtime local indisponível."),
            AppError::Unavailable => Self::new(
                "UNAVAILABLE",
                "Operação local temporariamente indisponível.",
            ),
            AppError::SecretStoreUnavailable => Self::new(
                "SECRET_STORE_UNAVAILABLE",
                "Armazenamento seguro indisponível.",
            ),
            AppError::AuthRequired => Self::new("AUTH_REQUIRED", "Autenticação necessária."),
            AppError::Internal => {
                Self::new("INTERNAL", "Não foi possível concluir a operação local.")
            }
            AppError::Storage(rusqlite::Error::QueryReturnedNoRows) => {
                Self::new("NOT_FOUND", "Registro não encontrado.")
            }
            AppError::Storage(rusqlite::Error::SqliteFailure(e, _))
                if e.code == rusqlite::ErrorCode::ConstraintViolation =>
            {
                Self::new("CONFLICT", "Registro em conflito com dados existentes.")
            }
            AppError::Storage(rusqlite::Error::SqliteFailure(e, _))
                if matches!(
                    e.code,
                    rusqlite::ErrorCode::DatabaseBusy | rusqlite::ErrorCode::DatabaseLocked
                ) =>
            {
                Self::new("UNAVAILABLE", "Banco local ocupado; tente novamente.")
            }
            AppError::Storage(_) => {
                Self::new("DATABASE", "Não foi possível concluir a operação local.")
            }
        }
    }
}

impl From<DbError> for AppErrorDto {
    fn from(e: DbError) -> Self {
        match e {
            DbError::Sql(sql) => AppError::Storage(sql).into(),
            _ => Self::new("DATABASE", "Não foi possível acessar o banco local."),
        }
    }
}
