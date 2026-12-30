mod helpers;
mod models;
mod win_bthprops;
mod win_winrt;

pub use models::{BluetoothManagerPayload, BtManagerState};

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

pub(super) fn emit_payload(app: &AppHandle, state: &BtManagerState) -> BluetoothManagerPayload {
    let snapshot = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("bt:devices-update", &snapshot);
    snapshot
}

pub(super) fn resolve_active_pairing_decision(
    state: &BtManagerState,
    request_id: u64,
    accept: bool,
    pin: String,
) -> bool {
    let guard = state
        .active_pairing
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let Some(session) = guard.as_ref() else {
        return false;
    };
    if session.request_id != request_id {
        return false;
    }
    let (lock, cvar) = &*session.responder;
    let mut slot = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    *slot = Some((accept, pin));
    cvar.notify_all();
    true
}

pub(super) fn cancel_any_active_pairing(state: &BtManagerState) {
    let maybe = {
        let mut guard = state
            .active_pairing
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard.take()
    };
    if let Some(session) = maybe {
        let (lock, cvar) = &*session.responder;
        let mut slot = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if slot.is_none() {
            *slot = Some((false, String::new()));
            cvar.notify_all();
        }
    }
    let mut payload = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    payload.active_pairing = None;
}

pub fn init_bt_manager() -> BtManagerState {
    BtManagerState {
        payload: Arc::new(Mutex::new(BluetoothManagerPayload::default())),
        discovered_map: Arc::new(Mutex::new(HashMap::new())),
        active_pairing: Arc::new(Mutex::new(None)),
        next_request_id: AtomicU64::new(1),
        #[cfg(windows)]
        watcher: Mutex::new(None),
    }
}

pub fn stop_scan_if_running(app: &AppHandle) {
    if let Some(state) = app.try_state::<BtManagerState>() {
        win_winrt::stop_active_scan(app, &state);
        cancel_any_active_pairing(&state);
    }
}

#[tauri::command]
pub fn bt_get_devices_state(state: State<'_, BtManagerState>) -> BluetoothManagerPayload {
    state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone()
}

#[tauri::command]
pub async fn bt_refresh_devices(app: AppHandle) -> Result<BluetoothManagerPayload, String> {
    let app_clone = app.clone();
    tokio::task::spawn_blocking(move || {
        if let Some(st) = app_clone.try_state::<BtManagerState>() {
            return win_winrt::refresh_devices_into_state(&app_clone, &st);
        }
        BluetoothManagerPayload::default()
    })
    .await
    .map_err(|e| format!("Errore aggiornamento Bluetooth: {e}"))
}

#[tauri::command]
pub async fn bt_start_scan(app: AppHandle) -> Result<BluetoothManagerPayload, String> {
    let app_clone = app.clone();
    tokio::task::spawn_blocking(move || -> Result<BluetoothManagerPayload, String> {
        let Some(st) = app_clone.try_state::<BtManagerState>() else {
            return Err("Stato Bluetooth non inizializzato.".to_string());
        };
        win_winrt::start_scan_watcher(&app_clone, &st)?;
        Ok(emit_payload(&app_clone, &st))
    })
    .await
    .map_err(|e| format!("Errore avvio scansione Bluetooth: {e}"))?
}

#[tauri::command]
pub fn bt_stop_scan(app: AppHandle, state: State<'_, BtManagerState>) -> BluetoothManagerPayload {
    win_winrt::stop_active_scan(&app, &state);
    state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone()
}

#[tauri::command]
pub fn bt_start_custom_pairing(
    device_id: String,
    app: AppHandle,
    state: State<'_, BtManagerState>,
) -> Result<u64, String> {
    if device_id.trim().is_empty() {
        return Err("ID dispositivo Bluetooth vuoto.".to_string());
    }
    win_winrt::cancel_pairing_before_new(&state);
    let request_id = state.next_request_id.fetch_add(1, Ordering::SeqCst);
    {
        let mut payload = state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        payload.last_error = None;
    }
    win_winrt::spawn_custom_pairing(app, request_id, device_id);
    Ok(request_id)
}

#[tauri::command]
pub fn bt_respond_custom_pairing(
    request_id: u64,
    accept: bool,
    pin: Option<String>,
    state: State<'_, BtManagerState>,
) -> Result<(), String> {
    let ok = resolve_active_pairing_decision(&state, request_id, accept, pin.unwrap_or_default());
    if ok {
        Ok(())
    } else {
        Err("Nessuna richiesta di associazione attiva corrispondente.".to_string())
    }
}

#[tauri::command]
pub fn bt_cancel_custom_pairing(app: AppHandle, state: State<'_, BtManagerState>) {
    cancel_any_active_pairing(&state);
    let _ = emit_payload(&app, &state);
}

#[tauri::command]
pub async fn bt_set_device_connected(
    address_hex: String,
    connect: bool,
    app: AppHandle,
) -> Result<BluetoothManagerPayload, String> {
    let app_clone = app.clone();
    tokio::task::spawn_blocking(move || -> Result<BluetoothManagerPayload, String> {
        win_bthprops::set_classic_audio_connected(&address_hex, connect)?;
        let wait_ms = if connect { 650 } else { 350 };
        std::thread::sleep(std::time::Duration::from_millis(wait_ms));
        if let Some(st) = app_clone.try_state::<BtManagerState>() {
            Ok(win_winrt::refresh_devices_into_state(&app_clone, &st))
        } else {
            Ok(BluetoothManagerPayload::default())
        }
    })
    .await
    .map_err(|e| format!("Errore operazione Bluetooth: {e}"))?
}

#[tauri::command]
pub async fn bt_unpair_device(
    device_id: String,
    address_hex: String,
    app: AppHandle,
) -> Result<BluetoothManagerPayload, String> {
    let app_clone = app.clone();
    tokio::task::spawn_blocking(move || -> Result<BluetoothManagerPayload, String> {
        win_winrt::unpair_device_native(&device_id, &address_hex)?;
        std::thread::sleep(std::time::Duration::from_millis(250));
        if let Some(st) = app_clone.try_state::<BtManagerState>() {
            Ok(win_winrt::refresh_devices_into_state(&app_clone, &st))
        } else {
            Ok(BluetoothManagerPayload::default())
        }
    })
    .await
    .map_err(|e| format!("Errore rimozione Bluetooth: {e}"))?
}
