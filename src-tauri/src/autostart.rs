use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;
use std::sync::OnceLock;
use windows::core::{HSTRING, PCWSTR};
use windows::ApplicationModel::{Package, StartupTask, StartupTaskState};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};
use windows::Win32::System::Registry::{
    RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY,
    HKEY_CURRENT_USER, KEY_READ, KEY_WRITE, REG_SZ,
};

const RUN_KEY_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const APP_VALUE_NAME: &str = "WinDynamicIsland";
const MSIX_STARTUP_TASK_ID: &str = "LemboStartupTask";

static IS_PACKAGED_MSIX: OnceLock<bool> = OnceLock::new();

struct ComGuard(bool);

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.0 {
            unsafe {
                CoUninitialize();
            }
        }
    }
}

fn run_in_mta<T, F>(f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, String> + Send + 'static,
{
    std::thread::spawn(move || {
        let should_uninit = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).is_ok() };
        let _guard = ComGuard(should_uninit);
        f()
    })
    .join()
    .map_err(|_| "Thread WinRT interrotto durante la gestione di StartupTask.".to_string())?
}

fn is_packaged_msix() -> bool {
    *IS_PACKAGED_MSIX
        .get_or_init(|| run_in_mta(|| Ok(Package::Current().is_ok())).unwrap_or(false))
}

fn is_startup_task_enabled_state(state: StartupTaskState) -> bool {
    matches!(
        state,
        StartupTaskState::Enabled | StartupTaskState::EnabledByPolicy
    )
}

fn startup_task_enable_error(state: StartupTaskState) -> String {
    match state {
        StartupTaskState::DisabledByUser => concat!(
            "Avvio automatico disattivato dall'utente in ",
            "Impostazioni Windows -> App -> Avvio. Riattivalo lì."
        )
        .to_string(),
        StartupTaskState::DisabledByPolicy => {
            "Avvio automatico bloccato dai criteri di sistema di Windows.".to_string()
        }
        _ => "Impossibile attivare l'avvio automatico in Windows.".to_string(),
    }
}

fn is_msix_autostart_enabled() -> bool {
    run_in_mta(|| {
        let task_id = HSTRING::from(MSIX_STARTUP_TASK_ID);
        let task = StartupTask::GetAsync(&task_id)
            .map_err(|e| format!("StartupTask non disponibile: {e}"))?
            .get()
            .map_err(|e| format!("Errore lettura StartupTask: {e}"))?;
        let state = task
            .State()
            .map_err(|e| format!("Errore stato StartupTask: {e}"))?;
        Ok(is_startup_task_enabled_state(state))
    })
    .unwrap_or(false)
}

fn set_msix_autostart_enabled(enable: bool) -> Result<(), String> {
    run_in_mta(move || {
        let task_id = HSTRING::from(MSIX_STARTUP_TASK_ID);
        let task = StartupTask::GetAsync(&task_id)
            .map_err(|e| format!("StartupTask '{MSIX_STARTUP_TASK_ID}' non disponibile: {e}"))?
            .get()
            .map_err(|e| format!("Errore attesa StartupTask '{MSIX_STARTUP_TASK_ID}': {e}"))?;
        let current = task
            .State()
            .map_err(|e| format!("Impossibile leggere lo stato di avvio automatico: {e}"))?;

        if enable {
            match current {
                StartupTaskState::Enabled | StartupTaskState::EnabledByPolicy => Ok(()),
                StartupTaskState::Disabled => {
                    let next = task
                        .RequestEnableAsync()
                        .map_err(|e| format!("Impossibile attivare StartupTask: {e}"))?
                        .get()
                        .map_err(|e| format!("Errore attivazione StartupTask: {e}"))?;
                    if is_startup_task_enabled_state(next) {
                        Ok(())
                    } else {
                        Err(startup_task_enable_error(next))
                    }
                }
                other => Err(startup_task_enable_error(other)),
            }
        } else {
            match current {
                StartupTaskState::Enabled => task
                    .Disable()
                    .map_err(|e| format!("Impossibile disattivare StartupTask: {e}")),
                StartupTaskState::EnabledByPolicy => Err(
                    "Avvio automatico imposto dai criteri di sistema di Windows.".to_string(),
                ),
                _ => Ok(()),
            }
        }
    })
}

fn to_wide_null(s: &str) -> Vec<u16> {
    OsStr::new(s)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}

fn is_registry_autostart_enabled() -> bool {
    let subkey = to_wide_null(RUN_KEY_PATH);
    let value_name = to_wide_null(APP_VALUE_NAME);
    let mut hkey = HKEY::default();

    unsafe {
        if RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(subkey.as_ptr()),
            0,
            KEY_READ,
            &mut hkey,
        )
        .is_err()
        {
            return false;
        }

        let exists =
            RegQueryValueExW(hkey, PCWSTR(value_name.as_ptr()), None, None, None, None).is_ok();

        let _ = RegCloseKey(hkey);
        exists
    }
}

fn set_registry_autostart_enabled(enable: bool) -> Result<(), String> {
    let subkey = to_wide_null(RUN_KEY_PATH);
    let value_name = to_wide_null(APP_VALUE_NAME);
    let mut hkey = HKEY::default();

    unsafe {
        RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(subkey.as_ptr()),
            0,
            KEY_WRITE,
            &mut hkey,
        )
        .ok()
        .map_err(|e| format!("Impossibile aprire chiave Registro Run: {e:?}"))?;

        let result = if enable {
            let exe_path = std::env::current_exe()
                .map_err(|e| format!("Percorso eseguibile non trovato: {e}"))?;
            let quoted_cmd = format!("\"{}\"", exe_path.display());
            let wide_cmd = to_wide_null(&quoted_cmd);
            let byte_slice = std::slice::from_raw_parts(
                wide_cmd.as_ptr() as *const u8,
                wide_cmd.len() * std::mem::size_of::<u16>(),
            );

            RegSetValueExW(
                hkey,
                PCWSTR(value_name.as_ptr()),
                0,
                REG_SZ,
                Some(byte_slice),
            )
            .ok()
            .map_err(|e| format!("Errore scrittura valore Registro: {e:?}"))
        } else {
            match RegDeleteValueW(hkey, PCWSTR(value_name.as_ptr())).ok() {
                Ok(_) => Ok(()),
                Err(e) if e.code().0 == 0x80070002u32 as i32 => Ok(()),
                Err(e) => Err(format!("Errore rimozione valore Registro: {e:?}")),
            }
        };

        let _ = RegCloseKey(hkey);
        result
    }
}

pub fn is_autostart_enabled() -> bool {
    if is_packaged_msix() {
        is_msix_autostart_enabled()
    } else {
        is_registry_autostart_enabled()
    }
}

pub fn set_autostart_enabled(enable: bool) -> Result<(), String> {
    if is_packaged_msix() {
        set_msix_autostart_enabled(enable)
    } else {
        set_registry_autostart_enabled(enable)
    }
}

#[cfg(test)]
mod tests {
    use super::{is_startup_task_enabled_state, startup_task_enable_error};
    use windows::ApplicationModel::StartupTaskState;

    #[test]
    fn maps_startup_task_enabled_states() {
        assert!(is_startup_task_enabled_state(StartupTaskState::Enabled));
        assert!(is_startup_task_enabled_state(
            StartupTaskState::EnabledByPolicy
        ));
        assert!(!is_startup_task_enabled_state(StartupTaskState::Disabled));
        assert!(!is_startup_task_enabled_state(
            StartupTaskState::DisabledByUser
        ));
        assert!(!is_startup_task_enabled_state(
            StartupTaskState::DisabledByPolicy
        ));
    }

    #[test]
    fn formats_startup_task_enable_errors_clearly() {
        assert!(startup_task_enable_error(StartupTaskState::DisabledByUser)
            .contains("Impostazioni Windows"));
        assert!(
            startup_task_enable_error(StartupTaskState::DisabledByPolicy)
                .contains("criteri di sistema")
        );
    }
}
