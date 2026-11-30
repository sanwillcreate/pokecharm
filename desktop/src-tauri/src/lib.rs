// The "main" dashboard is declared in tauri.conf.json. The transparent "companion" window is
// created by the frontend on Launch. The app keeps running when the dashboard is hidden, and
// it is reopened from the tray icon or, on macOS, from the Dock.
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

use tauri::{AppHandle, Manager, RunEvent};

// Quits the whole app, including any companion. This is the only explicit exit.
#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

// Shows the dashboard window, creating nothing new. Used by the tray and the Dock.
fn show_dashboard(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn on_run_event(app: &AppHandle, event: RunEvent) {
    // macOS: clicking the Dock icon while no window is visible sends a Reopen event.
    #[cfg(target_os = "macos")]
    {
        if let RunEvent::Reopen { has_visible_windows, .. } = event {
            if !has_visible_windows {
                show_dashboard(app);
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, event);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            quit_app
        ])
        .setup(|app| {
            // The tray icon is the way back to the dashboard on Windows, where a hidden window
            // has no taskbar button. It is also available on macOS.
            let open = MenuItem::with_id(app, "open-dashboard", "Open Pokecharm", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Pokecharm", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            let icon = app
                .default_window_icon()
                .cloned()
                .ok_or("the app icon is missing")?;
            TrayIconBuilder::with_id("pokecharm-tray")
                .icon(icon)
                .tooltip("Pokecharm")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open-dashboard" => show_dashboard(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_dashboard(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the Pokecharm desktop app");

    app.run(on_run_event);
}
