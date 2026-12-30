use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct EnergySaverThresholdPayload {
    threshold_percent: u8,
    from_os: bool,
}

fn clamp_energy_saver_threshold(raw: u32) -> u8 {
    u8::try_from(raw.min(100)).unwrap_or(100)
}

#[cfg(windows)]
fn read_windows_energy_saver_threshold() -> Option<u8> {
    use std::ffi::c_void;
    use std::ptr;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct PowerGuid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    // SUB_ENERGYSAVER ({DE830923-A562-41AF-A086-E3A2C6BAD2DA})
    const SUB_ENERGYSAVER: PowerGuid = PowerGuid {
        data1: 0xDE83_0923,
        data2: 0xA562,
        data3: 0x41AF,
        data4: [0xA0, 0x86, 0xE3, 0xA2, 0xC6, 0xBA, 0xD2, 0xDA],
    };
    // ESBATTTHRESHOLD ({E69653CA-CF7F-4F05-AA73-CB833FA90AD4})
    const ESBATTTHRESHOLD: PowerGuid = PowerGuid {
        data1: 0xE696_53CA,
        data2: 0xCF7F,
        data3: 0x4F05,
        data4: [0xAA, 0x73, 0xCB, 0x83, 0x3F, 0xA9, 0x0A, 0xD4],
    };

    #[link(name = "powrprof")]
    extern "system" {
        fn PowerGetActiveScheme(
            user_root_power_key: *mut c_void,
            active_policy_guid: *mut *mut PowerGuid,
        ) -> u32;
        fn PowerReadDCValueIndex(
            root_power_key: *mut c_void,
            scheme_guid: *const PowerGuid,
            sub_group_of_power_settings_guid: *const PowerGuid,
            power_setting_guid: *const PowerGuid,
            dc_value_index: *mut u32,
        ) -> u32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(h_mem: *mut c_void) -> *mut c_void;
    }

    let mut scheme_ptr: *mut PowerGuid = ptr::null_mut();
    let active_rc = unsafe { PowerGetActiveScheme(ptr::null_mut(), &mut scheme_ptr) };
    if active_rc != 0 || scheme_ptr.is_null() {
        return None;
    }

    let mut raw_val: u32 = 0;
    let read_rc = unsafe {
        PowerReadDCValueIndex(
            ptr::null_mut(),
            scheme_ptr,
            &SUB_ENERGYSAVER,
            &ESBATTTHRESHOLD,
            &mut raw_val,
        )
    };
    unsafe {
        let _ = LocalFree(scheme_ptr.cast::<c_void>());
    }
    if read_rc != 0 {
        return None;
    }
    Some(clamp_energy_saver_threshold(raw_val))
}

#[cfg(not(windows))]
fn read_windows_energy_saver_threshold() -> Option<u8> {
    None
}

pub(crate) fn read_energy_saver_threshold_payload() -> EnergySaverThresholdPayload {
    match read_windows_energy_saver_threshold() {
        Some(threshold_percent) => EnergySaverThresholdPayload {
            threshold_percent,
            from_os: true,
        },
        None => EnergySaverThresholdPayload {
            threshold_percent: 20,
            from_os: false,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::clamp_energy_saver_threshold;

    #[test]
    fn clamps_energy_saver_threshold_values() {
        assert_eq!(clamp_energy_saver_threshold(0), 0);
        assert_eq!(clamp_energy_saver_threshold(30), 30);
        assert_eq!(clamp_energy_saver_threshold(100), 100);
        assert_eq!(clamp_energy_saver_threshold(250), 100);
    }
}
