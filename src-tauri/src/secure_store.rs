use base64::{engine::general_purpose::STANDARD as BASE64_STD, Engine as _};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::fs;
use std::path::Path;

const DPAPI_ENVELOPE_VERSION: u32 = 1;
const DPAPI_ENVELOPE_KEY: &str = "__wdiDpapiV1";

#[derive(Debug, Serialize, Deserialize)]
struct DpapiEnvelope {
    #[serde(rename = "__wdiDpapiV1")]
    version: u32,
    data: String,
}

#[cfg(windows)]
mod win_dpapi {
    use std::ffi::c_void;
    use std::ptr;

    const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x1;

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    struct LocalMemGuard(*mut c_void);

    impl Drop for LocalMemGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    LocalFree(self.0);
                }
            }
        }
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            data_in: *const DataBlob,
            data_descr: *const u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt_struct: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;

        fn CryptUnprotectData(
            data_in: *const DataBlob,
            data_descr: *mut *mut u16,
            optional_entropy: *const DataBlob,
            reserved: *mut c_void,
            prompt_struct: *mut c_void,
            flags: u32,
            data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(mem: *mut c_void) -> *mut c_void;
    }

    pub(super) fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
        let len = u32::try_from(plain.len())
            .map_err(|_| "Dati troppo grandi per Windows DPAPI".to_string())?;
        let in_blob = DataBlob {
            cb_data: len,
            pb_data: plain.as_ptr().cast_mut(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };

        let ok = unsafe {
            CryptProtectData(
                &in_blob,
                ptr::null(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 {
            return Err("CryptProtectData fallito".to_string());
        }

        let _guard = LocalMemGuard(out_blob.pb_data.cast::<c_void>());
        if out_blob.pb_data.is_null() || out_blob.cb_data == 0 {
            return Ok(Vec::new());
        }
        let bytes = unsafe {
            std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        Ok(bytes)
    }

    pub(super) fn unprotect(cipher: &[u8]) -> Result<Vec<u8>, String> {
        let len = u32::try_from(cipher.len())
            .map_err(|_| "Blocco DPAPI troppo grande".to_string())?;
        let in_blob = DataBlob {
            cb_data: len,
            pb_data: cipher.as_ptr().cast_mut(),
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };

        let ok = unsafe {
            CryptUnprotectData(
                &in_blob,
                ptr::null_mut(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 {
            return Err("CryptUnprotectData fallito".to_string());
        }

        let _guard = LocalMemGuard(out_blob.pb_data.cast::<c_void>());
        if out_blob.pb_data.is_null() || out_blob.cb_data == 0 {
            return Ok(Vec::new());
        }
        let bytes = unsafe {
            std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize).to_vec()
        };
        Ok(bytes)
    }
}

#[cfg(windows)]
fn dpapi_protect(plain: &[u8]) -> Result<Vec<u8>, String> {
    win_dpapi::protect(plain)
}

#[cfg(windows)]
fn dpapi_unprotect(cipher: &[u8]) -> Result<Vec<u8>, String> {
    win_dpapi::unprotect(cipher)
}

#[cfg(not(windows))]
fn dpapi_protect(_plain: &[u8]) -> Result<Vec<u8>, String> {
    Err("Windows DPAPI non disponibile su questa piattaforma".to_string())
}

#[cfg(not(windows))]
fn dpapi_unprotect(_cipher: &[u8]) -> Result<Vec<u8>, String> {
    Err("Windows DPAPI non disponibile su questa piattaforma".to_string())
}

fn looks_like_envelope(raw: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(raw)
        .ok()
        .and_then(|v| v.as_object().map(|m| m.contains_key(DPAPI_ENVELOPE_KEY)))
        .unwrap_or(false)
}

fn encode_envelope_with<F>(plain_json: &str, protect_fn: F) -> Result<String, String>
where
    F: FnOnce(&[u8]) -> Result<Vec<u8>, String>,
{
    let protected = protect_fn(plain_json.as_bytes())?;
    let envelope = DpapiEnvelope {
        version: DPAPI_ENVELOPE_VERSION,
        data: BASE64_STD.encode(protected),
    };
    serde_json::to_string_pretty(&envelope).map_err(|e| e.to_string())
}

fn decode_envelope_with<F>(raw: &str, unprotect_fn: F) -> Result<String, String>
where
    F: FnOnce(&[u8]) -> Result<Vec<u8>, String>,
{
    let envelope: DpapiEnvelope = serde_json::from_str(raw)
        .map_err(|e| format!("Envelope DPAPI non valido: {e}"))?;
    if envelope.version != DPAPI_ENVELOPE_VERSION {
        return Err(format!(
            "Versione envelope DPAPI non supportata: {}",
            envelope.version
        ));
    }
    let cipher = BASE64_STD
        .decode(envelope.data.trim())
        .map_err(|e| format!("Payload DPAPI Base64 non valido: {e}"))?;
    let plain = unprotect_fn(&cipher)?;
    String::from_utf8(plain).map_err(|e| format!("Contenuto DPAPI UTF-8 non valido: {e}"))
}

fn write_text_atomic(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            let _ = fs::create_dir_all(parent);
        }
    }
    let tmp_name = match path.file_name().and_then(|n| n.to_str()) {
        Some(name) => format!("{name}.tmp"),
        None => "secure_store.tmp".to_string(),
    };
    let tmp_path = path.with_file_name(tmp_name);
    fs::write(&tmp_path, content.as_bytes())
        .map_err(|e| format!("Errore scrittura temporanea credenziali: {e}"))?;
    if let Err(err) = fs::rename(&tmp_path, path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Errore sostituzione file credenziali: {err}"));
    }
    Ok(())
}

fn write_json_protected_with<T, F>(path: &Path, value: &T, protect_fn: F) -> Result<(), String>
where
    T: Serialize,
    F: FnOnce(&[u8]) -> Result<Vec<u8>, String>,
{
    let plain_json = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    let envelope_json = encode_envelope_with(&plain_json, protect_fn)?;
    write_text_atomic(path, &envelope_json)
}

fn read_json_migrating_with<T, Fp, Fu>(path: &Path, protect_fn: Fp, unprotect_fn: Fu) -> Option<T>
where
    T: Serialize + DeserializeOwned,
    Fp: FnOnce(&[u8]) -> Result<Vec<u8>, String>,
    Fu: FnOnce(&[u8]) -> Result<Vec<u8>, String>,
{
    let raw = fs::read_to_string(path).ok()?;
    if looks_like_envelope(&raw) {
        // Non sovrascrivere mai un envelope corrotto o di un altro profilo Windows.
        let decrypted = decode_envelope_with(&raw, unprotect_fn).ok()?;
        return serde_json::from_str::<T>(&decrypted).ok();
    }

    let legacy_value = serde_json::from_str::<T>(&raw).ok()?;
    let _ = write_json_protected_with(path, &legacy_value, protect_fn);
    Some(legacy_value)
}

/// Serializza `value` e lo salva cifrato con Windows DPAPI (envelope `__wdiDpapiV1`).
/// Su piattaforme non Windows salva in JSON semplice per compatibilità di sviluppo/test.
pub fn write_json_protected<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if cfg!(windows) {
        write_json_protected_with(path, value, dpapi_protect)
    } else {
        let plain_json = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
        write_text_atomic(path, &plain_json)
    }
}

/// Legge un JSON protetto con Windows DPAPI. Se trova un file JSON legacy in chiaro,
/// lo deserializza e lo migra automaticamente al formato cifrato `__wdiDpapiV1`.
pub fn read_json_migrating<T: Serialize + DeserializeOwned>(path: &Path) -> Option<T> {
    if cfg!(windows) {
        read_json_migrating_with(path, dpapi_protect, dpapi_unprotect)
    } else {
        let raw = fs::read_to_string(path).ok()?;
        if looks_like_envelope(&raw) {
            return None;
        }
        serde_json::from_str::<T>(&raw).ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
    struct SampleSecret {
        key: String,
        note: String,
    }

    fn mock_xor_protect(data: &[u8]) -> Result<Vec<u8>, String> {
        Ok(data.iter().map(|b| b ^ 0x5A).collect())
    }

    fn unique_temp_path(tag: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!(
            "lembo_secure_store_{tag}_{}_{nanos}.json",
            std::process::id()
        ))
    }

    #[test]
    fn wraps_and_unwraps_dpapi_envelope_structure() {
        let plain = r#"{"key":"secret-token","note":"test"}"#;
        let encoded = encode_envelope_with(plain, mock_xor_protect).unwrap();
        assert!(encoded.contains(DPAPI_ENVELOPE_KEY));
        assert!(!encoded.contains("secret-token"));

        let decoded = decode_envelope_with(&encoded, mock_xor_protect).unwrap();
        assert_eq!(decoded, plain);

        let wrong_version = format!(r#"{{"{DPAPI_ENVELOPE_KEY}":99,"data":"AAAA"}}"#);
        assert!(decode_envelope_with(&wrong_version, mock_xor_protect).is_err());
    }

    #[test]
    fn reads_legacy_plaintext_and_migrates_in_place() {
        let path = unique_temp_path("migrate");
        let sample = SampleSecret {
            key: "legacy-key".to_string(),
            note: "plain".to_string(),
        };
        let plain = serde_json::to_string_pretty(&sample).unwrap();
        fs::write(&path, &plain).unwrap();

        let loaded: Option<SampleSecret> =
            read_json_migrating_with(&path, mock_xor_protect, mock_xor_protect);
        assert_eq!(loaded.as_ref(), Some(&sample));

        let on_disk = fs::read_to_string(&path).unwrap();
        assert!(on_disk.contains(DPAPI_ENVELOPE_KEY));
        assert!(!on_disk.contains("legacy-key"));

        let reloaded: Option<SampleSecret> =
            read_json_migrating_with(&path, mock_xor_protect, mock_xor_protect);
        assert_eq!(reloaded.as_ref(), Some(&sample));

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn does_not_overwrite_corrupted_dpapi_envelope() {
        let path = unique_temp_path("corrupt");
        let corrupt = format!(r#"{{"{DPAPI_ENVELOPE_KEY}":1,"data":"!!!not-base64!!!"}}"#);
        fs::write(&path, &corrupt).unwrap();

        let loaded: Option<SampleSecret> =
            read_json_migrating_with(&path, mock_xor_protect, mock_xor_protect);
        assert!(loaded.is_none());

        let still_on_disk = fs::read_to_string(&path).unwrap();
        assert_eq!(still_on_disk, corrupt);

        let _ = fs::remove_file(&path);
    }

    #[cfg(windows)]
    #[test]
    fn dpapi_protects_and_unprotects_roundtrip() {
        let path = unique_temp_path("win_rt");
        let sample = SampleSecret {
            key: "real-dpapi-secret".to_string(),
            note: "windows".to_string(),
        };
        write_json_protected(&path, &sample).unwrap();

        let on_disk = fs::read_to_string(&path).unwrap();
        assert!(on_disk.contains(DPAPI_ENVELOPE_KEY));
        assert!(!on_disk.contains("real-dpapi-secret"));

        let loaded: Option<SampleSecret> = read_json_migrating(&path);
        assert_eq!(loaded.as_ref(), Some(&sample));

        let _ = fs::remove_file(&path);
    }
}
