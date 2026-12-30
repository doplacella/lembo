use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fmt::Write;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

const ERROR_ACCESS_DENIED: u32 = 5;

const DOT11_AUTH_ALGO_80211_OPEN: u32 = 1;
const DOT11_AUTH_ALGO_80211_SHARED_KEY: u32 = 2;
const DOT11_AUTH_ALGO_WPA: u32 = 3;
const DOT11_AUTH_ALGO_WPA_PSK: u32 = 4;
const DOT11_AUTH_ALGO_RSNA: u32 = 6;
const DOT11_AUTH_ALGO_RSNA_PSK: u32 = 7;
const DOT11_AUTH_ALGO_WPA3_ENT_192: u32 = 8;
const DOT11_AUTH_ALGO_WPA3_SAE: u32 = 9;
const DOT11_AUTH_ALGO_OWE: u32 = 10;
const DOT11_AUTH_ALGO_WPA3_ENT: u32 = 11;

const DOT11_CIPHER_ALGO_NONE: u32 = 0x00;
const DOT11_CIPHER_ALGO_WEP40: u32 = 0x01;
const DOT11_CIPHER_ALGO_TKIP: u32 = 0x02;
const DOT11_CIPHER_ALGO_CCMP: u32 = 0x04;
const DOT11_CIPHER_ALGO_WEP104: u32 = 0x05;
const DOT11_CIPHER_ALGO_WEP: u32 = 0x101;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WifiNetworkItem {
    pub ssid: String,
    pub ssid_hex: String,
    pub profile_name: String,
    pub signal_quality: u8,
    pub is_connected: bool,
    pub has_profile: bool,
    pub is_secured: bool,
    pub security_kind: String, // "open" | "owe" | "wep" | "wpa" | "wpa2" | "wpa3" | "enterprise"
    pub security_label: String,
    pub phy_label: Option<String>,
    pub auth_algo: u32,
    pub cipher_algo: u32,
    pub bss_type: u32,
    pub connectable: bool,
    pub requires_password: bool,
    pub needs_windows_settings: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WifiSavedProfile {
    pub name: String,
    pub in_range: bool,
    pub is_connected: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WifiManagerPayload {
    pub adapter_available: bool,
    pub adapter_name: Option<String>,
    pub scanning: bool,
    pub connected: Option<WifiNetworkItem>,
    pub saved_in_range: Vec<WifiNetworkItem>,
    pub available: Vec<WifiNetworkItem>,
    pub saved_out_of_range: Vec<WifiSavedProfile>,
    pub location_denied: bool,
    pub last_error: Option<String>,
    pub last_notice: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WifiConnectInput {
    pub ssid: String,
    pub ssid_hex: Option<String>,
    pub profile_name: Option<String>,
    pub password: Option<String>,
    pub security_kind: String,
    pub auth_algo: u32,
    pub cipher_algo: u32,
    pub bss_type: u32,
    pub has_profile: bool,
    pub auto_connect: Option<bool>,
}

pub struct WifiManagerState {
    pub payload: Arc<Mutex<WifiManagerPayload>>,
}

struct WlanProfileSpec<'a> {
    ssid_hex: &'a str,
    ssid_display: &'a str,
    profile_name: &'a str,
    security_kind: &'a str,
    auth_algo: u32,
    cipher_algo: u32,
    password: Option<&'a str>,
    auto_connect: bool,
}

fn ssid_bytes_to_string(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).to_string()
}

fn ssid_to_upper_hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        let _ = write!(&mut out, "{b:02X}");
    }
    out
}

fn normalize_ssid_hex(raw_hex: Option<&str>, ssid_fallback: &str) -> String {
    if let Some(h) = raw_hex {
        let cleaned: String = h.chars().filter(|c| c.is_ascii_hexdigit()).collect();
        if !cleaned.is_empty() && cleaned.len().is_multiple_of(2) && cleaned.len() <= 64 {
            return cleaned.to_ascii_uppercase();
        }
    }
    let bytes = ssid_fallback.as_bytes();
    let capped = &bytes[..bytes.len().min(32)];
    ssid_to_upper_hex(capped)
}

fn escape_xml(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

fn is_wep_cipher(cipher_algo: u32) -> bool {
    matches!(
        cipher_algo,
        DOT11_CIPHER_ALGO_WEP40 | DOT11_CIPHER_ALGO_WEP104 | DOT11_CIPHER_ALGO_WEP
    )
}

fn classify_wifi_security(
    security_enabled: bool,
    auth_algo: u32,
    cipher_algo: u32,
) -> (&'static str, &'static str, bool, bool) {
    let is_open_no_cipher =
        auth_algo == DOT11_AUTH_ALGO_80211_OPEN && cipher_algo == DOT11_CIPHER_ALGO_NONE;
    if !security_enabled || is_open_no_cipher {
        return ("open", "Aperta", false, false);
    }
    match auth_algo {
        DOT11_AUTH_ALGO_OWE => ("owe", "Enhanced Open", false, false),
        DOT11_AUTH_ALGO_WPA3_SAE => ("wpa3", "WPA3", true, false),
        DOT11_AUTH_ALGO_RSNA_PSK => ("wpa2", "WPA2", true, false),
        DOT11_AUTH_ALGO_WPA_PSK => ("wpa", "WPA", true, false),
        DOT11_AUTH_ALGO_WPA
        | DOT11_AUTH_ALGO_RSNA
        | DOT11_AUTH_ALGO_WPA3_ENT_192
        | DOT11_AUTH_ALGO_WPA3_ENT => ("enterprise", "802.1X", false, true),
        DOT11_AUTH_ALGO_80211_OPEN | DOT11_AUTH_ALGO_80211_SHARED_KEY
            if is_wep_cipher(cipher_algo) =>
        {
            ("wep", "WEP", true, false)
        }
        _ => ("wpa2", "WPA2", true, false),
    }
}

fn classify_phy_label(phy_types: &[u32]) -> Option<&'static str> {
    let mut best_rank: u8 = 0;
    let mut best_label: Option<&'static str> = None;
    for &p in phy_types {
        let (rank, label) = match p {
            11 => (4, "Wi-Fi 7"),
            10 => (3, "Wi-Fi 6"),
            8 => (2, "Wi-Fi 5"),
            7 => (1, "Wi-Fi 4"),
            _ => (0, ""),
        };
        if rank > best_rank {
            best_rank = rank;
            best_label = Some(label);
        }
    }
    best_label
}

fn is_valid_hex_key(raw: &str, expected_len: usize) -> bool {
    raw.len() == expected_len && raw.bytes().all(|b| b.is_ascii_hexdigit())
}

fn validate_wifi_password(security_kind: &str, password: &str) -> Result<bool, String> {
    match security_kind {
        "open" | "owe" => Ok(false),
        "enterprise" => {
            Err("Le reti aziendali 802.1X vanno configurate dalle Impostazioni di Windows.".into())
        }
        "wep" => {
            let len = password.len();
            if len == 5 || len == 13 {
                Ok(false)
            } else if is_valid_hex_key(password, 10) || is_valid_hex_key(password, 26) {
                Ok(true)
            } else {
                Err("Chiave WEP non valida (5/13 caratteri oppure 10/26 cifre hex).".into())
            }
        }
        _ => {
            if is_valid_hex_key(password, 64) {
                Ok(true)
            } else if (8..=63).contains(&password.len()) {
                Ok(false)
            } else {
                Err("La password Wi-Fi deve contenere tra 8 e 63 caratteri.".into())
            }
        }
    }
}

fn build_wlan_profile_xml(spec: &WlanProfileSpec<'_>) -> Result<String, String> {
    let name_esc = escape_xml(spec.profile_name);
    let ssid_esc = escape_xml(spec.ssid_display);
    let conn_mode = if spec.auto_connect { "auto" } else { "manual" };

    let security_xml = match spec.security_kind {
        "open" => concat!(
            "<authentication>open</authentication>",
            "<encryption>none</encryption>",
            "<useOneX>false</useOneX>",
        )
        .to_string(),
        "owe" => concat!(
            "<authentication>OWE</authentication>",
            "<encryption>AES</encryption>",
            "<useOneX>false</useOneX>",
        )
        .to_string(),
        "wep" => {
            let pwd = spec.password.unwrap_or("");
            let _is_hex = validate_wifi_password("wep", pwd)?;
            let auth = if spec.auth_algo == DOT11_AUTH_ALGO_80211_SHARED_KEY {
                "shared"
            } else {
                "open"
            };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>{auth}</authentication>\
                 <encryption>WEP</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>networkKey</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "wpa" => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa", pwd)?;
            let enc = if spec.cipher_algo == DOT11_CIPHER_ALGO_CCMP {
                "AES"
            } else {
                "TKIP"
            };
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPAPSK</authentication>\
                 <encryption>{enc}</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "wpa3" => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa3", pwd)?;
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPA3SAE</authentication>\
                 <encryption>AES</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
        "enterprise" => {
            return Err(
                "Le reti aziendali 802.1X vanno configurate dalle Impostazioni di Windows.".into(),
            );
        }
        _ => {
            let pwd = spec.password.unwrap_or("");
            let is_hex = validate_wifi_password("wpa2", pwd)?;
            let enc = if spec.cipher_algo == DOT11_CIPHER_ALGO_TKIP {
                "TKIP"
            } else {
                "AES"
            };
            let key_type = if is_hex { "networkKey" } else { "passPhrase" };
            let pwd_esc = escape_xml(pwd);
            format!(
                "<authentication>WPA2PSK</authentication>\
                 <encryption>{enc}</encryption>\
                 <useOneX>false</useOneX>\
                 <sharedKey>\
                   <keyType>{key_type}</keyType>\
                   <protected>false</protected>\
                   <keyMaterial>{pwd_esc}</keyMaterial>\
                 </sharedKey>"
            )
        }
    };

    Ok(format!(
        "<?xml version=\"1.0\"?>\
         <WLANProfile xmlns=\"http://www.microsoft.com/networking/WLAN/profile/v1\">\
           <name>{name_esc}</name>\
           <SSIDConfig>\
             <SSID>\
               <hex>{}</hex>\
               <name>{ssid_esc}</name>\
             </SSID>\
           </SSIDConfig>\
           <connectionType>ESS</connectionType>\
           <connectionMode>{conn_mode}</connectionMode>\
           <MSM>\
             <security>\
               <authEncryption>{security_xml}</authEncryption>\
             </security>\
           </MSM>\
         </WLANProfile>",
        spec.ssid_hex
    ))
}

fn should_replace_network(existing: &WifiNetworkItem, candidate: &WifiNetworkItem) -> bool {
    if candidate.is_connected != existing.is_connected {
        return candidate.is_connected;
    }
    if candidate.has_profile != existing.has_profile {
        return candidate.has_profile;
    }
    candidate.signal_quality > existing.signal_quality
}

fn sort_networks(items: &mut [WifiNetworkItem]) {
    items.sort_by(|a, b| {
        b.signal_quality.cmp(&a.signal_quality).then_with(|| {
            a.ssid
                .to_ascii_lowercase()
                .cmp(&b.ssid.to_ascii_lowercase())
        })
    });
}

fn merge_networks_and_profiles(
    raw_networks: Vec<WifiNetworkItem>,
    saved_profile_names: Vec<String>,
) -> (
    Option<WifiNetworkItem>,
    Vec<WifiNetworkItem>,
    Vec<WifiNetworkItem>,
    Vec<WifiSavedProfile>,
) {
    let mut dedup: HashMap<String, WifiNetworkItem> = HashMap::new();
    for item in raw_networks {
        if item.ssid.trim().is_empty() {
            continue;
        }
        match dedup.get(&item.ssid) {
            Some(existing) => {
                if should_replace_network(existing, &item) {
                    let mut next = item;
                    if next.profile_name.is_empty() && !existing.profile_name.is_empty() {
                        next.profile_name = existing.profile_name.clone();
                        next.has_profile = true;
                    }
                    dedup.insert(next.ssid.clone(), next);
                } else if existing.profile_name.is_empty() && !item.profile_name.is_empty() {
                    if let Some(entry) = dedup.get_mut(&item.ssid) {
                        entry.profile_name = item.profile_name;
                        entry.has_profile = true;
                    }
                }
            }
            None => {
                dedup.insert(item.ssid.clone(), item);
            }
        }
    }

    let mut connected: Option<WifiNetworkItem> = None;
    let mut saved_in_range: Vec<WifiNetworkItem> = Vec::new();
    let mut available: Vec<WifiNetworkItem> = Vec::new();
    let mut in_range_profiles: HashSet<String> = HashSet::new();

    for item in dedup.into_values() {
        if item.has_profile && !item.profile_name.is_empty() {
            in_range_profiles.insert(item.profile_name.to_ascii_lowercase());
        }
        if item.is_connected {
            if connected.is_none() {
                connected = Some(item);
            } else if item.has_profile {
                saved_in_range.push(item);
            } else {
                available.push(item);
            }
        } else if item.has_profile {
            saved_in_range.push(item);
        } else {
            available.push(item);
        }
    }

    sort_networks(&mut saved_in_range);
    sort_networks(&mut available);

    let mut seen_out: HashSet<String> = HashSet::new();
    let mut saved_out_of_range: Vec<WifiSavedProfile> = Vec::new();
    for name in saved_profile_names {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        if in_range_profiles.contains(&lower) || !seen_out.insert(lower) {
            continue;
        }
        saved_out_of_range.push(WifiSavedProfile {
            name: trimmed.to_string(),
            in_range: false,
            is_connected: false,
        });
    }
    saved_out_of_range.sort_by_key(|a| a.name.to_ascii_lowercase());

    (connected, saved_in_range, available, saved_out_of_range)
}

fn format_wlan_error(code: u32, action: &str) -> (bool, String) {
    if code == ERROR_ACCESS_DENIED {
        return (
            true,
            "Windows richiede il permesso Posizione per le app desktop per gestire le reti Wi-Fi."
                .to_string(),
        );
    }
    let msg = match code {
        1168 => format!("{action}: profilo o rete non trovata."),
        1206 => format!("{action}: formato profilo non accettato dal driver Wi-Fi."),
        160 => format!("{action}: parametri non validi (codice 160)."),
        5023 => format!("{action}: interfaccia Wi-Fi non pronta o disattivata."),
        _ => format!("{action} non riuscito (codice Windows {code})."),
    };
    (false, msg)
}

fn emit_wifi_payload(app: &AppHandle, state: &WifiManagerState) -> WifiManagerPayload {
    let snap = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("wifi:networks-update", &snap);
    snap
}

#[cfg(windows)]
mod win {
    use super::{
        build_wlan_profile_xml, classify_phy_label, classify_wifi_security, format_wlan_error,
        merge_networks_and_profiles, normalize_ssid_hex, ssid_bytes_to_string, ssid_to_upper_hex,
        WifiConnectInput, WifiManagerPayload, WifiNetworkItem, WlanProfileSpec,
        ERROR_ACCESS_DENIED,
    };
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::ptr;
    use std::sync::OnceLock;
    use std::time::Duration;

    const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
    const WLAN_AVAILABLE_NETWORK_CONNECTED: u32 = 0x0000_0001;
    const WLAN_AVAILABLE_NETWORK_HAS_PROFILE: u32 = 0x0000_0002;
    const WLAN_CONNECTION_MODE_PROFILE: u32 = 0;
    const WLAN_INTERFACE_STATE_CONNECTED: u32 = 1;
    const WLAN_PROFILE_ALL_USERS: u32 = 0;
    const WLAN_CLIENT_VERSION_VISTA: u32 = 2;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct WlanGuid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Dot11Ssid {
        u_ssid_length: u32,
        uc_ssid: [u8; 32],
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct WlanInterfaceInfo {
        interface_guid: WlanGuid,
        str_interface_description: [u16; 256],
        is_state: u32,
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct WlanInterfaceInfoListHeader {
        dw_number_of_items: u32,
        dw_index: u32,
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct WlanAvailableNetwork {
        str_profile_name: [u16; 256],
        dot11_ssid: Dot11Ssid,
        dot11_bss_type: u32,
        u_number_of_bssids: u32,
        b_network_connectable: i32,
        wlan_not_connectable_reason: u32,
        u_number_of_phy_types: u32,
        dot11_phy_types: [u32; 8],
        b_more_phy_types: i32,
        wlan_signal_quality: u32,
        b_security_enabled: i32,
        dot11_default_auth_algorithm: u32,
        dot11_default_cipher_algorithm: u32,
        dw_flags: u32,
        dw_reserved: u32,
    }

    #[allow(dead_code)]
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct WlanProfileInfo {
        str_profile_name: [u16; 256],
        dw_flags: u32,
    }

    #[allow(dead_code)]
    #[repr(C)]
    struct WlanConnectionParameters {
        wlan_connection_mode: u32,
        str_profile: *const u16,
        p_dot11_ssid: *const Dot11Ssid,
        p_desired_bssid_list: *const c_void,
        dot11_bss_type: u32,
        dw_flags: u32,
    }

    type FnWlanOpenHandle = unsafe extern "system" fn(
        dw_client_version: u32,
        p_reserved: *mut c_void,
        pdw_negotiated_version: *mut u32,
        ph_client_handle: *mut *mut c_void,
    ) -> u32;
    type FnWlanCloseHandle =
        unsafe extern "system" fn(h_client_handle: *mut c_void, p_reserved: *mut c_void) -> u32;
    type FnWlanFreeMemory = unsafe extern "system" fn(p_memory: *mut c_void);
    type FnWlanEnumInterfaces = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_reserved: *mut c_void,
        pp_interface_list: *mut *mut WlanInterfaceInfoListHeader,
    ) -> u32;
    type FnWlanScan = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        p_dot11_ssid: *const Dot11Ssid,
        p_ie_data: *const c_void,
        p_reserved: *mut c_void,
    ) -> u32;
    type FnWlanGetAvailableNetworkList = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        dw_flags: u32,
        p_reserved: *mut c_void,
        pp_available_network_list: *mut *mut WlanInterfaceInfoListHeader,
    ) -> u32;
    type FnWlanGetProfileList = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        p_reserved: *mut c_void,
        pp_profile_list: *mut *mut WlanInterfaceInfoListHeader,
    ) -> u32;
    type FnWlanSetProfile = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        dw_flags: u32,
        str_profile_xml: *const u16,
        str_all_user_profile_security: *const u16,
        b_overwrite: i32,
        p_reserved: *mut c_void,
        pdw_reason_code: *mut u32,
    ) -> u32;
    type FnWlanConnect = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        p_connection_parameters: *const WlanConnectionParameters,
        p_reserved: *mut c_void,
    ) -> u32;
    type FnWlanDisconnect = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        p_reserved: *mut c_void,
    ) -> u32;
    type FnWlanDeleteProfile = unsafe extern "system" fn(
        h_client_handle: *mut c_void,
        p_interface_guid: *const WlanGuid,
        str_profile_name: *const u16,
        p_reserved: *mut c_void,
    ) -> u32;

    struct WlanApi {
        open_handle: FnWlanOpenHandle,
        close_handle: FnWlanCloseHandle,
        free_memory: FnWlanFreeMemory,
        enum_interfaces: FnWlanEnumInterfaces,
        scan: FnWlanScan,
        get_available_network_list: FnWlanGetAvailableNetworkList,
        get_profile_list: FnWlanGetProfileList,
        set_profile: FnWlanSetProfile,
        connect: FnWlanConnect,
        disconnect: FnWlanDisconnect,
        delete_profile: FnWlanDeleteProfile,
    }

    static WLAN_API: OnceLock<Option<WlanApi>> = OnceLock::new();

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

    fn wlan_api() -> Option<&'static WlanApi> {
        WLAN_API
            .get_or_init(|| unsafe {
                let dll_name: Vec<u16> = "wlanapi.dll"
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
                let open_p = load_sym(module, b"WlanOpenHandle\0")?;
                let close_p = load_sym(module, b"WlanCloseHandle\0")?;
                let free_p = load_sym(module, b"WlanFreeMemory\0")?;
                let enum_p = load_sym(module, b"WlanEnumInterfaces\0")?;
                let scan_p = load_sym(module, b"WlanScan\0")?;
                let list_p = load_sym(module, b"WlanGetAvailableNetworkList\0")?;
                let prof_p = load_sym(module, b"WlanGetProfileList\0")?;
                let setp_p = load_sym(module, b"WlanSetProfile\0")?;
                let conn_p = load_sym(module, b"WlanConnect\0")?;
                let disc_p = load_sym(module, b"WlanDisconnect\0")?;
                let delp_p = load_sym(module, b"WlanDeleteProfile\0")?;

                Some(WlanApi {
                    open_handle: std::mem::transmute::<*const c_void, FnWlanOpenHandle>(open_p),
                    close_handle: std::mem::transmute::<*const c_void, FnWlanCloseHandle>(close_p),
                    free_memory: std::mem::transmute::<*const c_void, FnWlanFreeMemory>(free_p),
                    enum_interfaces: std::mem::transmute::<*const c_void, FnWlanEnumInterfaces>(
                        enum_p,
                    ),
                    scan: std::mem::transmute::<*const c_void, FnWlanScan>(scan_p),
                    get_available_network_list: std::mem::transmute::<
                        *const c_void,
                        FnWlanGetAvailableNetworkList,
                    >(list_p),
                    get_profile_list: std::mem::transmute::<*const c_void, FnWlanGetProfileList>(
                        prof_p,
                    ),
                    set_profile: std::mem::transmute::<*const c_void, FnWlanSetProfile>(setp_p),
                    connect: std::mem::transmute::<*const c_void, FnWlanConnect>(conn_p),
                    disconnect: std::mem::transmute::<*const c_void, FnWlanDisconnect>(disc_p),
                    delete_profile: std::mem::transmute::<*const c_void, FnWlanDeleteProfile>(
                        delp_p,
                    ),
                })
            })
            .as_ref()
    }

    struct WlanClientGuard {
        api: &'static WlanApi,
        handle: *mut c_void,
    }

    impl WlanClientGuard {
        fn open() -> Result<Self, (bool, String)> {
            let Some(api) = wlan_api() else {
                return Err((
                    false,
                    "Libreria Wi-Fi (wlanapi.dll) non disponibile.".into(),
                ));
            };
            let mut negotiated: u32 = 0;
            let mut handle: *mut c_void = ptr::null_mut();
            let rc = unsafe {
                (api.open_handle)(
                    WLAN_CLIENT_VERSION_VISTA,
                    ptr::null_mut(),
                    &mut negotiated,
                    &mut handle,
                )
            };
            if rc != 0 || handle.is_null() {
                return Err(format_wlan_error(rc, "Apertura WLAN"));
            }
            Ok(Self { api, handle })
        }
    }

    impl Drop for WlanClientGuard {
        fn drop(&mut self) {
            if !self.handle.is_null() {
                unsafe {
                    let _ = (self.api.close_handle)(self.handle, ptr::null_mut());
                }
            }
        }
    }

    struct WlanMemGuard {
        api: &'static WlanApi,
        ptr: *mut c_void,
    }

    impl Drop for WlanMemGuard {
        fn drop(&mut self) {
            if !self.ptr.is_null() {
                unsafe { (self.api.free_memory)(self.ptr) };
            }
        }
    }

    fn utf16_z_to_string(buf: &[u16]) -> String {
        let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        String::from_utf16_lossy(&buf[..len]).trim().to_string()
    }

    fn to_wide_null(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn pick_primary_interface(
        client: &WlanClientGuard,
    ) -> Result<Option<(WlanGuid, String)>, (bool, String)> {
        let mut raw_list: *mut WlanInterfaceInfoListHeader = ptr::null_mut();
        let rc =
            unsafe { (client.api.enum_interfaces)(client.handle, ptr::null_mut(), &mut raw_list) };
        if rc != 0 {
            return Err(format_wlan_error(rc, "Ricerca adattatore Wi-Fi"));
        }
        if raw_list.is_null() {
            return Ok(None);
        }
        let _mem = WlanMemGuard {
            api: client.api,
            ptr: raw_list.cast::<c_void>(),
        };

        let count = unsafe { (*raw_list).dw_number_of_items } as usize;
        if count == 0 {
            return Ok(None);
        }
        let items_ptr = unsafe {
            raw_list
                .cast::<u8>()
                .add(size_of::<WlanInterfaceInfoListHeader>())
                .cast::<WlanInterfaceInfo>()
        };
        let slice = unsafe { std::slice::from_raw_parts(items_ptr, count) };
        let chosen = slice
            .iter()
            .find(|info| info.is_state == WLAN_INTERFACE_STATE_CONNECTED)
            .unwrap_or(&slice[0]);
        let desc = utf16_z_to_string(&chosen.str_interface_description);
        Ok(Some((chosen.interface_guid, desc)))
    }

    fn read_saved_profiles(client: &WlanClientGuard, guid: &WlanGuid) -> Vec<String> {
        let mut raw_list: *mut WlanInterfaceInfoListHeader = ptr::null_mut();
        let rc = unsafe {
            (client.api.get_profile_list)(client.handle, guid, ptr::null_mut(), &mut raw_list)
        };
        if rc != 0 || raw_list.is_null() {
            return Vec::new();
        }
        let _mem = WlanMemGuard {
            api: client.api,
            ptr: raw_list.cast::<c_void>(),
        };

        let count = unsafe { (*raw_list).dw_number_of_items } as usize;
        if count == 0 {
            return Vec::new();
        }
        let items_ptr = unsafe {
            raw_list
                .cast::<u8>()
                .add(size_of::<WlanInterfaceInfoListHeader>())
                .cast::<WlanProfileInfo>()
        };
        let slice = unsafe { std::slice::from_raw_parts(items_ptr, count) };
        slice
            .iter()
            .map(|p| utf16_z_to_string(&p.str_profile_name))
            .filter(|s| !s.is_empty())
            .collect()
    }

    fn read_available_networks(
        client: &WlanClientGuard,
        guid: &WlanGuid,
    ) -> Result<Vec<WifiNetworkItem>, (bool, String)> {
        let mut raw_list: *mut WlanInterfaceInfoListHeader = ptr::null_mut();
        let rc = unsafe {
            (client.api.get_available_network_list)(
                client.handle,
                guid,
                0,
                ptr::null_mut(),
                &mut raw_list,
            )
        };
        if rc != 0 {
            return Err(format_wlan_error(rc, "Lettura reti Wi-Fi"));
        }
        if raw_list.is_null() {
            return Ok(Vec::new());
        }
        let _mem = WlanMemGuard {
            api: client.api,
            ptr: raw_list.cast::<c_void>(),
        };

        let count = unsafe { (*raw_list).dw_number_of_items } as usize;
        if count == 0 {
            return Ok(Vec::new());
        }
        let items_ptr = unsafe {
            raw_list
                .cast::<u8>()
                .add(size_of::<WlanInterfaceInfoListHeader>())
                .cast::<WlanAvailableNetwork>()
        };
        let slice = unsafe { std::slice::from_raw_parts(items_ptr, count) };
        let mut out = Vec::with_capacity(count);
        for net in slice {
            let ssid_len = (net.dot11_ssid.u_ssid_length as usize).min(32);
            let ssid_bytes = &net.dot11_ssid.uc_ssid[..ssid_len];
            let ssid = ssid_bytes_to_string(ssid_bytes);
            if ssid.trim().is_empty() {
                continue;
            }
            let ssid_hex = ssid_to_upper_hex(ssid_bytes);
            let profile_name = utf16_z_to_string(&net.str_profile_name);
            let has_profile = (net.dw_flags & WLAN_AVAILABLE_NETWORK_HAS_PROFILE) != 0
                || !profile_name.is_empty();
            let is_connected = (net.dw_flags & WLAN_AVAILABLE_NETWORK_CONNECTED) != 0;
            let is_secured = net.b_security_enabled != 0;
            let (sec_kind, sec_label, req_pwd, needs_win) = classify_wifi_security(
                is_secured,
                net.dot11_default_auth_algorithm,
                net.dot11_default_cipher_algorithm,
            );
            let phy_count = (net.u_number_of_phy_types as usize).min(8);
            let phy_label =
                classify_phy_label(&net.dot11_phy_types[..phy_count]).map(str::to_string);
            let sig = u8::try_from(net.wlan_signal_quality.min(100)).unwrap_or(100);

            out.push(WifiNetworkItem {
                ssid,
                ssid_hex,
                profile_name,
                signal_quality: sig,
                is_connected,
                has_profile,
                is_secured,
                security_kind: sec_kind.to_string(),
                security_label: sec_label.to_string(),
                phy_label,
                auth_algo: net.dot11_default_auth_algorithm,
                cipher_algo: net.dot11_default_cipher_algorithm,
                bss_type: if net.dot11_bss_type == 0 {
                    1
                } else {
                    net.dot11_bss_type
                },
                connectable: net.b_network_connectable != 0,
                requires_password: req_pwd && !has_profile,
                needs_windows_settings: needs_win && !has_profile,
            });
        }
        Ok(out)
    }

    pub fn scan_and_list(trigger_scan: bool) -> WifiManagerPayload {
        let client = match WlanClientGuard::open() {
            Ok(c) => c,
            Err((loc_denied, msg)) => {
                return WifiManagerPayload {
                    location_denied: loc_denied,
                    last_error: Some(msg),
                    ..Default::default()
                };
            }
        };

        let (guid, adapter_name) = match pick_primary_interface(&client) {
            Ok(Some(pair)) => pair,
            Ok(None) => {
                return WifiManagerPayload {
                    adapter_available: false,
                    last_error: Some("Nessun adattatore Wi-Fi rilevato sul PC.".into()),
                    ..Default::default()
                };
            }
            Err((loc_denied, msg)) => {
                return WifiManagerPayload {
                    location_denied: loc_denied,
                    last_error: Some(msg),
                    ..Default::default()
                };
            }
        };

        let mut scan_denied = false;
        let mut scan_err: Option<String> = None;
        if trigger_scan {
            let scan_rc = unsafe {
                (client.api.scan)(
                    client.handle,
                    &guid,
                    ptr::null(),
                    ptr::null(),
                    ptr::null_mut(),
                )
            };
            if scan_rc == ERROR_ACCESS_DENIED {
                scan_denied = true;
                scan_err = Some(format_wlan_error(scan_rc, "Scansione Wi-Fi").1);
            } else if scan_rc == 0 {
                std::thread::sleep(Duration::from_millis(1_500));
            }
        }

        let saved_names = read_saved_profiles(&client, &guid);
        match read_available_networks(&client, &guid) {
            Ok(raw_nets) => {
                let (connected, saved_in_range, available, saved_out_of_range) =
                    merge_networks_and_profiles(raw_nets, saved_names);
                WifiManagerPayload {
                    adapter_available: true,
                    adapter_name: Some(adapter_name),
                    scanning: false,
                    connected,
                    saved_in_range,
                    available,
                    saved_out_of_range,
                    location_denied: scan_denied,
                    last_error: scan_err,
                    last_notice: None,
                }
            }
            Err((loc_denied, msg)) => {
                let (_, _, _, saved_out) = merge_networks_and_profiles(Vec::new(), saved_names);
                WifiManagerPayload {
                    adapter_available: true,
                    adapter_name: Some(adapter_name),
                    scanning: false,
                    saved_out_of_range: saved_out,
                    location_denied: loc_denied || scan_denied,
                    last_error: Some(msg),
                    ..Default::default()
                }
            }
        }
    }

    pub fn connect_network(input: &WifiConnectInput) -> Result<WifiManagerPayload, (bool, String)> {
        let client = WlanClientGuard::open()?;
        let Some((guid, _)) = pick_primary_interface(&client)? else {
            return Err((false, "Nessun adattatore Wi-Fi rilevato sul PC.".into()));
        };

        let target_profile = if input.has_profile {
            let p = input
                .profile_name
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(input.ssid.as_str());
            p.to_string()
        } else {
            let prof_name = input
                .profile_name
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(input.ssid.as_str())
                .to_string();
            let ssid_hex = normalize_ssid_hex(input.ssid_hex.as_deref(), &input.ssid);
            let spec = WlanProfileSpec {
                ssid_hex: &ssid_hex,
                ssid_display: &input.ssid,
                profile_name: &prof_name,
                security_kind: &input.security_kind,
                auth_algo: input.auth_algo,
                cipher_algo: input.cipher_algo,
                password: input.password.as_deref(),
                auto_connect: input.auto_connect.unwrap_or(true),
            };
            let xml = build_wlan_profile_xml(&spec).map_err(|m| (false, m))?;
            let xml_wide = to_wide_null(&xml);
            let mut reason_code: u32 = 0;
            let set_rc = unsafe {
                (client.api.set_profile)(
                    client.handle,
                    &guid,
                    WLAN_PROFILE_ALL_USERS,
                    xml_wide.as_ptr(),
                    ptr::null(),
                    1,
                    ptr::null_mut(),
                    &mut reason_code,
                )
            };
            if set_rc != 0 {
                let (denied, mut msg) = format_wlan_error(set_rc, "Salvataggio profilo Wi-Fi");
                if reason_code != 0 && !denied {
                    msg = format!("{msg} [motivo {reason_code}]");
                }
                return Err((denied, msg));
            }
            prof_name
        };

        let prof_wide = to_wide_null(&target_profile);
        let bss_type = if input.bss_type == 0 {
            1
        } else {
            input.bss_type
        };
        let params = WlanConnectionParameters {
            wlan_connection_mode: WLAN_CONNECTION_MODE_PROFILE,
            str_profile: prof_wide.as_ptr(),
            p_dot11_ssid: ptr::null(),
            p_desired_bssid_list: ptr::null(),
            dot11_bss_type: bss_type,
            dw_flags: 0,
        };
        let conn_rc =
            unsafe { (client.api.connect)(client.handle, &guid, &params, ptr::null_mut()) };
        if conn_rc != 0 {
            return Err(format_wlan_error(conn_rc, "Connessione Wi-Fi"));
        }

        // Attende brevemente la negoziazione DHCP/auth di WLAN AutoConfig
        let mut latest = scan_and_list(false);
        for _ in 0..4 {
            if latest
                .connected
                .as_ref()
                .map(|c| c.ssid == input.ssid)
                .unwrap_or(false)
            {
                latest.last_notice = Some(format!("Connesso a {}.", input.ssid));
                return Ok(latest);
            }
            std::thread::sleep(Duration::from_millis(650));
            latest = scan_and_list(false);
        }
        latest.last_notice = Some(format!("Richiesta connessione inviata a {}.", input.ssid));
        Ok(latest)
    }

    pub fn disconnect_current() -> Result<WifiManagerPayload, (bool, String)> {
        let client = WlanClientGuard::open()?;
        let Some((guid, _)) = pick_primary_interface(&client)? else {
            return Err((false, "Nessun adattatore Wi-Fi rilevato sul PC.".into()));
        };
        let rc = unsafe { (client.api.disconnect)(client.handle, &guid, ptr::null_mut()) };
        if rc != 0 {
            return Err(format_wlan_error(rc, "Disconnessione Wi-Fi"));
        }
        std::thread::sleep(Duration::from_millis(450));
        let mut next = scan_and_list(false);
        next.last_notice = Some("Rete Wi-Fi disconnessa.".into());
        Ok(next)
    }

    pub fn forget_profile(profile_name: &str) -> Result<WifiManagerPayload, (bool, String)> {
        let trimmed = profile_name.trim();
        if trimmed.is_empty() {
            return Err((false, "Nome profilo Wi-Fi vuoto.".into()));
        }
        let client = WlanClientGuard::open()?;
        let Some((guid, _)) = pick_primary_interface(&client)? else {
            return Err((false, "Nessun adattatore Wi-Fi rilevato sul PC.".into()));
        };
        let wide = to_wide_null(trimmed);
        let rc = unsafe {
            (client.api.delete_profile)(client.handle, &guid, wide.as_ptr(), ptr::null_mut())
        };
        if rc != 0 {
            return Err(format_wlan_error(rc, "Rimozione profilo Wi-Fi"));
        }
        std::thread::sleep(Duration::from_millis(250));
        let mut next = scan_and_list(false);
        next.last_notice = Some(format!("Rete \"{trimmed}\" dimenticata."));
        Ok(next)
    }
}

#[cfg(not(windows))]
mod win {
    use super::{WifiConnectInput, WifiManagerPayload};

    pub fn scan_and_list(_trigger_scan: bool) -> WifiManagerPayload {
        WifiManagerPayload {
            last_error: Some("Wi-Fi disponibile solo su Windows.".into()),
            ..Default::default()
        }
    }

    pub fn connect_network(
        _input: &WifiConnectInput,
    ) -> Result<WifiManagerPayload, (bool, String)> {
        Err((false, "Wi-Fi disponibile solo su Windows.".into()))
    }

    pub fn disconnect_current() -> Result<WifiManagerPayload, (bool, String)> {
        Err((false, "Wi-Fi disponibile solo su Windows.".into()))
    }

    pub fn forget_profile(_profile_name: &str) -> Result<WifiManagerPayload, (bool, String)> {
        Err((false, "Wi-Fi disponibile solo su Windows.".into()))
    }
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
        let next = win::scan_and_list(do_scan);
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
    let res = tokio::task::spawn_blocking(move || win::connect_network(&input))
        .await
        .map_err(|e| format!("Errore connessione Wi-Fi: {e}"))?;
    apply_wifi_command_result(&app, res)
}

#[tauri::command]
pub async fn wifi_disconnect(app: AppHandle) -> Result<WifiManagerPayload, String> {
    let res = tokio::task::spawn_blocking(win::disconnect_current)
        .await
        .map_err(|e| format!("Errore disconnessione Wi-Fi: {e}"))?;
    apply_wifi_command_result(&app, res)
}

#[tauri::command]
pub async fn wifi_forget_profile(
    profile_name: String,
    app: AppHandle,
) -> Result<WifiManagerPayload, String> {
    let res = tokio::task::spawn_blocking(move || win::forget_profile(&profile_name))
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

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_net(
        ssid: &str,
        signal: u8,
        connected: bool,
        has_profile: bool,
        profile_name: &str,
    ) -> WifiNetworkItem {
        WifiNetworkItem {
            ssid: ssid.to_string(),
            ssid_hex: ssid_to_upper_hex(ssid.as_bytes()),
            profile_name: profile_name.to_string(),
            signal_quality: signal,
            is_connected: connected,
            has_profile,
            is_secured: true,
            security_kind: "wpa2".to_string(),
            security_label: "WPA2".to_string(),
            phy_label: Some("Wi-Fi 6".to_string()),
            auth_algo: DOT11_AUTH_ALGO_RSNA_PSK,
            cipher_algo: DOT11_CIPHER_ALGO_CCMP,
            bss_type: 1,
            connectable: true,
            requires_password: !has_profile,
            needs_windows_settings: false,
        }
    }

    #[test]
    fn encodes_ssid_hex_and_escapes_xml_characters() {
        assert_eq!(ssid_to_upper_hex(b"Casa"), "43617361");
        assert_eq!(normalize_ssid_hex(Some("43 61 73 61"), "X"), "43617361");
        assert_eq!(normalize_ssid_hex(None, "A&B"), "412642");
        assert_eq!(
            escape_xml("A&B<C>\"D\"'E'"),
            "A&amp;B&lt;C&gt;&quot;D&quot;&apos;E&apos;"
        );
    }

    #[test]
    fn classifies_wifi_security_and_phy_generations() {
        assert_eq!(
            classify_wifi_security(false, DOT11_AUTH_ALGO_80211_OPEN, 0),
            ("open", "Aperta", false, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_OWE, DOT11_CIPHER_ALGO_CCMP),
            ("owe", "Enhanced Open", false, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_WPA3_SAE, DOT11_CIPHER_ALGO_CCMP),
            ("wpa3", "WPA3", true, false)
        );
        assert_eq!(
            classify_wifi_security(true, DOT11_AUTH_ALGO_RSNA, DOT11_CIPHER_ALGO_CCMP),
            ("enterprise", "802.1X", false, true)
        );
        assert_eq!(classify_phy_label(&[7, 10, 8]), Some("Wi-Fi 6"));
        assert_eq!(classify_phy_label(&[8, 11]), Some("Wi-Fi 7"));
        assert_eq!(classify_phy_label(&[4, 6]), None);
    }

    #[test]
    fn validates_passwords_and_generates_escaped_profile_xml() {
        assert!(validate_wifi_password("wpa2", "short").is_err());
        assert_eq!(validate_wifi_password("wpa2", "supersecret"), Ok(false));
        let hex64 = "a".repeat(64);
        assert_eq!(validate_wifi_password("wpa2", &hex64), Ok(true));
        assert!(validate_wifi_password("wep", "123").is_err());
        assert_eq!(validate_wifi_password("wep", "12345"), Ok(false));

        let open_spec = WlanProfileSpec {
            ssid_hex: "436166C3A9",
            ssid_display: "Cafe&Bar",
            profile_name: "Cafe&Bar",
            security_kind: "open",
            auth_algo: DOT11_AUTH_ALGO_80211_OPEN,
            cipher_algo: DOT11_CIPHER_ALGO_NONE,
            password: None,
            auto_connect: false,
        };
        let open_xml = build_wlan_profile_xml(&open_spec).unwrap();
        assert!(open_xml.contains("<name>Cafe&amp;Bar</name>"));
        assert!(open_xml.contains("<authentication>open</authentication>"));
        assert!(open_xml.contains("<connectionMode>manual</connectionMode>"));
        assert!(!open_xml.contains("<sharedKey>"));

        let wpa3_spec = WlanProfileSpec {
            ssid_hex: "486F6D65",
            ssid_display: "Home",
            profile_name: "Home",
            security_kind: "wpa3",
            auth_algo: DOT11_AUTH_ALGO_WPA3_SAE,
            cipher_algo: DOT11_CIPHER_ALGO_CCMP,
            password: Some("P@ss<word>1"),
            auto_connect: true,
        };
        let wpa3_xml = build_wlan_profile_xml(&wpa3_spec).unwrap();
        assert!(wpa3_xml.contains("<authentication>WPA3SAE</authentication>"));
        assert!(wpa3_xml.contains("<keyMaterial>P@ss&lt;word&gt;1</keyMaterial>"));
    }

    #[test]
    fn merges_and_sorts_connected_saved_available_and_out_of_range_profiles() {
        let raw = vec![
            sample_net("Office", 62, false, false, ""),
            sample_net("Office", 88, false, true, "Office"),
            sample_net("Home-5G", 76, true, true, "Home-5G"),
            sample_net("Cafe", 40, false, false, ""),
            sample_net("Neighbor", 91, false, false, ""),
        ];
        let saved = vec![
            "Home-5G".to_string(),
            "Office".to_string(),
            "Travel".to_string(),
        ];

        let (conn, in_range, avail, out_range) = merge_networks_and_profiles(raw, saved);
        assert_eq!(conn.as_ref().map(|n| n.ssid.as_str()), Some("Home-5G"));
        assert_eq!(in_range.len(), 1);
        assert_eq!(in_range[0].ssid, "Office");
        assert_eq!(in_range[0].signal_quality, 88);
        assert_eq!(avail.len(), 2);
        assert_eq!(avail[0].ssid, "Neighbor");
        assert_eq!(avail[1].ssid, "Cafe");
        assert_eq!(out_range.len(), 1);
        assert_eq!(out_range[0].name, "Travel");
    }

    #[test]
    fn maps_access_denied_to_location_permission_flag() {
        let (denied, msg) = format_wlan_error(ERROR_ACCESS_DENIED, "Scansione");
        assert!(denied);
        assert!(msg.contains("Posizione"));
        let (other_denied, _) = format_wlan_error(1168, "Profilo");
        assert!(!other_denied);
    }
}
