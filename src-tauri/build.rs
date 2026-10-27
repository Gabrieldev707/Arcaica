#[cfg(feature = "desktop")]
fn main() {
    tauri_build::try_build(tauri_build::Attributes::new())
        .expect("failed to build Arcádia desktop resources");
}

#[cfg(not(feature = "desktop"))]
fn main() {}
