# Stato Progetto — Lembo (ex Win Dynamic Island)

*Ultimo aggiornamento: 30 dicembre 2026 (`Lembo 0.77.2.0` live su Microsoft Store; `0.77.3.0` e `0.77.4.0` inviate in precedenza; sorgenti **`0.86.0 / 0.86.0.0`** pronti per verifica locale finale, build MSIX e invio su Partner Center — sostituisce direttamente la `0.77.4.0` saltando la `0.78.0.0`)*

## 1. Dati fissi, identità Store, stack e regole di lavoro
- **Nome prodotto:** **Lembo** (`productName: "Lembo"`, `title: "Lembo"`, finestra Impostazioni `"Impostazioni · Lembo"`, tray tooltip `"Lembo"`).
- **Repository GitHub:** `doplacella/lembo` (non rendere privato su GitHub Free finché `PRIVACY.md` è ospitato su GitHub Pages).
- **Percorso locale Windows:** `C:\Dev\win-dynamic-island` (radice interna mantenuta `win-dynamic-island/` negli archivi `lembo-patch-*.zip`; note patch in `win-dynamic-island/patch-notes/`).
- **Canale unico di distribuzione:** **Microsoft Store (`MSIX x64`)** — firmato gratuitamente da Microsoft in certificazione (nessun installer pubblico `.exe`/`.msi`, nessuna release pubblica GitHub, nessun pacchetto `winget`).
- **URL ufficiale Microsoft Store:** `https://apps.microsoft.com/detail/9PGLG0VFZ2R1`
- **Identità Partner Center (`packaging/msix/AppxManifest.xml`):**
  - `Package/Identity/Name`: `DomenicoPlacella.Lembo`
  - `Package/Identity/Publisher`: `CN=FFA08D6F-1F08-4C32-A40B-5626C29B993D`
  - `Package/Properties/PublisherDisplayName`: `Domenico Placella`
  - Capability: `internetClient`, `runFullTrust`, **`DeviceCapability Name="bluetooth"`** (aggiunta in `0.85`).
  - Versione live iniziale: **`0.77.2.0`** (`3,96 MB`, SHA-256 `367D1BC10D005A1AB9B9AF31BE63F953E851DCFDCDAE461CCCB1C771BCC012FB`).
  - Versioni intermedie: **`0.77.3.0`** (`4.153 KB`), **`0.77.4.0`** (`4.156 KB`, SHA-256 `D4E677824519B4F37F9A0869B5E6EA439DE7D253E11B2F7CD96B85918AE442C5`), **`0.78.0.0`** (compilata con SHA-256 `3031AD3BA0EFEA48E29EBE78FADDC817566C45374799EE69496692E002D2148F`, sostituita direttamente dalla `0.86.0.0`).
  - Versione sorgenti correnti / prossima build MSIX: **`0.86.0` / `0.86.0.0`** (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/src/http_client.rs`, `src/components/AboutSection.tsx`, `packaging/msix/AppxManifest.xml`, `packaging/msix/build-msix.ps1`, `packaging/msix/README.md`).
- **Convenzione testi Partner Center:** fornire sempre *Novità* e *Notes for certification* in **Italiano (`it-IT`)** e **Inglese (`en-US`)**.
- **Identificativo app / AppData Windows:** `com.architect.dynamicisland`.
- **Nome binario interno:** **`lembo.exe`** (`[package].name = "lembo"` in `src-tauri/Cargo.toml`; `[lib].name = "win_dynamic_island_lib"` e mutex `Local\WinDynamicIsland_SingleInstance_v1` invariati per retrocompatibilità).
- **Stack:** Tauri 2, Rust (edition 2021, `tokio` senza feature `"fs"`, `windows 0.58` con `Devices_Bluetooth`, `Devices_Enumeration`, `Devices_Radios`, `ApplicationModel`, `Graphics`, `Graphics_Effects`, `Win32_System_WinRT_Graphics_Direct2D`, `implement`), React 19, TypeScript `~5.7.2`, Vite 6, Tailwind CSS 4, `motion 12`, `hls.js` (lazy-load).
- **Moduli widget (`18`):** `dashboard`, `spotlight`, `translator`, `news`, `media`, `volume`, `meetings`, `calendar`, `drive`, `clipboard`, `filetools`, `whatsapp`, `screenshot`, `notes`, `weather`, `quickactions`, `sysmon`, `support` (`enabled: false` per default).
- **Metriche attese (`lembo v0.86.0`):** **`206` comandi Rust univoci** in `generate_handler!`, **`223` test Rust (`--lib`)**, **`167` test unitari frontend**, **`1.534` chiavi i18n IT/EN**.

## 2. Stato consolidato (`0.78–0.86.0.0`)
- **CI GitHub Actions:** `.github/workflows/build-lembo.yml` (`Build Lembo`, verde fino a `0.86` + fix `wifi_manager.rs`, `cargo fmt --check` e `clippy --all-targets -- -D warnings` bloccanti, `--locked`, `cache: 'npm'`) + `.github/workflows/build-msix.yml`.
- **Sicurezza & Google OAuth:** DPAPI (`__wdiDpapiV1`) su `google_oauth.json`, `google_client_config.json`, `translator_config.json`; OAuth su progetto Cloud ufficiale **`Lembo`** (mantenere attivo `win-dynamic-island` finché `0.77.2.0` resta in uso); scope `https://www.googleapis.com/auth/tasks` abilitato.
- **Funzionalità introdotte rispetto alla `0.77.4.0`:**
  - **Blocco A (A1/A2):** rinomina `DynamicIsland.tsx` → `Lembo.tsx`, split di `LemboActiveWorkspace`, `FileToolsWidget`, `CalendarWidget`, `useLocalMedia`, `SettingsWindow`, `useWebRadio`.
  - **Blocco B (i18n IT/EN) + C3:** interfaccia bilingue `Auto | IT | EN` con dizionari `it.ts`/`en.ts` caricati dinamicamente (*lazy-load*) e System Tray localizzata (`set_tray_locale`).
  - **Blocco C1/C2/C4 + Drag & Drop:** `NotchBottomProgress` (OFF default), vista estesa Calendario (`⤢`, `820 px`), `ev.location` editabile, promemoria per-evento (`reminders.overrides`), Google Tasks API v1 (fino a 6 liste) e fix completi Drag & Drop barra normale / Ultra-compatta (`get_active_drag_state`).
  - **Color Picker (`0.79`):** `src-tauri/src/plugins/color_picker.rs` + `ColorPickerPanel.tsx` nel pannello *Screenshot* a 3 colonne (lente `11×11` DPI-aware, frecce 1 px, contrasto WCAG 2.1, copia `HEX/RGB/HSL`, 12 colori recenti in `localStorage`).
  - **Monitoraggio Download & Pannello File/Drive 3 colonne (`0.80–0.84`):** `downloads.rs` (`ReadDirectoryChangesW`, finestra scorrevole velocità/ETA, rimozione automatica file eliminati/spostati, opzione opt-in OFF default per lettura `received_bytes`/`total_bytes`/`state` da Chromium via `winsqlite3.dll`, diagnostica tooltip `[...]`, fallback basename e nomi `"non confermato "`), `DriveWidget.tsx` allargato a `820 px` (`Download | File locali | Google Drive`), `useFileIcons.ts` con icone reali Windows e miniature immagini `24×24`.
  - **Pillole Ultra-compatte & Barra ondulata (`0.82–0.84`):** `UltraDownloadsPill` (ciclo velocità / scaricati / `%`, riempimento orizzontale accento), `UltraBatteryPill` (riempimento verde→rosso sulla soglia di risparmio energetico Windows via `powrprof.dll` `get_energy_saver_threshold`), `UltraMediaPill` (`PillMarqueeText` a intervalli), tooltip puliti (`Espandi barra` / `Riduci barra`), `WavyLinearProgress.tsx` condiviso nei pannelli/HUD (animato su Download/FileTools/Karaoke; statico sugli indicatori lenti; pillole invariate).
  - **Gestore Bluetooth inline (`0.85`):** `bt_manager.rs` + `QuickActionsBluetoothPane.tsx` (split button Bluetooth, scansione on-demand Classic/BLE con auto-stop `25 s`, custom pairing inline `ConfirmOnly`/`ConfirmPinMatch`/`DisplayPin`/`ProvidePin`, `Connetti`/`Disconnetti` audio Classic via `bthprops.cpl`, batteria `%` abbinata e `Rimuovi` con conferma; `<DeviceCapability Name="bluetooth" />`).
  - **Gestore reti Wi-Fi inline (`0.86`):** `wifi_manager.rs` + `QuickActionsWifiPane.tsx` (split button Wi-Fi, wrapper nativo `wlanapi.dll`, rete connessa, profili salvati in/fuori portata, reti disponibili ordinate per segnale `0–4` barre/sicurezza/PHY, scansione manuale, password inline `WPA3`/`WPA2`/`WPA`/`WEP`, disconnessione, dimentica profilo e banner permesso *Posizione* su Windows 11 24H2+).
  - **Mini-fix `GlobalTooltip.tsx` (`0.86.0.0`):** transizione *warm* sincrona (`isShowingRef`), sentinel `title=""` + `takeRecords()` per riconciliazione React `title -> undefined`, observer `childList` su unmount / `:disabled`, pulizia `restoreParkedTitles(null)`, clamp `VIEWPORT_PAD_PX` e `aria-describedby`.
- **Privacy & Landing (`docs/`):** `PRIVACY.md` e `docs/PRIVACY.md` identici (`Last Updated: December 30, 2026`, aggiornati con Color Picker, Download Monitor, Bluetooth e Wi-Fi oltre a DPAPI, Google Tasks e `store_reviews_cache.json`). `docs/index.html` aggiornato con le nuove feature `0.79–0.86`.

## 3. Chiusura `Lembo 0.86.0.0` e prossimi passi
1. **Verifica locale e build MSIX (`0.86.0.0`):**
   - Estrarre `lembo-patch-0.86.0.0-release.zip` in `C:\Dev` (la nota viene salvata in `win-dynamic-island/patch-notes/`).
   - Eseguire: `cargo check --manifest-path src-tauri/Cargo.toml` (aggiorna `Cargo.lock` a `0.86.0` + feature BT), `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --lib` (`223`), `npm run typecheck`, `npm test` (`167`), `npm run build`.
   - Eseguire sideload di prova con **`-SelfSignTest`** (verifica `<DeviceCapability Name="bluetooth" />` con `makeappx.exe`, apertura pannelli BT/Wi-Fi, `GlobalTooltip`), poi rigenerare **`Lembo_0.86.0.0_x64.msix` SENZA `-SelfSignTest`** per Partner Center.
   - Dopo push su `main`, verificare HTTP `200` su `https://doplacella.github.io/lembo/` e `https://doplacella.github.io/lembo/PRIVACY`.
2. **Pulizie opzionali:** verificare rimozione residui legacy (`release.yml`, `winget`, `signpath`, `updater.rs`, tag `v0.77.2`), eventuale aggiornamento screenshot Store/`docs/media/` (niente foto profilo Google personale, brani protetti o vecchio nome `Win-dynamic-island` in *Volume*).
3. **Evolutive Blocco D residue:** *Teleprompter minimale* sotto webcam, *Modalità monitor attivo del cursore / isola per monitor*, *File Basket* fluttuante al cursore, *Registrazione schermo / GIF rapida*.
4. **Refactoring opzionale Blocco A residuo (`> 1.000 L`):** `LemboActiveWorkspace.tsx`, `useWebRadio.ts`, `CalendarWidget.tsx`, `SettingsWindow.tsx`, `lib.rs`, `downloads.rs`, `bt_manager.rs`, `wifi_manager.rs`, `color_picker.rs`, `calendar.rs`, `auth.rs`, `webradio.rs`, `acrylic.rs`, `smtc.rs`, `local_media.rs`.
