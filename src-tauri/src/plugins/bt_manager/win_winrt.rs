#[cfg(windows)]
pub(super) use imp::{
    cancel_pairing_before_new, refresh_devices_into_state, spawn_custom_pairing,
    start_scan_watcher, stop_active_scan, unpair_device_native, ActiveWatcherHandle,
};
#[cfg(not(windows))]
pub(super) use stub::{
    cancel_pairing_before_new, refresh_devices_into_state, spawn_custom_pairing,
    start_scan_watcher, stop_active_scan, unpair_device_native,
};

#[cfg(windows)]
mod imp {
    use super::super::helpers::{
        build_device_dedup_key, classify_transport_from_id, extract_remote_mac_from_device_id,
        filter_discovered_against_paired, infer_device_kind_from_name, map_pairing_status_message,
        merge_paired_lists, parse_mac_address_hex,
    };
    use super::super::models::{
        ActivePairingSession, BluetoothManagedDevice, BluetoothManagerPayload,
        BluetoothPairingPrompt, BluetoothPairingResultPayload, BtManagerState, PairingResponder,
    };
    use super::super::{cancel_any_active_pairing, emit_payload};
    use std::collections::HashSet;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Condvar, Mutex};
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Emitter, Manager};
    use windows::core::{IInspectable, HSTRING};
    use windows::Devices::Bluetooth::{
        BluetoothConnectionStatus, BluetoothDevice, BluetoothLEDevice,
    };
    use windows::Devices::Enumeration::{
        DeviceInformation, DeviceInformationCustomPairing, DeviceInformationUpdate,
        DevicePairingKinds, DevicePairingRequestedEventArgs, DevicePairingResultStatus,
        DeviceUnpairingResultStatus, DeviceWatcher, DeviceWatcherStatus,
    };
    use windows::Foundation::{EventRegistrationToken, TypedEventHandler};
    use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

    const SCAN_MAX_DURATION_SECS: u64 = 25;
    const PAIRING_PROMPT_TIMEOUT_SECS: u64 = 60;
    const AQS_BT_CLASSIC_AND_BLE: &str = concat!(
        "(System.Devices.Aep.ProtocolId:=\"{e0cbf06c-cd8b-4647-bb8a-263b43f0f974}\" ",
        "OR System.Devices.Aep.ProtocolId:=\"{bb7bb05e-5972-42b5-94fc-76eaa7084d49}\")"
    );

    struct ComGuard(bool);
    impl ComGuard {
        fn init() -> Self {
            let ok = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).is_ok() };
            Self(ok)
        }
    }
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe { CoUninitialize() };
            }
        }
    }

    pub struct ActiveWatcherHandle {
        watcher: DeviceWatcher,
        added_token: EventRegistrationToken,
        removed_token: EventRegistrationToken,
        enum_token: EventRegistrationToken,
        stopped_token: EventRegistrationToken,
        stop_flag: Arc<AtomicBool>,
    }

    impl ActiveWatcherHandle {
        pub fn stop(self) {
            self.stop_flag.store(true, Ordering::SeqCst);
            let _ = self.watcher.RemoveAdded(self.added_token);
            let _ = self.watcher.RemoveRemoved(self.removed_token);
            let _ = self.watcher.RemoveEnumerationCompleted(self.enum_token);
            let _ = self.watcher.RemoveStopped(self.stopped_token);
            if let Ok(status) = self.watcher.Status() {
                if status == DeviceWatcherStatus::Started
                    || status == DeviceWatcherStatus::EnumerationCompleted
                {
                    let _ = self.watcher.Stop();
                }
            }
        }
    }

    fn collect_connected_winrt_ids(
        selector: Result<HSTRING, windows::core::Error>,
    ) -> HashSet<String> {
        let mut set = HashSet::new();
        let Ok(aqs) = selector else {
            return set;
        };
        let Ok(op) = DeviceInformation::FindAllAsyncAqsFilter(&aqs) else {
            return set;
        };
        let Ok(col) = op.get() else {
            return set;
        };
        let count = col.Size().unwrap_or(0);
        for i in 0..count {
            if let Ok(item) = col.GetAt(i) {
                if let Ok(id) = item.Id() {
                    set.insert(id.to_string_lossy().to_ascii_lowercase());
                }
            }
        }
        set
    }

    fn list_winrt_paired_for_selector(
        selector: Result<HSTRING, windows::core::Error>,
        connected_ids: &HashSet<String>,
        fallback_transport: &str,
    ) -> Vec<BluetoothManagedDevice> {
        let mut out = Vec::new();
        let Ok(aqs) = selector else {
            return out;
        };
        let Ok(op) = DeviceInformation::FindAllAsyncAqsFilter(&aqs) else {
            return out;
        };
        let Ok(col) = op.get() else {
            return out;
        };
        let count = col.Size().unwrap_or(0);
        for i in 0..count {
            let Ok(item) = col.GetAt(i) else {
                continue;
            };
            let Ok(id_h) = item.Id() else {
                continue;
            };
            let id = id_h.to_string_lossy();
            let raw_name = item
                .Name()
                .ok()
                .map(|s| s.to_string_lossy().trim().to_string())
                .unwrap_or_default();
            let address_hex = extract_remote_mac_from_device_id(&id).unwrap_or_default();
            let transport = if id.is_empty() {
                fallback_transport
            } else {
                classify_transport_from_id(&id)
            };
            let name = if raw_name.is_empty() {
                if address_hex.is_empty() {
                    continue;
                }
                address_hex.clone()
            } else {
                raw_name
            };
            let is_connected = connected_ids.contains(&id.to_ascii_lowercase());
            out.push(BluetoothManagedDevice {
                id,
                device_kind: infer_device_kind_from_name(&name).to_string(),
                name,
                address_hex,
                transport: transport.to_string(),
                is_paired: true,
                is_connected,
                can_pair: false,
                can_disconnect: false,
            });
        }
        out
    }

    pub fn query_paired_devices() -> Vec<BluetoothManagedDevice> {
        let _com = ComGuard::init();
        let classic_bth = super::super::win_bthprops::list_classic_bthprops_devices();
        let connected_classic =
            collect_connected_winrt_ids(BluetoothDevice::GetDeviceSelectorFromConnectionStatus(
                BluetoothConnectionStatus::Connected,
            ));
        let connected_ble =
            collect_connected_winrt_ids(BluetoothLEDevice::GetDeviceSelectorFromConnectionStatus(
                BluetoothConnectionStatus::Connected,
            ));

        let mut winrt_paired = list_winrt_paired_for_selector(
            BluetoothDevice::GetDeviceSelectorFromPairingState(true),
            &connected_classic,
            "classic",
        );
        winrt_paired.extend(list_winrt_paired_for_selector(
            BluetoothLEDevice::GetDeviceSelectorFromPairingState(true),
            &connected_ble,
            "ble",
        ));

        merge_paired_lists(classic_bth, winrt_paired)
    }

    pub fn refresh_devices_into_state(
        app: &AppHandle,
        state: &BtManagerState,
    ) -> BluetoothManagerPayload {
        let paired = query_paired_devices();
        let discovered_map = state
            .discovered_map
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        let discovered = filter_discovered_against_paired(&discovered_map, &paired);
        let snapshot = {
            let mut guard = state
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            guard.paired = paired;
            guard.discovered = discovered;
            guard.clone()
        };
        let _ = app.emit("bt:devices-update", &snapshot);
        snapshot
    }

    pub fn stop_active_scan(app: &AppHandle, state: &BtManagerState) {
        let maybe_handle = {
            let mut guard = state
                .watcher
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            guard.take()
        };
        if let Some(handle) = maybe_handle {
            handle.stop();
        }
        let mut guard = state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard.scanning = false;
        drop(guard);
        let _ = emit_payload(app, state);
    }

    pub fn start_scan_watcher(app: &AppHandle, state: &BtManagerState) -> Result<(), String> {
        let _com = ComGuard::init();
        stop_active_scan(app, state);

        {
            let mut map = state
                .discovered_map
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            map.clear();
        }

        let paired = query_paired_devices();
        let paired_keys: Arc<HashSet<String>> = Arc::new(
            paired
                .iter()
                .map(|d| build_device_dedup_key(&d.transport, &d.address_hex, &d.id))
                .collect(),
        );
        {
            let mut guard = state
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            guard.paired = paired;
            guard.discovered.clear();
            guard.scanning = true;
            guard.last_error = None;
        }
        let _ = emit_payload(app, state);

        let aqs = HSTRING::from(AQS_BT_CLASSIC_AND_BLE);
        let watcher = DeviceInformation::CreateWatcherAqsFilter(&aqs)
            .map_err(|e| format!("Impossibile avviare la scansione Bluetooth: {e}"))?;

        let dirty = Arc::new(AtomicBool::new(false));
        let stop_flag = Arc::new(AtomicBool::new(false));

        let map_add = state.discovered_map.clone();
        let dirty_add = dirty.clone();
        let paired_add = paired_keys.clone();
        let added_token = watcher
            .Added(&TypedEventHandler::<DeviceWatcher, DeviceInformation>::new(
                move |_, args| {
                    let Some(info) = args.as_ref() else {
                        return Ok(());
                    };
                    let Ok(id_h) = info.Id() else {
                        return Ok(());
                    };
                    let id = id_h.to_string_lossy();
                    let name = info
                        .Name()
                        .ok()
                        .map(|s| s.to_string_lossy().trim().to_string())
                        .unwrap_or_default();
                    if name.is_empty() {
                        return Ok(());
                    }
                    let Ok(pairing) = info.Pairing() else {
                        return Ok(());
                    };
                    if pairing.IsPaired().unwrap_or(false) {
                        return Ok(());
                    }
                    let can_pair = pairing.CanPair().unwrap_or(true);
                    let transport = classify_transport_from_id(&id);
                    let address_hex = extract_remote_mac_from_device_id(&id).unwrap_or_default();
                    let key = build_device_dedup_key(transport, &address_hex, &id);
                    if paired_add.contains(&key) {
                        return Ok(());
                    }

                    let dev = BluetoothManagedDevice {
                        id,
                        device_kind: infer_device_kind_from_name(&name).to_string(),
                        name,
                        address_hex,
                        transport: transport.to_string(),
                        is_paired: false,
                        is_connected: false,
                        can_pair,
                        can_disconnect: false,
                    };
                    let mut guard = map_add
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    guard.insert(key, dev);
                    dirty_add.store(true, Ordering::SeqCst);
                    Ok(())
                },
            ))
            .map_err(|e| format!("Errore registrazione handler Added: {e}"))?;

        let map_rem = state.discovered_map.clone();
        let dirty_rem = dirty.clone();
        let removed_token = watcher
            .Removed(
                &TypedEventHandler::<DeviceWatcher, DeviceInformationUpdate>::new(
                    move |_, args| {
                        let Some(upd) = args.as_ref() else {
                            return Ok(());
                        };
                        let Ok(id_h) = upd.Id() else {
                            return Ok(());
                        };
                        let id = id_h.to_string_lossy();
                        let mut guard = map_rem
                            .lock()
                            .unwrap_or_else(|poisoned| poisoned.into_inner());
                        let before = guard.len();
                        guard.retain(|_, v| v.id != id);
                        if guard.len() != before {
                            dirty_rem.store(true, Ordering::SeqCst);
                        }
                        Ok(())
                    },
                ),
            )
            .map_err(|e| format!("Errore registrazione handler Removed: {e}"))?;

        let dirty_enum = dirty.clone();
        let enum_token = watcher
            .EnumerationCompleted(&TypedEventHandler::<DeviceWatcher, IInspectable>::new(
                move |_, _| {
                    dirty_enum.store(true, Ordering::SeqCst);
                    Ok(())
                },
            ))
            .map_err(|e| format!("Errore registrazione handler EnumerationCompleted: {e}"))?;

        let stop_evt = stop_flag.clone();
        let stopped_token = watcher
            .Stopped(&TypedEventHandler::<DeviceWatcher, IInspectable>::new(
                move |_, _| {
                    stop_evt.store(true, Ordering::SeqCst);
                    Ok(())
                },
            ))
            .map_err(|e| format!("Errore registrazione handler Stopped: {e}"))?;

        if let Err(e) = watcher.Start() {
            let _ = watcher.RemoveAdded(added_token);
            let _ = watcher.RemoveRemoved(removed_token);
            let _ = watcher.RemoveEnumerationCompleted(enum_token);
            let _ = watcher.RemoveStopped(stopped_token);
            let mut guard = state
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            guard.scanning = false;
            guard.last_error = Some(format!("Errore avvio watcher Bluetooth: {e}"));
            drop(guard);
            let _ = emit_payload(app, state);
            return Err(format!("Errore avvio watcher Bluetooth: {e}"));
        }

        {
            let mut guard = state
                .watcher
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            *guard = Some(ActiveWatcherHandle {
                watcher,
                added_token,
                removed_token,
                enum_token,
                stopped_token,
                stop_flag: stop_flag.clone(),
            });
        }

        // Thread leggero: aggrega gli eventi DeviceWatcher (250 ms) e ferma la scansione dopo 25 s
        let app_clone = app.clone();
        let payload_arc = state.payload.clone();
        let disc_arc = state.discovered_map.clone();
        std::thread::spawn(move || {
            let started = Instant::now();
            loop {
                std::thread::sleep(Duration::from_millis(250));
                if stop_flag.load(Ordering::SeqCst) {
                    break;
                }
                if dirty.swap(false, Ordering::SeqCst) {
                    let disc_copy = disc_arc
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner())
                        .clone();
                    let snapshot = {
                        let mut guard = payload_arc
                            .lock()
                            .unwrap_or_else(|poisoned| poisoned.into_inner());
                        guard.discovered =
                            filter_discovered_against_paired(&disc_copy, &guard.paired);
                        guard.clone()
                    };
                    let _ = app_clone.emit("bt:devices-update", &snapshot);
                }
                if started.elapsed() >= Duration::from_secs(SCAN_MAX_DURATION_SECS) {
                    if let Some(st) = app_clone.try_state::<BtManagerState>() {
                        stop_active_scan(&app_clone, &st);
                    }
                    break;
                }
            }
        });

        Ok(())
    }

    pub fn spawn_custom_pairing(app: AppHandle, request_id: u64, device_id: String) {
        std::thread::spawn(move || {
            let _com = ComGuard::init();
            let Some(state) = app.try_state::<BtManagerState>() else {
                return;
            };

            let emit_result = |success: bool, status: &str, message: String| {
                if let Some(st) = app.try_state::<BtManagerState>() {
                    {
                        let mut active = st
                            .active_pairing
                            .lock()
                            .unwrap_or_else(|poisoned| poisoned.into_inner());
                        if active
                            .as_ref()
                            .map(|s| s.request_id == request_id)
                            .unwrap_or(false)
                        {
                            *active = None;
                        }
                    }
                    {
                        let mut payload = st
                            .payload
                            .lock()
                            .unwrap_or_else(|poisoned| poisoned.into_inner());
                        if payload
                            .active_pairing
                            .as_ref()
                            .map(|p| p.request_id == request_id)
                            .unwrap_or(false)
                        {
                            payload.active_pairing = None;
                        }
                        if !success {
                            payload.last_error = Some(message.clone());
                        } else {
                            payload.last_error = None;
                        }
                    }
                    let _ = refresh_devices_into_state(&app, &st);
                }
                let _ = app.emit(
                    "bt:pairing-result",
                    &BluetoothPairingResultPayload {
                        request_id,
                        device_id: device_id.clone(),
                        success,
                        status: status.to_string(),
                        message,
                    },
                );
            };

            let dev_id_h = HSTRING::from(device_id.as_str());
            let info = match DeviceInformation::CreateFromIdAsync(&dev_id_h).and_then(|op| op.get())
            {
                Ok(v) => v,
                Err(e) => {
                    emit_result(
                        false,
                        "DeviceNotFound",
                        format!("Dispositivo non raggiungibile: {e}"),
                    );
                    return;
                }
            };

            let device_name = info
                .Name()
                .ok()
                .map(|s| s.to_string_lossy().trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Bluetooth".to_string());

            let pairing = match info.Pairing() {
                Ok(p) => p,
                Err(e) => {
                    emit_result(false, "Failed", format!("Pairing non disponibile: {e}"));
                    return;
                }
            };
            if pairing.IsPaired().unwrap_or(false) {
                emit_result(
                    true,
                    "AlreadyPaired",
                    "Dispositivo già associato.".to_string(),
                );
                return;
            }
            let custom = match pairing.Custom() {
                Ok(c) => c,
                Err(e) => {
                    emit_result(
                        false,
                        "Failed",
                        format!("Custom pairing non disponibile: {e}"),
                    );
                    return;
                }
            };

            let responder: PairingResponder = Arc::new((Mutex::new(None), Condvar::new()));
            {
                let mut active = state
                    .active_pairing
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                *active = Some(ActivePairingSession {
                    request_id,
                    responder: responder.clone(),
                });
            }

            let app_evt = app.clone();
            let dev_id_evt = device_id.clone();
            let dev_name_evt = device_name.clone();
            let resp_evt = responder.clone();

            let pairing_handler = TypedEventHandler::<
                DeviceInformationCustomPairing,
                DevicePairingRequestedEventArgs,
            >::new(move |_, args| {
                let Some(req) = args.as_ref() else {
                    return Ok(());
                };
                let kind_val = req.PairingKind().unwrap_or(DevicePairingKinds::None);
                let pin_str = req
                    .Pin()
                    .ok()
                    .map(|s| s.to_string_lossy())
                    .filter(|s| !s.is_empty());

                let kind_label = if kind_val == DevicePairingKinds::ConfirmOnly {
                    "confirmOnly"
                } else if kind_val == DevicePairingKinds::ConfirmPinMatch {
                    "confirmPinMatch"
                } else if kind_val == DevicePairingKinds::DisplayPin {
                    "displayPin"
                } else if kind_val == DevicePairingKinds::ProvidePin {
                    "providePin"
                } else {
                    return Ok(());
                };

                let prompt = BluetoothPairingPrompt {
                    request_id,
                    device_id: dev_id_evt.clone(),
                    device_name: dev_name_evt.clone(),
                    kind: kind_label.to_string(),
                    pin: pin_str,
                };
                if let Some(st) = app_evt.try_state::<BtManagerState>() {
                    {
                        let mut payload = st
                            .payload
                            .lock()
                            .unwrap_or_else(|poisoned| poisoned.into_inner());
                        payload.active_pairing = Some(prompt.clone());
                    }
                    let _ = emit_payload(&app_evt, &st);
                }
                let _ = app_evt.emit("bt:pairing-request", &prompt);

                if kind_val == DevicePairingKinds::DisplayPin {
                    // Windows richiede Accept() immediato mentre l'utente digita il PIN sul device
                    let _ = req.Accept();
                    return Ok(());
                }

                let Ok(deferral) = req.GetDeferral() else {
                    return Ok(());
                };

                let decision = {
                    let (lock, cvar) = &*resp_evt;
                    let guard = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
                    let (res, _) = cvar
                        .wait_timeout_while(
                            guard,
                            Duration::from_secs(PAIRING_PROMPT_TIMEOUT_SECS),
                            |v| v.is_none(),
                        )
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    res.clone()
                };

                if let Some((accepted, user_pin)) = decision {
                    if accepted {
                        if kind_val == DevicePairingKinds::ProvidePin {
                            let trimmed = user_pin.trim();
                            if !trimmed.is_empty() {
                                let _ = req.AcceptWithPin(&HSTRING::from(trimmed));
                            }
                        } else {
                            let _ = req.Accept();
                        }
                    }
                }

                let _ = deferral.Complete();
                Ok(())
            });
            let token = match custom.PairingRequested(&pairing_handler) {
                Ok(tok) => tok,
                Err(e) => {
                    emit_result(
                        false,
                        "RequiredHandlerNotRegistered",
                        format!("Impossibile ascoltare le richieste PIN: {e}"),
                    );
                    return;
                }
            };

            let kinds = DevicePairingKinds::ConfirmOnly
                | DevicePairingKinds::DisplayPin
                | DevicePairingKinds::ProvidePin
                | DevicePairingKinds::ConfirmPinMatch;
            let pair_res = custom.PairAsync(kinds).and_then(|op| op.get());
            let _ = custom.RemovePairingRequested(token);

            match pair_res {
                Ok(result) => {
                    let status = result.Status().unwrap_or(DevicePairingResultStatus::Failed);
                    let status_name = format!("{status:?}");
                    let (ok, msg) = map_pairing_status_message(&status_name);
                    emit_result(ok, &status_name, msg);
                }
                Err(e) => {
                    emit_result(false, "Failed", format!("Errore durante il pairing: {e}"));
                }
            }
        });
    }

    pub fn unpair_device_native(device_id: &str, address_hex: &str) -> Result<(), String> {
        let _com = ComGuard::init();
        let mut winrt_err: Option<String> = None;

        if !device_id.is_empty() && !device_id.starts_with("classic:") {
            match DeviceInformation::CreateFromIdAsync(&HSTRING::from(device_id))
                .and_then(|op| op.get())
                .and_then(|di| di.Pairing())
                .and_then(|p| p.UnpairAsync())
                .and_then(|op| op.get())
            {
                Ok(res) => {
                    let st = res.Status().unwrap_or(DeviceUnpairingResultStatus::Failed);
                    if st == DeviceUnpairingResultStatus::Unpaired
                        || st == DeviceUnpairingResultStatus::AlreadyUnpaired
                    {
                        return Ok(());
                    }
                    winrt_err = Some(format!("Rimozione WinRT non riuscita ({st:?})."));
                }
                Err(e) => {
                    winrt_err = Some(format!("Errore rimozione WinRT: {e}"));
                }
            }
        }

        if let Some(addr) = parse_mac_address_hex(address_hex) {
            if let Some(rc) = super::super::win_bthprops::remove_classic_device(addr) {
                if rc == 0 {
                    return Ok(());
                }
                return Err(format!(
                    "Impossibile rimuovere il dispositivo Bluetooth (codice {rc})."
                ));
            }
        }

        Err(winrt_err.unwrap_or_else(|| "Impossibile rimuovere il dispositivo.".to_string()))
    }

    pub fn cancel_pairing_before_new(state: &BtManagerState) {
        cancel_any_active_pairing(state);
    }
}

#[cfg(not(windows))]
mod stub {
    use super::super::models::{BluetoothManagerPayload, BtManagerState};
    use tauri::AppHandle;

    pub fn refresh_devices_into_state(
        _app: &AppHandle,
        state: &BtManagerState,
    ) -> BluetoothManagerPayload {
        state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone()
    }

    pub fn stop_active_scan(_app: &AppHandle, _state: &BtManagerState) {}

    pub fn start_scan_watcher(_app: &AppHandle, _state: &BtManagerState) -> Result<(), String> {
        Err("Bluetooth disponibile solo su Windows.".to_string())
    }

    pub fn spawn_custom_pairing(_app: AppHandle, _request_id: u64, _device_id: String) {}

    pub fn unpair_device_native(_device_id: &str, _address_hex: &str) -> Result<(), String> {
        Err("Bluetooth disponibile solo su Windows.".to_string())
    }

    pub fn cancel_pairing_before_new(_state: &BtManagerState) {}
}
