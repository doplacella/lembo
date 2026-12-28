Lembo — Patch unica Release v218: bump a `0.77.4` / `0.77.4.0`
================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

NOTA ORDINE DI ESTRAZIONE:
- Se non hai ancora estratto `lembo-patch-v218-hls-lazy-load.zip` (Patch 5), estraila prima
  (non si sovrappone a questa patch tranne `HANDOFF.md`, che qui è già aggiornato).
- `src/components/AboutSection.tsx` è già basato su `lembo-patch-v218-settings-660px.zip` (`md:grid-cols-3`).
- `src/components/SettingsWindow.tsx` è già basato su `lembo-patch-v218-lotto3-settings-polish.zip`
  (include il toggle privacy foto profilo Google `wdi_hide_google_avatar_v1`).

File inclusi (12 modificati + questa nota):
1.  [MOD] package.json                        ("version": "0.77.4")
2.  [MOD] package-lock.json                   ("version": "0.77.4" su root e packages[""]; dipendenze intatte)
3.  [MOD] src-tauri/Cargo.toml                (version = "0.77.4"; name = "lembo" e [lib] intatti)
4.  [MOD] src-tauri/tauri.conf.json           ("version": "0.77.4")
5.  [MOD] src-tauri/src/http_client.rs        (User-Agent "Lembo/0.77.4 (Windows; Microsoft Store)")
6.  [MOD] packaging/msix/AppxManifest.xml     (Version="0.77.4.0"; Executable="lembo.exe" intatto)
7.  [MOD] packaging/msix/build-msix.ps1       (esempio errore 0.77.4.0; lembo.exe intatto)
8.  [MOD] packaging/msix/README.md            (comandi/output 0.77.4.0; lembo.exe intatto)
9.  [MOD] src/components/AboutSection.tsx     (fallback version "0.77.4")
10. [MOD] src/components/SettingsWindow.tsx   (fallback backup "0.77.4")
11. [MOD] README.md                           (aggiornato con lembo.exe, manualChunks, hls.js lazy-load,
                                               ottimizzazioni Vetro Liquido/Media, privacy avatar Google,
                                               monitor singolo e placeholder opacity 0.8)
12. [MOD] HANDOFF.md                          (allineato a 0.77.4 / 0.77.4.0, benchmark 14:45:11 e hls.js 1.7.5)

File NON modificati di proposito:
- `PRIVACY.md` e `docs/PRIVACY.md` (nessuna nuova raccolta dati né nuovo endpoint in 0.77.4.0)
- `src-tauri/Cargo.lock` (si rigenera su Windows con `cargo check` -> ricorda di committarlo!)
- `.github/*`, `tests/*`, `.env`, `.git`, `node_modules`, `src-tauri/target`.

Verifica e build MSIX in C:\Dev\win-dynamic-island (PowerShell):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo check --manifest-path src-tauri/Cargo.toml
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  npm run typecheck
  npm test
  npm run build
  Select-String -Path "dist\index.html" -Pattern "vendor-hls"   # atteso: nessuna riga

  # Build MSIX non firmata per Microsoft Partner Center:
  $env:GOOGLE_CLIENT_ID = "<client_id_lembo>"
  $env:GOOGLE_CLIENT_SECRET = "<client_secret_lembo>"
  powershell.exe -ExecutionPolicy Bypass -File ".\packaging\msix\build-msix.ps1" `
    -Build `
    -IdentityName "DomenicoPlacella.Lembo" `
    -Publisher "CN=FFA08D6F-1F08-4C32-A40B-5626C29B993D" `
    -PublisherDisplayName "Domenico Placella" `
    -Version "0.77.4.0"
