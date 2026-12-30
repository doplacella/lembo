#[cfg(windows)]
pub(super) use imp::{connect_network, disconnect_current, forget_profile, scan_and_list};
#[cfg(not(windows))]
pub(super) use stub::{connect_network, disconnect_current, forget_profile, scan_and_list};

#[cfg(windows)]
mod imp {
    use super::super::models::{
        WifiConnectInput, WifiManagerPayload, WifiNetworkItem, WlanProfileSpec, ERROR_ACCESS_DENIED,
    };
    use super::super::profile_xml::{
        build_wlan_profile_xml, classify_phy_label, classify_wifi_security, format_wlan_error,
        merge_networks_and_profiles, normalize_ssid_hex, ssid_bytes_to_string, ssid_to_upper_hex,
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
mod stub {
    use super::super::models::{WifiConnectInput, WifiManagerPayload};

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
