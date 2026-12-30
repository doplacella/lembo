#[cfg(windows)]
pub(super) use imp::{
    list_classic_bthprops_devices, remove_classic_device, set_classic_audio_connected,
};
#[cfg(not(windows))]
pub(super) use stub::set_classic_audio_connected;

#[cfg(windows)]
mod imp {
    use super::super::helpers::{
        classify_bluetooth_cod, format_mac_address, infer_device_kind_from_name,
        is_audio_service_uuid, parse_mac_address_hex,
    };
    use super::super::models::BluetoothManagedDevice;
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::ptr;
    use std::sync::OnceLock;
    use windows::Win32::Foundation::{CloseHandle, HANDLE};

    const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
    const BLUETOOTH_SERVICE_DISABLE: u32 = 0x00;
    const BLUETOOTH_SERVICE_ENABLE: u32 = 0x01;
    const MAX_SERVICES_ENUM: usize = 32;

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

    pub fn list_classic_bthprops_devices() -> Vec<BluetoothManagedDevice> {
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

    pub fn remove_classic_device(addr: u64) -> Option<u32> {
        let api = bth_props_api()?;
        Some(unsafe { (api.remove_device)(&addr) })
    }
}

#[cfg(not(windows))]
mod stub {
    pub fn set_classic_audio_connected(_address_hex: &str, _connect: bool) -> Result<(), String> {
        Err("Bluetooth disponibile solo su Windows.".to_string())
    }
}
