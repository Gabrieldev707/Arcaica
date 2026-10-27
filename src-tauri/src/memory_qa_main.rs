#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
// Same application entrypoint; a distinct opt-in binary preserves the running
// normal executable while QA compiles against a separate identifier/database.
fn main(){arcadia_lib::run()}
