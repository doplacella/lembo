#[cfg(windows)]
pub(super) use imp::lookup_chromium_totals;
#[cfg(not(windows))]
pub(super) use stub::lookup_chromium_totals;

#[cfg(windows)]
mod imp {
    use super::super::models::{ChromiumDownloadRow, PendingTotalLookup};
    use super::super::tracker::match_chromium_row;
    use std::collections::HashMap;
    use std::ffi::{c_char, c_void, CStr, CString};
    use std::fs;
    use std::io::{self, Read};
    use std::path::{Path, PathBuf};
    use std::ptr;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::OnceLock;
    use std::time::{Duration, SystemTime};

    const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
    const MAX_HISTORY_COPY_BYTES: u64 = 256 * 1024 * 1024;
    const MAX_WAL_COPY_BYTES: u64 = 64 * 1024 * 1024;
    const MAX_CHROMIUM_PROFILES: usize = 16;
    const COPY_RETRY_ATTEMPTS: usize = 3;
    const SQLITE_OK: i32 = 0;
    const SQLITE_ROW: i32 = 100;
    const SQLITE_OPEN_READONLY: i32 = 0x0000_0001;
    const SQLITE_OPEN_READWRITE: i32 = 0x0000_0002;

    static TEMP_COPY_SEQ: AtomicU64 = AtomicU64::new(0);
    static SQLITE_API: OnceLock<Option<SqliteApi>> = OnceLock::new();

    type SqliteOpenV2 = unsafe extern "C" fn(
        filename: *const c_char,
        pp_db: *mut *mut c_void,
        flags: i32,
        z_vfs: *const c_char,
    ) -> i32;
    type SqliteClose = unsafe extern "C" fn(db: *mut c_void) -> i32;
    type SqlitePrepareV2 = unsafe extern "C" fn(
        db: *mut c_void,
        z_sql: *const c_char,
        n_byte: i32,
        pp_stmt: *mut *mut c_void,
        pz_tail: *mut *const c_char,
    ) -> i32;
    type SqliteStep = unsafe extern "C" fn(stmt: *mut c_void) -> i32;
    type SqliteColumnInt64 = unsafe extern "C" fn(stmt: *mut c_void, i_col: i32) -> i64;
    type SqliteColumnText = unsafe extern "C" fn(stmt: *mut c_void, i_col: i32) -> *const u8;
    type SqliteFinalize = unsafe extern "C" fn(stmt: *mut c_void) -> i32;

    struct SqliteApi {
        open_v2: SqliteOpenV2,
        close: SqliteClose,
        prepare_v2: SqlitePrepareV2,
        step: SqliteStep,
        column_int64: SqliteColumnInt64,
        column_text: SqliteColumnText,
        finalize: SqliteFinalize,
    }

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

    fn sqlite_api() -> Option<&'static SqliteApi> {
        SQLITE_API
            .get_or_init(|| unsafe {
                let dll_name: Vec<u16> = "winsqlite3.dll"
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
                let open_p = load_sym(module, b"sqlite3_open_v2\0")?;
                let close_p = load_sym(module, b"sqlite3_close\0")?;
                let prep_p = load_sym(module, b"sqlite3_prepare_v2\0")?;
                let step_p = load_sym(module, b"sqlite3_step\0")?;
                let int_p = load_sym(module, b"sqlite3_column_int64\0")?;
                let txt_p = load_sym(module, b"sqlite3_column_text\0")?;
                let fin_p = load_sym(module, b"sqlite3_finalize\0")?;

                Some(SqliteApi {
                    open_v2: std::mem::transmute::<*const c_void, SqliteOpenV2>(open_p),
                    close: std::mem::transmute::<*const c_void, SqliteClose>(close_p),
                    prepare_v2: std::mem::transmute::<*const c_void, SqlitePrepareV2>(prep_p),
                    step: std::mem::transmute::<*const c_void, SqliteStep>(step_p),
                    column_int64: std::mem::transmute::<*const c_void, SqliteColumnInt64>(int_p),
                    column_text: std::mem::transmute::<*const c_void, SqliteColumnText>(txt_p),
                    finalize: std::mem::transmute::<*const c_void, SqliteFinalize>(fin_p),
                })
            })
            .as_ref()
    }

    struct TempHistoryGuard {
        db_path: PathBuf,
        wal_path: PathBuf,
        shm_path: PathBuf,
        journal_path: PathBuf,
    }

    impl Drop for TempHistoryGuard {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.db_path);
            let _ = fs::remove_file(&self.wal_path);
            let _ = fs::remove_file(&self.shm_path);
            let _ = fs::remove_file(&self.journal_path);
        }
    }

    struct SqliteDbGuard {
        api: &'static SqliteApi,
        db: *mut c_void,
    }

    impl Drop for SqliteDbGuard {
        fn drop(&mut self) {
            if !self.db.is_null() {
                unsafe {
                    let _ = (self.api.close)(self.db);
                }
            }
        }
    }

    struct SqliteStmtGuard {
        api: &'static SqliteApi,
        stmt: *mut c_void,
    }

    impl Drop for SqliteStmtGuard {
        fn drop(&mut self) {
            if !self.stmt.is_null() {
                unsafe {
                    let _ = (self.api.finalize)(self.stmt);
                }
            }
        }
    }

    fn copy_file_bounded_once(src: &Path, dst: &Path, max_bytes: u64) -> Option<u64> {
        let meta = fs::metadata(src).ok()?;
        let len = meta.len();
        if !meta.is_file() || len == 0 || len > max_bytes {
            return None;
        }
        let reader = fs::File::open(src).ok()?;
        let mut bounded = reader.take(max_bytes.saturating_add(1));
        let mut writer = fs::File::create(dst).ok()?;
        let copied = io::copy(&mut bounded, &mut writer).ok()?;
        if copied > max_bytes {
            None
        } else {
            Some(copied)
        }
    }

    fn copy_file_bounded(src: &Path, dst: &Path, max_bytes: u64) -> Option<u64> {
        for attempt in 0..COPY_RETRY_ATTEMPTS {
            if let Some(copied) = copy_file_bounded_once(src, dst, max_bytes) {
                return Some(copied);
            }
            if attempt + 1 < COPY_RETRY_ATTEMPTS {
                std::thread::sleep(Duration::from_millis(40));
            }
        }
        None
    }

    fn is_sqlite_wal_header(db_path: &Path) -> bool {
        let Ok(mut file) = fs::File::open(db_path) else {
            return false;
        };
        let mut hdr = [0u8; 20];
        if file.read_exact(&mut hdr).is_err() {
            return false;
        }
        hdr[18] == 2 && hdr[19] == 2
    }

    fn is_chromium_profile_dir_name(name_lower: &str) -> bool {
        name_lower == "default"
            || name_lower == "guest profile"
            || name_lower.starts_with("profile ")
    }

    fn discover_chromium_history_paths() -> Vec<(&'static str, PathBuf)> {
        let mut candidates: Vec<(SystemTime, &'static str, PathBuf)> = Vec::new();
        let mut push_if_history = |label: &'static str, path: PathBuf| {
            let Ok(meta) = fs::metadata(&path) else {
                return;
            };
            if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_HISTORY_COPY_BYTES {
                return;
            }
            let mut latest = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            for suffix in ["-wal", "-journal"] {
                let mut side_os = path.as_os_str().to_os_string();
                side_os.push(suffix);
                if let Ok(side_meta) = fs::metadata(PathBuf::from(side_os)) {
                    if let Ok(side_mod) = side_meta.modified() {
                        if side_mod > latest {
                            latest = side_mod;
                        }
                    }
                }
            }
            candidates.push((latest, label, path));
        };

        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let base = Path::new(&local_app);
            let user_data_dirs = [
                (
                    "chrome",
                    base.join("Google").join("Chrome").join("User Data"),
                ),
                (
                    "chrome-beta",
                    base.join("Google").join("Chrome Beta").join("User Data"),
                ),
                (
                    "chrome-dev",
                    base.join("Google").join("Chrome Dev").join("User Data"),
                ),
                (
                    "chrome-canary",
                    base.join("Google").join("Chrome SxS").join("User Data"),
                ),
                (
                    "edge",
                    base.join("Microsoft").join("Edge").join("User Data"),
                ),
                (
                    "edge-beta",
                    base.join("Microsoft").join("Edge Beta").join("User Data"),
                ),
                (
                    "edge-dev",
                    base.join("Microsoft").join("Edge Dev").join("User Data"),
                ),
                (
                    "brave",
                    base.join("BraveSoftware")
                        .join("Brave-Browser")
                        .join("User Data"),
                ),
                ("vivaldi", base.join("Vivaldi").join("User Data")),
            ];
            for (label, ud) in user_data_dirs {
                push_if_history(label, ud.join("History"));
                let Ok(entries) = fs::read_dir(&ud) else {
                    continue;
                };
                for entry in entries.flatten() {
                    let p = entry.path();
                    if !p.is_dir() {
                        continue;
                    }
                    let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                    if is_chromium_profile_dir_name(&name) {
                        push_if_history(label, p.join("History"));
                    }
                }
            }
        }

        if let Ok(roaming_app) = std::env::var("APPDATA") {
            let opera_base = Path::new(&roaming_app).join("Opera Software");
            for (label, flavor) in [("opera", "Opera Stable"), ("operagx", "Opera GX Stable")] {
                let dir = opera_base.join(flavor);
                push_if_history(label, dir.join("History"));
                push_if_history(label, dir.join("Default").join("History"));
            }
        }

        candidates.sort_by_key(|a| std::cmp::Reverse(a.0));
        candidates.truncate(MAX_CHROMIUM_PROFILES);
        candidates.into_iter().map(|(_, lbl, p)| (lbl, p)).collect()
    }

    unsafe fn read_col_text(api: &'static SqliteApi, stmt: *mut c_void, col: i32) -> String {
        let ptr = (api.column_text)(stmt, col);
        if ptr.is_null() {
            String::new()
        } else {
            CStr::from_ptr(ptr.cast::<c_char>())
                .to_string_lossy()
                .into_owned()
        }
    }

    fn read_chromium_history_rows(
        browser_label: &str,
        history_path: &Path,
    ) -> Result<Vec<ChromiumDownloadRow>, String> {
        let Some(api) = sqlite_api() else {
            return Err("no-dll".to_string());
        };
        let seq = TEMP_COPY_SEQ.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let temp_dir = std::env::temp_dir();
        let db_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db"));
        let wal_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-wal"));
        let shm_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-shm"));
        let journal_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-journal"));
        let _temp_guard = TempHistoryGuard {
            db_path: db_path.clone(),
            wal_path: wal_path.clone(),
            shm_path,
            journal_path: journal_path.clone(),
        };

        if copy_file_bounded(history_path, &db_path, MAX_HISTORY_COPY_BYTES).is_none() {
            return Err("copy-err".to_string());
        }

        let mut src_wal_os = history_path.as_os_str().to_os_string();
        src_wal_os.push("-wal");
        let src_wal = PathBuf::from(src_wal_os);
        let has_wal = copy_file_bounded(&src_wal, &wal_path, MAX_WAL_COPY_BYTES).is_some();

        let mut src_jrn_os = history_path.as_os_str().to_os_string();
        src_jrn_os.push("-journal");
        let src_jrn = PathBuf::from(src_jrn_os);
        let has_jrn = copy_file_bounded(&src_jrn, &journal_path, MAX_WAL_COPY_BYTES).is_some();

        let needs_rw = has_wal || has_jrn || is_sqlite_wal_header(&db_path);
        let Ok(db_cstr) = CString::new(db_path.to_string_lossy().as_bytes()) else {
            return Err("path-err".to_string());
        };
        let mut db_ptr: *mut c_void = ptr::null_mut();
        let first_flags = if needs_rw {
            SQLITE_OPEN_READWRITE
        } else {
            SQLITE_OPEN_READONLY
        };
        let mut open_rc =
            unsafe { (api.open_v2)(db_cstr.as_ptr(), &mut db_ptr, first_flags, ptr::null()) };
        if (open_rc != SQLITE_OK || db_ptr.is_null()) && needs_rw {
            if !db_ptr.is_null() {
                unsafe {
                    let _ = (api.close)(db_ptr);
                }
                db_ptr = ptr::null_mut();
            }
            open_rc = unsafe {
                (api.open_v2)(
                    db_cstr.as_ptr(),
                    &mut db_ptr,
                    SQLITE_OPEN_READONLY,
                    ptr::null(),
                )
            };
        }
        if open_rc != SQLITE_OK || db_ptr.is_null() {
            if !db_ptr.is_null() {
                unsafe {
                    let _ = (api.close)(db_ptr);
                }
            }
            return Err(format!("open-err:{open_rc}"));
        }
        let db_guard = SqliteDbGuard { api, db: db_ptr };

        let Ok(sql) = CString::new(
            "SELECT current_path, target_path, received_bytes, total_bytes, state \
             FROM downloads WHERE state NOT IN (1, 2) ORDER BY id DESC LIMIT 80",
        ) else {
            return Err("sql-err:cstr".to_string());
        };
        let mut stmt_ptr: *mut c_void = ptr::null_mut();
        let prep_rc = unsafe {
            (api.prepare_v2)(
                db_guard.db,
                sql.as_ptr(),
                -1,
                &mut stmt_ptr,
                ptr::null_mut(),
            )
        };
        if prep_rc != SQLITE_OK || stmt_ptr.is_null() {
            return Err(format!("sql-err:{prep_rc}"));
        }
        let stmt_guard = SqliteStmtGuard {
            api,
            stmt: stmt_ptr,
        };

        let mut rows = Vec::new();
        loop {
            let step_rc = unsafe { (api.step)(stmt_guard.stmt) };
            if step_rc != SQLITE_ROW {
                break;
            }
            let recv_raw = unsafe { (api.column_int64)(stmt_guard.stmt, 2) };
            let total_raw = unsafe { (api.column_int64)(stmt_guard.stmt, 3) };
            let state = unsafe { (api.column_int64)(stmt_guard.stmt, 4) };
            if recv_raw <= 0 && total_raw <= 0 {
                continue;
            }
            let current_path = unsafe { read_col_text(api, stmt_guard.stmt, 0) };
            let target_path = unsafe { read_col_text(api, stmt_guard.stmt, 1) };
            rows.push(ChromiumDownloadRow {
                current_path,
                target_path,
                received_bytes: if recv_raw > 0 { recv_raw as u64 } else { 0 },
                total_bytes: if total_raw > 0 { total_raw as u64 } else { 0 },
                state,
                browser_label: browser_label.to_string(),
            });
        }
        Ok(rows)
    }

    pub fn lookup_chromium_totals(
        downloads_dir: &str,
        pending: &[PendingTotalLookup],
    ) -> (HashMap<String, ChromiumDownloadRow>, String) {
        let mut found = HashMap::new();
        if pending.is_empty() {
            return (found, String::new());
        }
        let profiles = discover_chromium_history_paths();
        if profiles.is_empty() {
            return (found, "no-db".to_string());
        }
        let mut last_err = String::new();
        let mut any_ok = false;
        for (browser_label, history_path) in profiles {
            if found.len() >= pending.len() {
                break;
            }
            let rows = match read_chromium_history_rows(browser_label, &history_path) {
                Ok(r) => {
                    any_ok = true;
                    r
                }
                Err(code) => {
                    if last_err.is_empty() {
                        last_err = code;
                    }
                    continue;
                }
            };
            for req in pending {
                if found.contains_key(&req.key) {
                    continue;
                }
                if let Some(row) =
                    match_chromium_row(&rows, downloads_dir, &req.temp_path, &req.display_name)
                {
                    found.insert(req.key.clone(), row.clone());
                }
            }
        }
        let diag = if !any_ok && !last_err.is_empty() {
            last_err
        } else {
            "no-match".to_string()
        };
        (found, diag)
    }
}

#[cfg(not(windows))]
mod stub {
    use super::super::models::{ChromiumDownloadRow, PendingTotalLookup};
    use std::collections::HashMap;

    pub fn lookup_chromium_totals(
        _downloads_dir: &str,
        _pending: &[PendingTotalLookup],
    ) -> (HashMap<String, ChromiumDownloadRow>, String) {
        (HashMap::new(), "unsupported".to_string())
    }
}
