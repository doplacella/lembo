use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothManagedDevice {
    pub id: String,
    pub name: String,
    pub address_hex: String,
    pub transport: String, // "classic" | "ble"
    pub device_kind: String,
    pub is_paired: bool,
    pub is_connected: bool,
    pub can_pair: bool,
    pub can_disconnect: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothPairingPrompt {
    pub request_id: u64,
    pub device_id: String,
    pub device_name: String,
    pub kind: String, // "confirmOnly" | "displayPin" | "providePin" | "confirmPinMatch"
    pub pin: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothPairingResultPayload {
    pub request_id: u64,
    pub device_id: String,
    pub success: bool,
    pub status: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothManagerPayload {
    pub scanning: bool,
    pub paired: Vec<BluetoothManagedDevice>,
    pub discovered: Vec<BluetoothManagedDevice>,
    pub active_pairing: Option<BluetoothPairingPrompt>,
    pub last_error: Option<String>,
}

type PairingResponder = Arc<(Mutex<Option<(bool, String)>>, Condvar)>;

struct ActivePairingSession {
    request_id: u64,
    responder: PairingResponder,
}

pub struct BtManagerState {
    pub payload: Arc<Mutex<BluetoothManagerPayload>>,
    discovered_map: Arc<Mutex<HashMap<String, BluetoothManagedDevice>>>,
    active_pairing: Arc<Mutex<Option<ActivePairingSession>>>,
    next_request_id: AtomicU64,
    #[cfg(windows)]
    watcher: Mutex<Option<win::ActiveWatcherHandle>>,
}

fn format_mac_address(addr: u64) -> String {
    let b = addr.to_le_bytes();
    format!(
        "{:02X}:{:02X}:{:02X}:{:02X}:{:02X}:{:02X}",
        b[5], b[4], b[3], b[2], b[1], b[0]
    )
}

fn parse_mac_address_hex(raw: &str) -> Option<u64> {
    let cleaned: String = raw.chars().filter(|ch| ch.is_ascii_hexdigit()).collect();
    if cleaned.len() != 12 {
        return None;
    }
    u64::from_str_radix(&cleaned, 16).ok()
}

fn extract_remote_mac_from_device_id(device_id: &str) -> Option<String> {
    let suffix = device_id.rsplit('-').next()?.trim();
    let addr = parse_mac_address_hex(suffix)?;
    Some(format_mac_address(addr))
}

fn classify_transport_from_id(device_id: &str) -> &'static str {
    let lower = device_id.trim().to_ascii_lowercase();
    if lower.starts_with("bluetoothle#") {
        "ble"
    } else {
        "classic"
    }
}

fn classify_bluetooth_cod(cod: u32) -> &'static str {
    let major = (cod >> 8) & 0x1F;
    let minor = (cod >> 2) & 0x3F;
    match major {
        0x02 => "phone",
        0x04 => match minor {
            0x01 | 0x02 | 0x06 => "headphones",
            0x04 | 0x05 | 0x07 | 0x08 | 0x0A => "speaker",
            _ => "headphones",
        },
        0x05 => {
            let group = minor & 0x30;
            if group == 0x10 || group == 0x30 {
                "keyboard"
            } else if group == 0x20 {
                "mouse"
            } else if (minor & 0x0F) == 1 || (minor & 0x0F) == 2 {
                "controller"
            } else {
                "other"
            }
        }
        _ => "other",
    }
}

fn infer_device_kind_from_name(name: &str) -> &'static str {
    let lower = name.to_ascii_lowercase();
    if lower.contains("airpod")
        || lower.contains("buds")
        || lower.contains("headphone")
        || lower.contains("headset")
        || lower.contains("cuffie")
        || lower.contains("wh-1000")
        || lower.contains("wf-1000")
        || lower.contains("qc")
    {
        "headphones"
    } else if lower.contains("speaker") || lower.contains("boom") || lower.contains("jbl") {
        "speaker"
    } else if lower.contains("mouse")
        || lower.contains("mx master")
        || lower.contains("mx anywhere")
    {
        "mouse"
    } else if lower.contains("keyboard") || lower.contains("keychron") || lower.contains("tastiera")
    {
        "keyboard"
    } else if lower.contains("xbox")
        || lower.contains("dualsense")
        || lower.contains("dualshock")
        || lower.contains("controller")
        || lower.contains("gamepad")
    {
        "controller"
    } else if lower.contains("iphone") || lower.contains("pixel") || lower.contains("galaxy") {
        "phone"
    } else {
        "other"
    }
}

fn is_bt_base_uuid_tail(data2: u16, data3: u16, data4: &[u8; 8]) -> bool {
    data2 == 0x0000 && data3 == 0x1000 && *data4 == [0x80, 0x00, 0x00, 0x80, 0x5F, 0x9B, 0x34, 0xFB]
}

fn is_audio_service_uuid(data1: u32, data2: u16, data3: u16, data4: &[u8; 8]) -> bool {
    if !is_bt_base_uuid_tail(data2, data3, data4) {
        return false;
    }
    matches!(
        data1,
        0x0000_1108 | 0x0000_110A | 0x0000_110B | 0x0000_110C | 0x0000_110E | 0x0000_111E
    )
}

fn sort_managed_devices(items: &mut [BluetoothManagedDevice]) {
    items.sort_by(|a, b| {
        b.is_connected.cmp(&a.is_connected).then_with(|| {
            a.name
                .to_ascii_lowercase()
                .cmp(&b.name.to_ascii_lowercase())
        })
    });
}

fn build_device_dedup_key(transport: &str, address_hex: &str, fallback_id: &str) -> String {
    if !address_hex.is_empty() {
        format!("{transport}:{address_hex}")
    } else {
        format!("{transport}:{}", fallback_id.to_ascii_lowercase())
    }
}

fn merge_paired_lists(
    classic_bth: Vec<BluetoothManagedDevice>,
    winrt_paired: Vec<BluetoothManagedDevice>,
) -> Vec<BluetoothManagedDevice> {
    let mut by_key: HashMap<String, BluetoothManagedDevice> = HashMap::new();

    for dev in classic_bth {
        let key = build_device_dedup_key(&dev.transport, &dev.address_hex, &dev.id);
        by_key.insert(key, dev);
    }

    for dev in winrt_paired {
        let key = build_device_dedup_key(&dev.transport, &dev.address_hex, &dev.id);
        if let Some(existing) = by_key.get_mut(&key) {
            // Conserva l'ID WinRT reale per UnpairAsync e mantiene i flag bthprops Classic
            existing.id = dev.id;
            if existing.name.trim().is_empty() && !dev.name.trim().is_empty() {
                existing.name = dev.name;
            }
            existing.is_connected = existing.is_connected || dev.is_connected;
        } else {
            by_key.insert(key, dev);
        }
    }

    let mut out: Vec<BluetoothManagedDevice> = by_key.into_values().collect();
    sort_managed_devices(&mut out);
    out
}

fn filter_discovered_against_paired(
    discovered: &HashMap<String, BluetoothManagedDevice>,
    paired: &[BluetoothManagedDevice],
) -> Vec<BluetoothManagedDevice> {
    let paired_keys: HashSet<String> = paired
        .iter()
        .map(|d| build_device_dedup_key(&d.transport, &d.address_hex, &d.id))
        .collect();
    let mut out: Vec<BluetoothManagedDevice> = discovered
        .values()
        .filter(|d| {
            let k = build_device_dedup_key(&d.transport, &d.address_hex, &d.id);
            !paired_keys.contains(&k)
        })
        .cloned()
        .collect();
    sort_managed_devices(&mut out);
    out
}

fn map_pairing_status_message(status: &str) -> (bool, String) {
    match status {
        "Paired" => (true, "Dispositivo associato.".to_string()),
        "AlreadyPaired" => (true, "Dispositivo già associato.".to_string()),
        "AuthenticationTimeout" => (false, "Tempo scaduto durante la conferma.".to_string()),
        "AuthenticationFailure" | "AuthenticationNotAllowed" => {
            (false, "PIN o autenticazione rifiutata.".to_string())
        }
        "ConnectionRejected" | "RejectedByHandler" | "PairingCanceled" => {
            (false, "Associazione annullata.".to_string())
        }
        "AccessDenied" => (false, "Accesso Bluetooth negato da Windows.".to_string()),
        "NotReadyToPair" => (
            false,
            "Dispositivo non pronto per l'associazione.".to_string(),
        ),
        "OperationAlreadyInProgress" => {
            (false, "Un'altra associazione è già in corso.".to_string())
        }
        _ => (false, format!("Associazione non riuscita ({status}).")),
    }
}

fn emit_payload(app: &AppHandle, state: &BtManagerState) -> BluetoothManagerPayload {
    let snapshot = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("bt:devices-update", &snapshot);
    snapshot
}

fn resolve_active_pairing_decision(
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

fn cancel_any_active_pairing(state: &BtManagerState) {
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

#[cfg(windows)]
mod win {
    use super::{
        build_device_dedup_key, cancel_any_active_pairing, classify_bluetooth_cod,
        classify_transport_from_id, emit_payload, extract_remote_mac_from_device_id,
        filter_discovered_against_paired, format_mac_address, infer_device_kind_from_name,
        is_audio_service_uuid, map_pairing_status_message, merge_paired_lists,
        parse_mac_address_hex, ActivePairingSession, BluetoothManagedDevice,
        BluetoothManagerPayload, BluetoothPairingPrompt, BluetoothPairingResultPayload,
        BtManagerState, PairingResponder,
    };
    use std::collections::HashSet;
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::ptr;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, Condvar, Mutex, OnceLock};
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
    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

    const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
    const BLUETOOTH_SERVICE_DISABLE: u32 = 0x00;
    const BLUETOOTH_SERVICE_ENABLE: u32 = 0x01;
    const MAX_SERVICES_ENUM: usize = 32;
    const SCAN_MAX_DURATION_SECS: u64 = 25;
    const PAIRING_PROMPT_TIMEOUT_SECS: u64 = 60;
    const AQS_BT_CLASSIC_AND_BLE: &str = concat!(
        "(System.Devices.Aep.ProtocolId:=\"{e0cbf06c-cd8b-4647-bb8a-263b43f0f974}\" ",
        "OR System.Devices.Aep.ProtocolId:=\"{bb7bb05e-5972-42b5-94fc-76eaa7084d49}\")"
    );

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct BtSystemTime {
        w_year: u16,
        w_month: u16,
        w_day_of_week: u16,
        w_day: u16,
        w_hour: u16,
        w_minute: u16,
        w_second: u16,
        w_milliseconds: u16,
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct BluetoothDeviceInfo {
        dw_size: u32,
        address: u64,
        ul_class_of_device: u32,
        f_connected: i32,
        f_remembered: i32,
        f_authenticated: i32,
        st_last_seen: BtSystemTime,
        st_last_used: BtSystemTime,
        sz_name: [u16; 248],
    }

    impl Default for BluetoothDeviceInfo {
        fn default() -> Self {
            Self {
                dw_size: size_of::<Self>() as u32,
                address: 0,
                ul_class_of_device: 0,
                f_connected: 0,
                f_remembered: 0,
                f_authenticated: 0,
                st_last_seen: BtSystemTime::default(),
                st_last_used: BtSystemTime::default(),
                sz_name: [0u16; 248],
            }
        }
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct BluetoothDeviceSearchParams {
        dw_size: u32,
        f_return_authenticated: i32,
        f_return_remembered: i32,
        f_return_unknown: i32,
        f_return_connected: i32,
        f_issue_inquiry: i32,
        c_timeout_multiplier: u8,
        h_radio: *mut c_void,
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct BluetoothFindRadioParams {
        dw_size: u32,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Default, PartialEq, Eq)]
    struct BtGuid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    type FnFindFirstRadio = unsafe extern "system" fn(
        params: *const BluetoothFindRadioParams,
        ph_radio: *mut *mut c_void,
    ) -> *mut c_void;
    type FnFindRadioClose = unsafe extern "system" fn(h_find: *mut c_void) -> i32;
    type FnFindFirstDevice = unsafe extern "system" fn(
        params: *const BluetoothDeviceSearchParams,
        pbtdi: *mut BluetoothDeviceInfo,
    ) -> *mut c_void;
    type FnFindNextDevice =
        unsafe extern "system" fn(h_find: *mut c_void, pbtdi: *mut BluetoothDeviceInfo) -> i32;
    type FnFindDeviceClose = unsafe extern "system" fn(h_find: *mut c_void) -> i32;
    type FnGetDeviceInfo =
        unsafe extern "system" fn(h_radio: *mut c_void, pbtdi: *mut BluetoothDeviceInfo) -> u32;
    type FnEnumInstalledServices = unsafe extern "system" fn(
        h_radio: *mut c_void,
        pbtdi: *const BluetoothDeviceInfo,
        pc_services: *mut u32,
        p_guid_services: *mut BtGuid,
    ) -> u32;
    type FnSetServiceState = unsafe extern "system" fn(
        h_radio: *mut c_void,
        pbtdi: *const BluetoothDeviceInfo,
        p_guid_service: *const BtGuid,
        dw_service_flags: u32,
    ) -> u32;
    type FnRemoveDevice = unsafe extern "system" fn(p_address: *const u64) -> u32;

    struct BthPropsApi {
        find_first_radio: FnFindFirstRadio,
        find_radio_close: FnFindRadioClose,
        find_first_device: FnFindFirstDevice,
        find_next_device: FnFindNextDevice,
        find_device_close: FnFindDeviceClose,
        get_device_info: FnGetDeviceInfo,
        enum_installed_services: FnEnumInstalledServices,
        set_service_state: FnSetServiceState,
        remove_device: FnRemoveDevice,
    }

    static BTH_PROPS_API: OnceLock<Option<BthPropsApi>> = OnceLock::new();

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryExW(
            lp_lib_file_name: *const u16,
            h_file: *mut c_void,
            dw_flags: u32,
        ) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const u8) -> *const c_void;
    }

    unsafe fn load_sym(module: *mut c_void, name: &[u8]) -> Option<*const c_void> {
        let ptr = GetProcAddress(module, name.as_ptr());
        if ptr.is_null() {
            None
        } else {
            Some(ptr)
        }
    }

    fn bth_props_api() -> Option<&'static BthPropsApi> {
        BTH_PROPS_API
            .get_or_init(|| unsafe {
                let dll_name: Vec<u16> = "bthprops.cpl"
                    .encode_utf16()
                    .chain(std::iter::once(0))
                    .collect();
                let module = LoadLibraryExW(
                    dll_name.as_ptr(),
                    ptr::null_mut(),
                    LOAD_LIBRARY_SEARCH_SYSTEM32,
                );
                if module.is_null() {
                    return None;
                }
                let ffr = load_sym(module, b"BluetoothFindFirstRadio\0")?;
                let frc = load_sym(module, b"BluetoothFindRadioClose\0")?;
                let ffd = load_sym(module, b"BluetoothFindFirstDevice\0")?;
                let fnd = load_sym(module, b"BluetoothFindNextDevice\0")?;
                let fdc = load_sym(module, b"BluetoothFindDeviceClose\0")?;
                let gdi = load_sym(module, b"BluetoothGetDeviceInfo\0")?;
                let eis = load_sym(module, b"BluetoothEnumerateInstalledServices\0")?;
                let sss = load_sym(module, b"BluetoothSetServiceState\0")?;
                let rem = load_sym(module, b"BluetoothRemoveDevice\0")?;

                Some(BthPropsApi {
                    find_first_radio: std::mem::transmute::<*const c_void, FnFindFirstRadio>(ffr),
                    find_radio_close: std::mem::transmute::<*const c_void, FnFindRadioClose>(frc),
                    find_first_device: std::mem::transmute::<*const c_void, FnFindFirstDevice>(ffd),
                    find_next_device: std::mem::transmute::<*const c_void, FnFindNextDevice>(fnd),
                    find_device_close: std::mem::transmute::<*const c_void, FnFindDeviceClose>(fdc),
                    get_device_info: std::mem::transmute::<*const c_void, FnGetDeviceInfo>(gdi),
                    enum_installed_services: std::mem::transmute::<
                        *const c_void,
                        FnEnumInstalledServices,
                    >(eis),
                    set_service_state: std::mem::transmute::<*const c_void, FnSetServiceState>(sss),
                    remove_device: std::mem::transmute::<*const c_void, FnRemoveDevice>(rem),
                })
            })
            .as_ref()
    }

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

    struct RadioHandleGuard(*mut c_void);
    impl Drop for RadioHandleGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    let _ = CloseHandle(HANDLE(self.0));
                }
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

    fn utf16_z_to_string(buf: &[u16]) -> String {
        let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        String::from_utf16_lossy(&buf[..len]).trim().to_string()
    }

    fn open_primary_radio(api: &BthPropsApi) -> RadioHandleGuard {
        let params = BluetoothFindRadioParams {
            dw_size: size_of::<BluetoothFindRadioParams>() as u32,
        };
        let mut h_radio: *mut c_void = ptr::null_mut();
        let h_find = unsafe { (api.find_first_radio)(&params, &mut h_radio) };
        if !h_find.is_null() {
            unsafe {
                let _ = (api.find_radio_close)(h_find);
            }
            return RadioHandleGuard(h_radio);
        }
        RadioHandleGuard(ptr::null_mut())
    }

    fn enumerate_audio_services(
        api: &BthPropsApi,
        h_radio: *mut c_void,
        dev_info: &BluetoothDeviceInfo,
    ) -> Vec<BtGuid> {
        let mut guids = [BtGuid::default(); MAX_SERVICES_ENUM];
        let mut count = MAX_SERVICES_ENUM as u32;
        let rc = unsafe {
            (api.enum_installed_services)(h_radio, dev_info, &mut count, guids.as_mut_ptr())
        };
        if rc != 0 && rc != 234 {
            return Vec::new();
        }
        let usable = (count as usize).min(MAX_SERVICES_ENUM);
        guids[..usable]
            .iter()
            .copied()
            .filter(|g| is_audio_service_uuid(g.data1, g.data2, g.data3, &g.data4))
            .collect()
    }

    fn list_classic_bthprops_devices() -> Vec<BluetoothManagedDevice> {
        let Some(api) = bth_props_api() else {
            return Vec::new();
        };
        let radio = open_primary_radio(api);
        let search = BluetoothDeviceSearchParams {
            dw_size: size_of::<BluetoothDeviceSearchParams>() as u32,
            f_return_authenticated: 1,
            f_return_remembered: 1,
            f_return_unknown: 0,
            f_return_connected: 1,
            f_issue_inquiry: 0,
            c_timeout_multiplier: 1,
            h_radio: radio.0,
        };
        let mut info = BluetoothDeviceInfo::default();
        let h_find = unsafe { (api.find_first_device)(&search, &mut info) };
        if h_find.is_null() {
            return Vec::new();
        }

        let mut list = Vec::new();
        loop {
            if info.address != 0 {
                let name = utf16_z_to_string(&info.sz_name);
                let address_hex = format_mac_address(info.address);
                let audio_uuids = enumerate_audio_services(api, radio.0, &info);
                let cod_kind = classify_bluetooth_cod(info.ul_class_of_device);
                let device_kind = if cod_kind == "other" {
                    infer_device_kind_from_name(&name)
                } else {
                    cod_kind
                };
                list.push(BluetoothManagedDevice {
                    id: format!("classic:{address_hex}"),
                    name: if name.is_empty() {
                        address_hex.clone()
                    } else {
                        name
                    },
                    address_hex,
                    transport: "classic".to_string(),
                    device_kind: device_kind.to_string(),
                    is_paired: true,
                    is_connected: info.f_connected != 0,
                    can_pair: false,
                    can_disconnect: !audio_uuids.is_empty(),
                });
            }

            info = BluetoothDeviceInfo::default();
            let has_next = unsafe { (api.find_next_device)(h_find, &mut info) };
            if has_next == 0 {
                break;
            }
        }

        unsafe {
            let _ = (api.find_device_close)(h_find);
        }
        list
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
        let classic_bth = list_classic_bthprops_devices();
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

    pub fn set_classic_audio_connected(address_hex: &str, connect: bool) -> Result<(), String> {
        let addr = parse_mac_address_hex(address_hex)
            .ok_or_else(|| "Indirizzo Bluetooth non valido.".to_string())?;
        let api = bth_props_api()
            .ok_or_else(|| "Libreria Bluetooth di Windows non disponibile.".to_string())?;
        let radio = open_primary_radio(api);
        if radio.0.is_null() {
            return Err("Nessuna radio Bluetooth attiva rilevata.".to_string());
        }

        let mut info = BluetoothDeviceInfo {
            address: addr,
            ..Default::default()
        };
        let get_rc = unsafe { (api.get_device_info)(radio.0, &mut info) };
        if get_rc != 0 {
            return Err("Dispositivo Classic non trovato.".to_string());
        }

        let audio_uuids = enumerate_audio_services(api, radio.0, &info);
        if audio_uuids.is_empty() {
            return Err(
                "Questo dispositivo non espone profili audio Classic disconnettibili.".to_string(),
            );
        }

        let flag = if connect {
            BLUETOOTH_SERVICE_ENABLE
        } else {
            BLUETOOTH_SERVICE_DISABLE
        };
        let mut any_ok = false;
        let mut last_rc = 0u32;
        for uuid in &audio_uuids {
            let rc = unsafe { (api.set_service_state)(radio.0, &info, uuid, flag) };
            if rc == 0 {
                any_ok = true;
            } else {
                last_rc = rc;
            }
        }
        if !any_ok {
            return Err(format!(
                "Impossibile {} il dispositivo audio (codice {last_rc}).",
                if connect {
                    "connettere"
                } else {
                    "disconnettere"
                }
            ));
        }
        Ok(())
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
            if let Some(api) = bth_props_api() {
                let rc = unsafe { (api.remove_device)(&addr) };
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
mod win {
    use super::{BluetoothManagerPayload, BtManagerState};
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

    pub fn set_classic_audio_connected(_address_hex: &str, _connect: bool) -> Result<(), String> {
        Err("Bluetooth disponibile solo su Windows.".to_string())
    }

    pub fn unpair_device_native(_device_id: &str, _address_hex: &str) -> Result<(), String> {
        Err("Bluetooth disponibile solo su Windows.".to_string())
    }

    pub fn cancel_pairing_before_new(_state: &BtManagerState) {}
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
        win::stop_active_scan(app, &state);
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
            return win::refresh_devices_into_state(&app_clone, &st);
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
        win::start_scan_watcher(&app_clone, &st)?;
        Ok(emit_payload(&app_clone, &st))
    })
    .await
    .map_err(|e| format!("Errore avvio scansione Bluetooth: {e}"))?
}

#[tauri::command]
pub fn bt_stop_scan(app: AppHandle, state: State<'_, BtManagerState>) -> BluetoothManagerPayload {
    win::stop_active_scan(&app, &state);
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
    win::cancel_pairing_before_new(&state);
    let request_id = state.next_request_id.fetch_add(1, Ordering::SeqCst);
    {
        let mut payload = state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        payload.last_error = None;
    }
    win::spawn_custom_pairing(app, request_id, device_id);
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
        win::set_classic_audio_connected(&address_hex, connect)?;
        let wait_ms = if connect { 650 } else { 350 };
        std::thread::sleep(std::time::Duration::from_millis(wait_ms));
        if let Some(st) = app_clone.try_state::<BtManagerState>() {
            Ok(win::refresh_devices_into_state(&app_clone, &st))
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
        win::unpair_device_native(&device_id, &address_hex)?;
        std::thread::sleep(std::time::Duration::from_millis(250));
        if let Some(st) = app_clone.try_state::<BtManagerState>() {
            Ok(win::refresh_devices_into_state(&app_clone, &st))
        } else {
            Ok(BluetoothManagerPayload::default())
        }
    })
    .await
    .map_err(|e| format!("Errore rimozione Bluetooth: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_dev(
        id: &str,
        name: &str,
        addr: &str,
        transport: &str,
        connected: bool,
        can_disc: bool,
    ) -> BluetoothManagedDevice {
        BluetoothManagedDevice {
            id: id.to_string(),
            name: name.to_string(),
            address_hex: addr.to_string(),
            transport: transport.to_string(),
            device_kind: "other".to_string(),
            is_paired: true,
            is_connected: connected,
            can_pair: false,
            can_disconnect: can_disc,
        }
    }

    #[test]
    fn formats_and_parses_mac_addresses_and_aep_ids() {
        assert_eq!(format_mac_address(0x0011_2233_4455), "00:11:22:33:44:55");
        assert_eq!(
            parse_mac_address_hex("00:11:22:33:44:55"),
            Some(0x0011_2233_4455)
        );
        assert_eq!(parse_mac_address_hex("invalid"), None);
        assert_eq!(
            extract_remote_mac_from_device_id(
                "BluetoothLE#BluetoothLE00:aa:bb:cc:dd:ee-12:34:56:78:9a:bc"
            )
            .as_deref(),
            Some("12:34:56:78:9A:BC")
        );
        assert_eq!(
            classify_transport_from_id("BluetoothLE#BluetoothLE00-11"),
            "ble"
        );
        assert_eq!(
            classify_transport_from_id("Bluetooth#Bluetooth00-11"),
            "classic"
        );
    }

    #[test]
    fn classifies_bluetooth_cod_and_audio_service_uuids() {
        // Major 0x04 (Audio/Video), Minor 0x06 (Headphones), Minor 0x05 (Loudspeaker)
        let hp = (0x04 << 8) | (0x06 << 2);
        let sp = (0x04 << 8) | (0x05 << 2);
        assert_eq!(classify_bluetooth_cod(hp), "headphones");
        assert_eq!(classify_bluetooth_cod(sp), "speaker");
        // Major 0x05 (Peripheral), Minor 0x10 (Keyboard), Minor 0x20 (Mouse)
        let kb = (0x05 << 8) | (0x10 << 2);
        let ms = (0x05 << 8) | (0x20 << 2);
        assert_eq!(classify_bluetooth_cod(kb), "keyboard");
        assert_eq!(classify_bluetooth_cod(ms), "mouse");

        let tail = [0x80, 0x00, 0x00, 0x80, 0x5F, 0x9B, 0x34, 0xFB];
        assert!(is_audio_service_uuid(0x0000_110B, 0x0000, 0x1000, &tail));
        assert!(is_audio_service_uuid(0x0000_111E, 0x0000, 0x1000, &tail));
        assert!(!is_audio_service_uuid(0x0000_1124, 0x0000, 0x1000, &tail));
    }

    #[test]
    fn merges_classic_and_winrt_paired_devices_preserving_winrt_id() {
        let classic = vec![sample_dev(
            "classic:AA:BB:CC:DD:EE:FF",
            "Sony XM5",
            "AA:BB:CC:DD:EE:FF",
            "classic",
            true,
            true,
        )];
        let winrt = vec![
            sample_dev(
                "Bluetooth#Bluetooth00-aa:bb:cc:dd:ee:ff",
                "Sony XM5",
                "AA:BB:CC:DD:EE:FF",
                "classic",
                false,
                false,
            ),
            sample_dev(
                "BluetoothLE#BluetoothLE00-11:22:33:44:55:66",
                "MX Master 3S",
                "11:22:33:44:55:66",
                "ble",
                false,
                false,
            ),
        ];

        let merged = merge_paired_lists(classic, winrt);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].name, "Sony XM5");
        assert_eq!(merged[0].id, "Bluetooth#Bluetooth00-aa:bb:cc:dd:ee:ff");
        assert!(merged[0].is_connected);
        assert!(merged[0].can_disconnect);
        assert_eq!(merged[1].name, "MX Master 3S");
        assert_eq!(merged[1].transport, "ble");
    }

    #[test]
    fn filters_discovered_entries_already_present_in_paired() {
        let paired = vec![sample_dev(
            "Bluetooth#1",
            "Cuffie",
            "AA:BB:CC:DD:EE:FF",
            "classic",
            false,
            true,
        )];
        let mut disc = HashMap::new();
        disc.insert(
            "classic:AA:BB:CC:DD:EE:FF".to_string(),
            sample_dev(
                "Bluetooth#1",
                "Cuffie",
                "AA:BB:CC:DD:EE:FF",
                "classic",
                false,
                false,
            ),
        );
        disc.insert(
            "ble:11:22:33:44:55:66".to_string(),
            sample_dev(
                "BluetoothLE#2",
                "Nuovo Mouse",
                "11:22:33:44:55:66",
                "ble",
                false,
                false,
            ),
        );

        let filtered = filter_discovered_against_paired(&disc, &paired);
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].name, "Nuovo Mouse");
    }

    #[test]
    fn maps_pairing_result_statuses_cleanly() {
        assert!(map_pairing_status_message("Paired").0);
        assert!(map_pairing_status_message("AlreadyPaired").0);
        assert!(!map_pairing_status_message("AuthenticationFailure").0);
        assert!(!map_pairing_status_message("PairingCanceled").0);
    }
}
