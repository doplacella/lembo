Patch DPAPI per Lembo (prossimo aggiornamento v218 / 0.77.3.0 o 1.0.0.0)
NON applicare alla build 0.77.2.0 attualmente in valutazione su Microsoft Partner Center.

Contenuto:
- src-tauri/src/secure_store.rs (nuovo: FFI Win32 crypt32.dll + LocalFree, envelope __wdiDpapiV1, migrazione automatica da JSON in chiaro, 4 #[test] Rust)
- src-tauri/src/lib.rs (aggiunge mod secure_store;)
- src-tauri/src/plugins/google/auth.rs (usa secure_store su google_client_config.json e google_oauth.json)
- src-tauri/src/plugins/google/mod.rs (usa secure_store in lettura/migrazione su google_oauth.json)
- src-tauri/src/plugins/translator.rs (usa secure_store su translator_config.json)

Nessuna modifica a Cargo.toml, Cargo.lock, package.json, package-lock.json o AppxManifest.xml.
Quando pubblicherai la build che include questa patch, ripristina le righe su Windows DPAPI in PRIVACY.md e in Notes for certification.
