Patch unica — Landing Laptop.png (320px) + Release v218 (Lembo 0.77.3.0)
========================================================================
Estrai in C:\Dev (sovrascrive i file dentro C:\Dev\win-dynamic-island\).

ATTENZIONE TEMPISTICA PRIVACY / DPAPI:
  La build 0.77.2.0 pubblicata sullo Store NON include secure_store.rs (DPAPI).
  - Puoi pushare subito docs/index.html e docs/screenshots/Laptop.png.
  - Pusha PRIVACY.md e docs/PRIVACY.md solo al momento in cui carichi/invii
    Lembo_0.77.3.0_x64.msix su Microsoft Partner Center (cosi' la privacy policy
    online coincide sempre con la build attiva nello Store).

File inclusi (14):
- [MOD] docs/screenshots/Laptop.png (640x355 RGBA lossless, 185,290 B,
        da 1326x736 1,423,694 B, -87.0%)
- [MOD] docs/index.html (Laptop.png centrato a max-width: 320px senza bordi,
        alone ciano discreto, padding-top hero ridotto; mantiene URL Store 9PGLG0VFZ2R1)
- [MOD] PRIVACY.md e docs/PRIVACY.md (DPAPI __wdiDpapiV1 + local_media_playlist.json)
- [MOD] package.json (0.77.3)
- [MOD] package-lock.json (0.77.3 su root e packages[""])
- [MOD] src-tauri/Cargo.toml (0.77.3)
- [MOD] src-tauri/tauri.conf.json (0.77.3)
- [MOD] src-tauri/src/http_client.rs (User-Agent Lembo/0.77.3 + formattazione cargo fmt)
- [MOD] src/components/AboutSection.tsx (0.77.3; mantiene URL Store 9PGLG0VFZ2R1)
- [MOD] src/components/SettingsWindow.tsx (fallback backup 0.77.3)
- [MOD] packaging/msix/AppxManifest.xml (Version="0.77.3.0")
- [MOD] packaging/msix/build-msix.ps1 (esempio errore 0.77.3.0)
- [MOD] packaging/msix/README.md (0.77.3.0, Notes for certification DPAPI+local_media,
        pulizia vecchi TODO updater.rs/v214)
- [MOD] README.md (conteggi aggiornati: 129 test FE con queue-polish / 158 Rust;
        mantiene build-lembo.yml e URL Store 9PGLG0VFZ2R1)

NOTA: prima di compilare 0.77.3.0, assicurati di aver estratto anche
  win-dynamic-island-patch-v218-queue-polish.zip (se non lo hai gia' fatto).
  Dopo l'estrazione esegui `cargo fmt --manifest-path src-tauri/Cargo.toml` e
  `cargo test --manifest-path src-tauri/Cargo.toml --lib` per aggiornare anche
  la versione del pacchetto root in `src-tauri/Cargo.lock` prima del commit.
