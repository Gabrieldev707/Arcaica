//! Backend-only secret storage. No IPC readback is registered for this module.
//! References are handles, never values, and are scoped to one owner.

use uuid::Uuid;
use zeroize::Zeroizing;

#[derive(Clone, Debug, Eq, PartialEq, Hash)]
pub struct SecretRef(String);

impl SecretRef {
    pub fn connection_oauth(connection_id: Uuid) -> Self {
        Self(format!("arcadia/connection/{connection_id}/oauth"))
    }

    pub fn provider_api_key(provider_config_id: Uuid) -> Self {
        Self(format!("arcadia/provider/{provider_config_id}/api-key"))
    }

    pub fn parse(raw: &str) -> Result<Self, SecretStoreError> {
        let parts: Vec<_> = raw.split('/').collect();
        if parts.len() != 4 || parts[0] != "arcadia" {
            return Err(SecretStoreError::InvalidRef);
        }
        let valid_kind = matches!(
            (parts[1], parts[3]),
            ("connection", "oauth") | ("provider", "api-key")
        );
        let canonical_id = Uuid::parse_str(parts[2])
            .map(|id| id.to_string() == parts[2])
            .unwrap_or(false);
        if !valid_kind || !canonical_id {
            return Err(SecretStoreError::InvalidRef);
        }
        Ok(Self(raw.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum SecretStoreError {
    InvalidRef,
    InvalidSecret,
    Unavailable,
}

impl SecretStoreError {
    pub fn code(self) -> &'static str {
        match self {
            Self::InvalidRef | Self::InvalidSecret => "VALIDATION",
            Self::Unavailable => "SECRET_STORE_UNAVAILABLE",
        }
    }
}

impl std::fmt::Display for SecretStoreError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.code())
    }
}

impl std::error::Error for SecretStoreError {}

pub trait SecretStore: Send + Sync {
    fn put(&self, reference: &SecretRef, secret: &[u8]) -> Result<(), SecretStoreError>;
    fn get(&self, reference: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError>;
    fn delete(&self, reference: &SecretRef) -> Result<(), SecretStoreError>;

    fn exists(&self, reference: &SecretRef) -> Result<bool, SecretStoreError> {
        self.get(reference).map(|value| value.is_some())
    }
}

/// The Windows implementation uses the current user's Windows Credential Manager.
/// It has no plaintext file or SQLite fallback.
#[derive(Clone, Copy, Default)]
pub struct WindowsCredentialSecretStore;

impl WindowsCredentialSecretStore {
    pub fn new() -> Self {
        Self
    }
}

#[cfg(windows)]
impl WindowsCredentialSecretStore {
    fn entry(reference: &SecretRef) -> Result<keyring::Entry, SecretStoreError> {
        keyring::Entry::new("arcadia", reference.as_str())
            .map_err(|_| SecretStoreError::Unavailable)
    }
}

#[cfg(windows)]
impl SecretStore for WindowsCredentialSecretStore {
    fn put(&self, reference: &SecretRef, secret: &[u8]) -> Result<(), SecretStoreError> {
        if secret.is_empty() {
            return Err(SecretStoreError::InvalidSecret);
        }
        Self::entry(reference)?
            .set_secret(secret)
            .map_err(|_| SecretStoreError::Unavailable)
    }

    fn get(&self, reference: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError> {
        match Self::entry(reference)?.get_secret() {
            Ok(value) => Ok(Some(Zeroizing::new(value))),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(_) => Err(SecretStoreError::Unavailable),
        }
    }

    fn delete(&self, reference: &SecretRef) -> Result<(), SecretStoreError> {
        match Self::entry(reference)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(_) => Err(SecretStoreError::Unavailable),
        }
    }
}

#[cfg(not(windows))]
impl SecretStore for WindowsCredentialSecretStore {
    fn put(&self, _: &SecretRef, _: &[u8]) -> Result<(), SecretStoreError> {
        Err(SecretStoreError::Unavailable)
    }
    fn get(&self, _: &SecretRef) -> Result<Option<Zeroizing<Vec<u8>>>, SecretStoreError> {
        Err(SecretStoreError::Unavailable)
    }
    fn delete(&self, _: &SecretRef) -> Result<(), SecretStoreError> {
        Err(SecretStoreError::Unavailable)
    }
}
