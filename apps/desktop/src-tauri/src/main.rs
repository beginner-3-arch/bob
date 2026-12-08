// Tauri 2 app entrypoint — delegates to lib.rs
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    lumi_desktop_lib::run();
}
