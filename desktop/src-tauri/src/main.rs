// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{WebviewUrl, WebviewWindowBuilder};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            #[allow(unused_mut)]
            let mut builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::External("https://pacefern.vercel.app".parse().expect("valid app URL")),
            )
            .title("PACEFERN")
            .inner_size(1280.0, 840.0)
            .min_inner_size(960.0, 640.0)
            .center()
            .resizable(true)
            .fullscreen(false);

            // Test-only hook: the end-to-end test sets PACEFERN_CDP_PORT so the
            // WebView2 opens a local DevTools port. Normal launches leave this
            // variable unset and open no debugging port.
            #[cfg(target_os = "windows")]
            if let Ok(port) = std::env::var("PACEFERN_CDP_PORT") {
                let port = port.trim();
                if !port.is_empty() && port.chars().all(|c| c.is_ascii_digit()) {
                    builder = builder
                        .data_directory(std::env::temp_dir().join("pacefern-e2e-webview"))
                        .additional_browser_args(&format!(
                            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --remote-debugging-port={port} --remote-allow-origins=*"
                        ));
                }
            }

            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running PACEFERN");
}
