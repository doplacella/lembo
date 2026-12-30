mod models;
mod profile_xml;
mod win_wlan;

pub use models::{WifiConnectInput, WifiManagerPayload, WifiManagerState};

use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

fn emit_wifi_payload(app: &AppHandle, state: &WifiManagerState) -> WifiManagerPayload {
    let snap = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("wifi:networks-update", &snap);
    snap
}

pub fn init_wifi_manager() -> WifiManagerState {
    WifiManagerState {
        payload: Arc::new(Mutex::new(WifiManagerPayload::default())),
    }
}

pub fn clear_on_radio_off(app: &AppHandle) {
    if let Some(state) = app.try_state::<WifiManagerState>() {
        {
            let mut guard = state
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            guard.scanning = false;
            guard.connected = None;
            guard.saved_in_range.clear();
            guard.available.clear();
            guard.last_error = None;
            guard.last_notice = None;
        }
        let _ = emit_wifi_payload(app, &state);
    }
}

#[tauri::command]
pub fn wifi_get_state(state: State<'_, WifiManagerState>) -> WifiManagerPayload {
    state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone()
}

#[tauri::command]
pub async fn wifi_refresh_networks(
    trigger_scan: Option<bool>,
    app: AppHandle,
) -> Result<WifiManagerPayload, String> {
    let do_scan = trigger_scan.unwrap_or(false);
    if do_scan {
        if let Some(st) = app.try_state::<WifiManagerState>() {
            {
                let mut guard = st
                    .payload
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                guard.scanning = true;
                guard.last_error = None;
            }
            let _ = emit_wifi_payload(&app, &st);
        }
    }

    let app_clone = app.clone();
    tokio::task::spawn_blocking(move || -> WifiManagerPayload {
        let next = win_wlan::scan_and_list(do_scan);
        if let Some(st) = app_clone.try_state::<WifiManagerState>() {
            let mut guard = st
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            *guard = next.clone();
            drop(guard);
            let _ = emit_wifi_payload(&app_clone, &st);
        }
        next
    })
    .await
    .map_err(|e| format!("Errore scansione Wi-Fi: {e}"))
}

fn apply_wifi_command_result(
    app: &AppHandle,
    res: Result<WifiManagerPayload, (bool, String)>,
) -> Result<WifiManagerPayload, String> {
    match res {
        Ok(next) => {
            if let Some(st) = app.try_state::<WifiManagerState>() {
                let mut guard = st
                    .payload
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                *guard = next.clone();
                drop(guard);
                let _ = emit_wifi_payload(app, &st);
            }
            Ok(next)
        }
        Err((loc_denied, msg)) => {
            if let Some(st) = app.try_state::<WifiManagerState>() {
                let mut guard = st
                    .payload
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                guard.location_denied = loc_denied;
                guard.last_error = Some(msg.clone());
                drop(guard);
                let _ = emit_wifi_payload(app, &st);
            }
            Err(msg)
        }
    }
}

#[tauri::command]
pub async fn wifi_connect_network(
    input: WifiConnectInput,
    app: AppHandle,
) -> Result<WifiManagerPayload, String> {
    if input.ssid.trim().is_empty() {
        return Err("SSID Wi-Fi vuoto.".into());
    }
    let res = tokio::task::spawn_blocking(move || win_wlan::connect_network(&input))
        .await
        .map_err(|e| format!("Errore connessione Wi-Fi: {e}"))?;
    apply_wifi_command_result(&app, res)
}

#[tauri::command]
pub async fn wifi_disconnect(app: AppHandle) -> Result<WifiManagerPayload, String> {
    let res = tokio::task::spawn_blocking(win_wlan::disconnect_current)
        .await
        .map_err(|e| format!("Errore disconnessione Wi-Fi: {e}"))?;
    apply_wifi_command_result(&app, res)
}

#[tauri::command]
pub async fn wifi_forget_profile(
    profile_name: String,
    app: AppHandle,
) -> Result<WifiManagerPayload, String> {
    let res = tokio::task::spawn_blocking(move || win_wlan::forget_profile(&profile_name))
        .await
        .map_err(|e| format!("Errore rimozione profilo Wi-Fi: {e}"))?;
    apply_wifi_command_result(&app, res)
}

#[tauri::command]
pub fn wifi_clear_transient_state(app: AppHandle, state: State<'_, WifiManagerState>) {
    {
        let mut guard = state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard.scanning = false;
        guard.last_error = None;
        guard.last_notice = None;
    }
    let _ = emit_wifi_payload(&app, &state);
}
