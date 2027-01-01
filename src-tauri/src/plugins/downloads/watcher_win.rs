#[cfg(windows)]
pub(super) use imp::{open_path, resolve_downloads_folder, reveal_file, spawn_watcher};
#[cfg(not(windows))]
pub(super) use stub::{open_path, resolve_downloads_folder, reveal_file, spawn_watcher};

#[cfg(windows)]
mod imp {
    use super::super::models::{
        is_downloads_live_in_ultra, DownloadTracker, DownloadsStatePayload,
    };
    use super::super::rescan_downloads;
    use std::ffi::c_void;
    use std::path::{Path, PathBuf};
    use std::ptr;
    use std::sync::{Arc, Mutex};
    use std::time::Duration;
    use tauri::{AppHandle, Emitter};
    use windows::core::{w, HSTRING, PCWSTR};
    use windows::Win32::Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0};
    use windows::Win32::Storage::FileSystem::{
        CreateFileW, ReadDirectoryChangesW, FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OVERLAPPED,
        FILE_NOTIFY_CHANGE_FILE_NAME, FILE_NOTIFY_CHANGE_LAST_WRITE, FILE_NOTIFY_CHANGE_SIZE,
        FILE_SHARE_DELETE, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
    };
    use windows::Win32::System::Threading::{CreateEventW, ResetEvent, WaitForSingleObject};
    use windows::Win32::System::IO::{CancelIo, GetOverlappedResult, OVERLAPPED};
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    const FILE_LIST_DIRECTORY_ACCESS: u32 = 0x0001;
    const HRESULT_ERROR_IO_PENDING: i32 = 0x8007_03E5_u32 as i32;

    #[repr(C)]
    struct Guid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    const FOLDERID_DOWNLOADS: Guid = Guid {
        data1: 0x374D_E290,
        data2: 0x123F,
        data3: 0x4565,
        data4: [0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B],
    };

    #[link(name = "shell32")]
    extern "system" {
        fn SHGetKnownFolderPath(
            rfid: *const Guid,
            dw_flags: u32,
            h_token: *mut c_void,
            ppsz_path: *mut *mut u16,
        ) -> i32;
    }

    #[link(name = "ole32")]
    extern "system" {
        fn CoTaskMemFree(pv: *mut c_void);
    }

    pub fn resolve_downloads_folder() -> PathBuf {
        let mut raw_ptr: *mut u16 = ptr::null_mut();
        let hr =
            unsafe { SHGetKnownFolderPath(&FOLDERID_DOWNLOADS, 0, ptr::null_mut(), &mut raw_ptr) };
        if !raw_ptr.is_null() {
            let candidate = if hr == 0 {
                let mut len = 0usize;
                while len < 32_768 && unsafe { *raw_ptr.add(len) } != 0 {
                    len += 1;
                }
                let slice = unsafe { std::slice::from_raw_parts(raw_ptr, len) };
                Some(PathBuf::from(String::from_utf16_lossy(slice)))
            } else {
                None
            };
            unsafe {
                CoTaskMemFree(raw_ptr.cast::<c_void>());
            }
            if let Some(path) = candidate {
                if path.exists() && path.is_dir() {
                    return path;
                }
            }
        }

        if let Ok(userprofile) = std::env::var("USERPROFILE") {
            let fallback = Path::new(&userprofile).join("Downloads");
            if fallback.exists() && fallback.is_dir() {
                return fallback;
            }
        }

        std::env::temp_dir()
    }

    pub fn open_path(path: &str) {
        let wide = HSTRING::from(path);
        unsafe {
            ShellExecuteW(None, w!("open"), &wide, None, None, SW_SHOWNORMAL);
        }
    }

    pub fn reveal_file(path: &str) {
        let safe = path.replace('"', "");
        let params = HSTRING::from(format!("/select,\"{safe}\""));
        unsafe {
            ShellExecuteW(
                None,
                w!("open"),
                w!("explorer.exe"),
                &params,
                None,
                SW_SHOWNORMAL,
            );
        }
    }

    pub fn spawn_watcher(
        app: AppHandle,
        payload_arc: Arc<Mutex<DownloadsStatePayload>>,
        tracker_arc: Arc<Mutex<DownloadTracker>>,
    ) {
        std::thread::spawn(move || {
            let notify_filter = FILE_NOTIFY_CHANGE_FILE_NAME
                | FILE_NOTIFY_CHANGE_LAST_WRITE
                | FILE_NOTIFY_CHANGE_SIZE;

            let Ok(event) = (unsafe { CreateEventW(None, true, false, PCWSTR::null()) }) else {
                eprintln!("[Downloads] Impossibile creare evento Win32 per ReadDirectoryChangesW.");
                return;
            };

            let mut buffer = vec![0u8; 8192];
            let mut overlapped = OVERLAPPED::default();
            let mut watched_dir: Option<(String, HANDLE)> = None;
            let mut pending = false;
            let mut was_paused = false;

            let emit_rescan = |folder: &Path, emit_completions: bool| -> bool {
                let (updated, completed) =
                    rescan_downloads(folder, &tracker_arc, &payload_arc, emit_completions);
                if let Some(ref next) = updated {
                    let _ = app.emit("downloads:update", next);
                }
                for done in completed {
                    let _ = app.emit("downloads:completed", &done);
                }
                let guard = payload_arc
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                !guard.active.is_empty()
            };

            let arm_watch = |hdir: HANDLE, buf: &mut [u8], ov: &mut OVERLAPPED| -> bool {
                unsafe {
                    let _ = ResetEvent(event);
                    *ov = OVERLAPPED::default();
                    ov.hEvent = event;
                    match ReadDirectoryChangesW(
                        hdir,
                        buf.as_mut_ptr().cast::<c_void>(),
                        buf.len() as u32,
                        false,
                        notify_filter,
                        None,
                        Some(ov),
                        None,
                    ) {
                        Ok(()) => true,
                        Err(err) => err.code().0 == HRESULT_ERROR_IO_PENDING,
                    }
                }
            };

            let release_watch = |watched: &mut Option<(String, HANDLE)>,
                                 is_pending: &mut bool,
                                 ov: &mut OVERLAPPED| {
                if let Some((_, hdir)) = watched.take() {
                    unsafe {
                        if *is_pending {
                            let _ = CancelIo(hdir);
                            let mut dummy = 0u32;
                            let _ = GetOverlappedResult(hdir, &*ov, &mut dummy, true);
                            *is_pending = false;
                        }
                        let _ = ResetEvent(event);
                        let _ = CloseHandle(hdir);
                    }
                }
            };

            loop {
                let paused = crate::is_widgets_paused();
                let inactive = !crate::active_modules::is_module_active("downloads");
                if (paused && !is_downloads_live_in_ultra()) || (!paused && inactive) {
                    was_paused = true;
                    std::thread::sleep(Duration::from_millis(800));
                    continue;
                }

                let folder = resolve_downloads_folder();
                let folder_str = folder.to_string_lossy().to_string();

                if was_paused {
                    was_paused = false;
                    let _ = emit_rescan(&folder, false);
                }

                let needs_reopen = watched_dir
                    .as_ref()
                    .map(|(p, _)| p != &folder_str)
                    .unwrap_or(true);

                if needs_reopen {
                    release_watch(&mut watched_dir, &mut pending, &mut overlapped);
                    let wide = HSTRING::from(folder_str.as_str());
                    let open_res = unsafe {
                        CreateFileW(
                            &wide,
                            FILE_LIST_DIRECTORY_ACCESS,
                            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                            None,
                            OPEN_EXISTING,
                            FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OVERLAPPED,
                            HANDLE(ptr::null_mut()),
                        )
                    };
                    match open_res {
                        Ok(hdir) if !hdir.is_invalid() => {
                            if arm_watch(hdir, &mut buffer, &mut overlapped) {
                                watched_dir = Some((folder_str, hdir));
                                pending = true;
                                let _ = emit_rescan(&folder, false);
                            } else {
                                unsafe {
                                    let _ = CloseHandle(hdir);
                                }
                                std::thread::sleep(Duration::from_secs(4));
                                continue;
                            }
                        }
                        _ => {
                            std::thread::sleep(Duration::from_secs(4));
                            continue;
                        }
                    }
                }

                let has_active = {
                    let guard = payload_arc
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    !guard.active.is_empty()
                };
                let wait_ms = if has_active { 1_000 } else { 2_000 };

                if let Some(hdir) = watched_dir.as_ref().map(|(_, h)| *h) {
                    let wait = unsafe { WaitForSingleObject(event, wait_ms) };
                    if wait == WAIT_OBJECT_0 {
                        let mut bytes_transferred = 0u32;
                        unsafe {
                            let _ = GetOverlappedResult(
                                hdir,
                                &overlapped,
                                &mut bytes_transferred,
                                false,
                            );
                            let _ = ResetEvent(event);
                        }
                        pending = false;
                        let settle_ms = if has_active { 450 } else { 160 };
                        std::thread::sleep(Duration::from_millis(settle_ms));
                        let _ = emit_rescan(&folder, true);

                        if arm_watch(hdir, &mut buffer, &mut overlapped) {
                            pending = true;
                        } else {
                            release_watch(&mut watched_dir, &mut pending, &mut overlapped);
                        }
                    } else if has_active {
                        // Polling leggero ogni 1s solo mentre ci sono download attivi
                        let _ = emit_rescan(&folder, true);
                    }
                }
            }
        });
    }
}

#[cfg(not(windows))]
mod stub {
    use super::super::models::{DownloadTracker, DownloadsStatePayload};
    use std::path::PathBuf;
    use std::sync::{Arc, Mutex};
    use tauri::AppHandle;

    pub fn resolve_downloads_folder() -> PathBuf {
        std::env::temp_dir()
    }

    pub fn open_path(_path: &str) {}

    pub fn reveal_file(_path: &str) {}

    pub fn spawn_watcher(
        _app: AppHandle,
        _payload_arc: Arc<Mutex<DownloadsStatePayload>>,
        _tracker_arc: Arc<Mutex<DownloadTracker>>,
    ) {
    }
}
