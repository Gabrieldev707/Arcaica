//! Windows local paths only. Hold every ancestor and the opened object until IO completes.
//! No reparse traversal, alternate streams, devices, network paths or hard-linked content.
use crate::domain::{AppError, AppResult};
use std::{
    fs::File,
    io::Read,
    path::{Component, Path, PathBuf},
};
pub struct SafePath {
    pub path: PathBuf,
    pub identity: String,
    pub volume: String,
    files: Vec<File>,
}
fn unavailable(_: std::io::Error) -> AppError {
    AppError::Unavailable
}
pub fn relative(value: &str) -> AppResult<()> {
    if value.is_empty()
        || value.len() > 1024
        || value.contains(['\\', ':', '\0'])
        || value.starts_with('/')
        || value.split('/').any(|v| {
            v.is_empty()
                || v == "."
                || v == ".."
                || v.ends_with(['.', ' '])
                || v.chars().any(char::is_control)
        })
    {
        return Err(AppError::InvalidInput);
    }
    for v in value.split('/') {
        let base = v.split('.').next().unwrap_or("").to_ascii_uppercase();
        if ["CON", "PRN", "AUX", "NUL", "CLOCK$"].contains(&base.as_str())
            || (base.len() == 4
                && (base.starts_with("COM") || base.starts_with("LPT"))
                && base.as_bytes()[3].is_ascii_digit())
        {
            return Err(AppError::InvalidInput);
        }
    }
    Ok(())
}
#[cfg(windows)]
mod native {
    use super::*;
    use std::ffi::{c_void, OsString};
    use std::os::windows::{
        ffi::OsStringExt,
        fs::{MetadataExt, OpenOptionsExt},
        io::AsRawHandle,
    };
    #[repr(C)]
    #[derive(Default)]
    struct Info {
        attributes: u32,
        creation: [u32; 2],
        access: [u32; 2],
        write: [u32; 2],
        volume: u32,
        size_high: u32,
        size_low: u32,
        links: u32,
        index_high: u32,
        index_low: u32,
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFinalPathNameByHandleW(
            handle: *mut c_void,
            path: *mut u16,
            size: u32,
            flags: u32,
        ) -> u32;
        fn GetFileInformationByHandle(handle: *mut c_void, info: *mut Info) -> i32;
    }
    pub fn open(path: &Path, dir: bool) -> AppResult<(File, PathBuf, String, String)> {
        let f = std::fs::OpenOptions::new()
            .read(true)
            .access_mode(if dir { 0 } else { 0x80000000 })
            .share_mode(1)
            .custom_flags(0x02000000 | 0x00200000)
            .open(path)
            .map_err(unavailable)?;
        let m = f.metadata().map_err(unavailable)?;
        if m.file_attributes() & 0x400 != 0 || m.is_dir() != dir {
            return Err(AppError::PermissionDenied);
        }
        let mut info = Info::default();
        // SAFETY: valid owned handle and initialized ABI-compatible output, no retained pointers.
        if unsafe { GetFileInformationByHandle(f.as_raw_handle(), &mut info) } == 0 {
            return Err(AppError::Unavailable);
        }
        if !dir && info.links != 1 {
            return Err(AppError::PermissionDenied);
        }
        let mut buffer = vec![0u16; 32768];
        let n = unsafe {
            GetFinalPathNameByHandleW(
                f.as_raw_handle(),
                buffer.as_mut_ptr(),
                buffer.len() as u32,
                0,
            )
        };
        if n == 0 || n as usize >= buffer.len() {
            return Err(AppError::Unavailable);
        }
        let raw = OsString::from_wide(&buffer[..n as usize])
            .to_string_lossy()
            .to_string();
        let normal = raw
            .strip_prefix("\\\\?\\")
            .ok_or(AppError::PermissionDenied)?;
        if normal.starts_with("UNC\\") {
            return Err(AppError::PermissionDenied);
        }
        Ok((
            f,
            PathBuf::from(normal),
            format!(
                "{:08x}:{:08x}{:08x}",
                info.volume, info.index_high, info.index_low
            ),
            format!("{:08x}", info.volume),
        ))
    }
}
pub fn open_checked(path: &Path, dir: bool) -> AppResult<SafePath> {
    #[cfg(not(windows))]
    {
        let _ = (path, dir);
        Err(AppError::Unavailable)
    }
    #[cfg(windows)]
    {
        let raw = path.to_str().ok_or(AppError::InvalidInput)?;
        if raw.len() > 1024
            || !path.is_absolute()
            || raw.starts_with("\\\\")
            || raw.chars().any(char::is_control)
        {
            return Err(AppError::InvalidInput);
        }
        let components: Vec<_> = path.components().collect();
        if !matches!(components.first(),Some(Component::Prefix(p)) if matches!(p.kind(),std::path::Prefix::Disk(_)))
        {
            return Err(AppError::InvalidInput);
        }
        let mut walking = PathBuf::new();
        let mut files = Vec::new();
        let mut final_path = PathBuf::new();
        let mut identity = String::new();
        let mut volume = String::new();
        for (i, c) in components.iter().enumerate() {
            match c {
                Component::Prefix(_) => {
                    walking.push(c.as_os_str());
                    continue;
                }
                Component::RootDir => {}
                Component::Normal(v) => relative(v.to_str().ok_or(AppError::InvalidInput)?)?,
                _ => return Err(AppError::InvalidInput),
            }
            walking.push(c.as_os_str());
            let (f, p, id, vol) =
                native::open(&walking, if i + 1 == components.len() { dir } else { true })?;
            final_path = p;
            identity = id;
            volume = vol;
            files.push(f);
        }
        if files.is_empty() {
            return Err(AppError::InvalidInput);
        }
        Ok(SafePath {
            path: final_path,
            identity,
            volume,
            files,
        })
    }
}
impl SafePath {
    pub fn child(&self, relative_path: &str, dir: bool) -> AppResult<SafePath> {
        relative(relative_path)?;
        let child = open_checked(&self.path.join(relative_path), dir)?;
        let root = self.path.to_string_lossy().to_lowercase();
        let current = child.path.to_string_lossy().to_lowercase();
        if !Path::new(&current).starts_with(Path::new(&root)) || child.volume != self.volume {
            return Err(AppError::PermissionDenied);
        }
        Ok(child)
    }
    /// Bounded preview, read from the same held and validated file handle.
    pub fn read_prefix(&mut self,limit:usize)->AppResult<Vec<u8>>{
        let file=self.files.last_mut().ok_or(AppError::Unavailable)?;
        let mut bytes=Vec::new();file.take(limit as u64).read_to_end(&mut bytes).map_err(unavailable)?;Ok(bytes)
    }
    pub fn read(&mut self, limit: usize) -> AppResult<Vec<u8>> {
        let file = self.files.last_mut().ok_or(AppError::Unavailable)?;
        let mut bytes = Vec::new();
        file.take(limit as u64 + 1)
            .read_to_end(&mut bytes)
            .map_err(unavailable)?;
        if bytes.len() > limit {
            return Err(AppError::InvalidInput);
        }
        Ok(bytes)
    }
    pub fn size(&self) -> AppResult<u64> {
        Ok(self
            .files
            .last()
            .ok_or(AppError::Unavailable)?
            .metadata()
            .map_err(unavailable)?
            .len())
    }
    pub fn modified(&self)->AppResult<String>{
        let metadata=self.files.last().ok_or(AppError::Unavailable)?.metadata().map_err(unavailable)?;
        Ok(format!("{:?}",metadata.modified().map_err(unavailable)?))
    }
}
pub fn open_source(source: &crate::domain::workspace::WorkspaceSource) -> AppResult<SafePath> {
    let guard = open_checked(Path::new(&source.canonical_path), true)?;
    if source.file_identity.as_deref() != Some(guard.identity.as_str())
        || source.volume != guard.volume
    {
        return Err(AppError::PermissionDenied);
    }
    Ok(guard)
}
