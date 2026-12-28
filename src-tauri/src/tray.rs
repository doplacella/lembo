use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

const TRAY_ID: &str = "wdi-tray";
const TRAY_TOOLTIP: &str = "Lembo";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum TrayAction {
    OpenSpotlight,
    ToggleCompact,
    OpenSettings,
    OpenAbout,
    Quit,
}

fn resolve_tray_action(menu_id: &str) -> Option<TrayAction> {
    match menu_id {
        "tray_spotlight" => Some(TrayAction::OpenSpotlight),
        "tray_toggle_compact" => Some(TrayAction::ToggleCompact),
        "tray_settings" => Some(TrayAction::OpenSettings),
        "tray_about" => Some(TrayAction::OpenAbout),
        "tray_quit" => Some(TrayAction::Quit),
        _ => None,
    }
}

fn settings_target_for_action(action: TrayAction) -> Option<(&'static str, &'static str)> {
    match action {
        TrayAction::OpenSettings => Some(("bar", "Impostazioni")),
        TrayAction::OpenAbout => Some(("about", "About")),
        _ => None,
    }
}

fn is_left_click_release(button: MouseButton, state: MouseButtonState) -> bool {
    matches!(button, MouseButton::Left) && matches!(state, MouseButtonState::Up)
}

pub fn setup_system_tray(app: &AppHandle) -> tauri::Result<()> {
    let open_spotlight = MenuItem::with_id(
        app,
        "tray_spotlight",
        "Ricerca Rapida (Spotlight)",
        true,
        None::<&str>,
    )?;
    let toggle_compact = MenuItem::with_id(
        app,
        "tray_toggle_compact",
        "Attiva / Disattiva Modalità Ultra-compatta",
        true,
        None::<&str>,
    )?;
    let open_settings = MenuItem::with_id(
        app,
        "tray_settings",
        "Impostazioni Lembo...",
        true,
        None::<&str>,
    )?;
    let open_about = MenuItem::with_id(
        app,
        "tray_about",
        "Guida & Info (About)...",
        true,
        None::<&str>,
    )?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "tray_quit", "Chiudi Lembo", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &open_spotlight,
            &toggle_compact,
            &open_settings,
            &open_about,
            &sep,
            &quit_item,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip(TRAY_TOOLTIP)
        .show_menu_on_left_click(false)
        .on_menu_event(
            |app, event| match resolve_tray_action(event.id().as_ref()) {
                Some(TrayAction::OpenSpotlight) => {
                    if let Some(win) = app.get_webview_window("main") {
                        let _ = win.show();
                    }
                    let _ = app.emit("hotkey:open-plugin", "spotlight");
                }
                Some(TrayAction::ToggleCompact) => {
                    let next = !crate::is_widgets_paused();
                    crate::set_widgets_paused_state(app, next);
                }
                Some(action @ (TrayAction::OpenSettings | TrayAction::OpenAbout)) => {
                    if let Some((section, label)) = settings_target_for_action(action) {
                        let app_handle = app.clone();
                        std::thread::spawn(move || {
                            if let Err(err) =
                                crate::show_settings_window(Some(section.to_string()), &app_handle)
                            {
                                eprintln!("[Tray] Errore apertura {label}: {err}");
                            }
                        });
                    }
                }
                Some(TrayAction::Quit) => {
                    crate::exit_application(app);
                }
                None => {}
            },
        )
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button,
                button_state,
                ..
            } = event
            {
                if is_left_click_release(button, button_state) {
                    let app = tray.app_handle();
                    if let Some(win) = app.get_webview_window("main") {
                        let _ = win.show();
                    }
                    if crate::is_widgets_paused() {
                        crate::set_widgets_paused_state(app, false);
                    } else {
                        let _ = app.emit("hotkey:open-plugin", "spotlight");
                    }
                }
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let _ = builder.build(app)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_known_tray_menu_ids_and_rejects_unknown() {
        assert_eq!(
            resolve_tray_action("tray_spotlight"),
            Some(TrayAction::OpenSpotlight)
        );
        assert_eq!(
            resolve_tray_action("tray_toggle_compact"),
            Some(TrayAction::ToggleCompact)
        );
        assert_eq!(
            resolve_tray_action("tray_settings"),
            Some(TrayAction::OpenSettings)
        );
        assert_eq!(
            resolve_tray_action("tray_about"),
            Some(TrayAction::OpenAbout)
        );
        assert_eq!(resolve_tray_action("tray_quit"), Some(TrayAction::Quit));
        assert_eq!(resolve_tray_action("unknown_id"), None);
        assert_eq!(resolve_tray_action(""), None);
    }

    #[test]
    fn maps_settings_actions_to_expected_sections() {
        assert_eq!(
            settings_target_for_action(TrayAction::OpenSettings),
            Some(("bar", "Impostazioni"))
        );
        assert_eq!(
            settings_target_for_action(TrayAction::OpenAbout),
            Some(("about", "About"))
        );
        assert_eq!(settings_target_for_action(TrayAction::OpenSpotlight), None);
        assert_eq!(settings_target_for_action(TrayAction::ToggleCompact), None);
        assert_eq!(settings_target_for_action(TrayAction::Quit), None);
    }

    #[test]
    fn triggers_primary_click_only_on_left_button_release() {
        assert!(is_left_click_release(
            MouseButton::Left,
            MouseButtonState::Up
        ));
        assert!(!is_left_click_release(
            MouseButton::Left,
            MouseButtonState::Down
        ));
        assert!(!is_left_click_release(
            MouseButton::Right,
            MouseButtonState::Up
        ));
        assert!(!is_left_click_release(
            MouseButton::Middle,
            MouseButtonState::Up
        ));
    }

    #[test]
    fn keeps_expected_tray_identity_constants() {
        assert_eq!(TRAY_ID, "wdi-tray");
        assert_eq!(TRAY_TOOLTIP, "Lembo");
    }
}
