Patch Lembo 0.86.0.0 — Release MSIX (bump versione, GlobalTooltip mini-fix, Privacy/Docs/README/HANDOFF)
=======================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86 gia' applicata (incl. lembo-fix-wifi-manager-clippy-fmt.zip).

Obiettivo:
- Allinea tutti i file di versione a **0.86.0 / 0.86.0.0** (sostituisce direttamente la 0.77.4.0
  su Partner Center, saltando la 0.78.0.0).
- Applica il mini-fix completo di `src/components/ui/GlobalTooltip.tsx` (non ancora presente
  nel file allegato): transizione *warm* sincrona (`isShowingRef`), sentinel `title=""` +
  `takeRecords()` per riconciliazione React `title -> undefined`, observer `childList` su unmount /
  `:disabled`, pulizia su `title=""`, clamp `VIEWPORT_PAD_PX` (8 px) e `aria-describedby`.
- Aggiorna `PRIVACY.md` & `docs/PRIVACY.md` (`Last Updated: December 30, 2026` + nota locale
  *Color Picker*), `docs/index.html`, `README.md`, `HANDOFF.md` e `packaging/msix/README.md`
  (incl. `<DeviceCapability Name="bluetooth" />` e Notes for certification aggiornate).
- Preserva in `Cargo.toml` le feature `Devices_Bluetooth` / `Devices_Enumeration` (0.85) e in
  `AppxManifest.xml` la capability `<DeviceCapability Name="bluetooth" />`.

File inclusi (15 + questa nota in patch-notes/ = 16 voci):
- [MOD] package.json (`0.86.0`)
- [MOD] package-lock.json (`0.86.0` root e packages[""])
- [MOD] src-tauri/Cargo.toml (`0.86.0`, preserva feature BT 0.85)
- [MOD] src-tauri/tauri.conf.json (`0.86.0`)
- [MOD] src-tauri/src/http_client.rs (`Lembo/0.86.0`)
- [MOD] packaging/msix/AppxManifest.xml (`0.86.0.0`, preserva DeviceCapability bluetooth)
- [MOD] packaging/msix/build-msix.ps1 (messaggio esempio `0.86.0.0`)
- [MOD] packaging/msix/README.md (`0.86.0.0`, Notes for certification, capability bluetooth)
- [MOD] src/components/AboutSection.tsx (fallback `0.86.0`)
- [MOD] src/components/ui/GlobalTooltip.tsx (mini-fix completo)
- [MOD] PRIVACY.md & docs/PRIVACY.md (identici byte-per-byte, `December 30, 2026` + Color Picker)
- [MOD] docs/index.html (feature Color Picker, Download/Drive 3 col, BT/Wi-Fi + caption)
- [MOD] README.md (metriche e feature 0.79-0.86)
- [MOD] HANDOFF.md (stato consolidato 0.86.0.0)
- [NEW] patch-notes/README-LEMBO-0.86.0.0-RELEASE.txt

Metriche attese:
- Comandi Rust univoci: 206
- Test Rust --lib: 223
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534

Verifica & Build su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Sideload di test locale (-SelfSignTest, consigliato per DeviceCapability bluetooth):
  powershell.exe -ExecutionPolicy Bypass -File ".\packaging\msix\build-msix.ps1" `
    -Build `
    -IdentityName "DomenicoPlacella.Lembo" `
    -Publisher "CN=FFA08D6F-1F08-4C32-A40B-5626C29B993D" `
    -PublisherDisplayName "Domenico Placella" `
    -Version "0.86.0.0" `
    -SelfSignTest

Pacchetto finale per Partner Center (SENZA -SelfSignTest):
  $env:GOOGLE_CLIENT_ID = "<client_id_lembo>"
  $env:GOOGLE_CLIENT_SECRET = "<client_secret_lembo>"
  powershell.exe -ExecutionPolicy Bypass -File ".\packaging\msix\build-msix.ps1" `
    -Build `
    -IdentityName "DomenicoPlacella.Lembo" `
    -Publisher "CN=FFA08D6F-1F08-4C32-A40B-5626C29B993D" `
    -PublisherDisplayName "Domenico Placella" `
    -Version "0.86.0.0"
