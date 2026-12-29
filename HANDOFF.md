# Stato Progetto — Lembo (ex Win Dynamic Island)

*Ultimo aggiornamento: 28 dicembre 2026 (`Lembo 0.77.2.0` live su Microsoft Store; `Lembo 0.77.3.0` inviata su Partner Center — `4.153 KB`; sorgenti **`v218 / 0.77.4.0`** pronti con rinomina `lembo.exe`, fix GPU/CPU *Vetro Liquido*, `manualChunks`, `hls.js` lazy-load e rifiniture Impostazioni/placeholder)*

## 1. Dati fissi, identità Store, stack e regole di lavoro
- **Nome prodotto:** **Lembo** (`productName: "Lembo"`, `title: "Lembo"`, finestra Impostazioni `"Impostazioni · Lembo"`, tray tooltip `"Lembo"`).
- **Repository GitHub:** `doplacella/lembo` (non rendere privato su GitHub Free finché `PRIVACY.md` è ospitato su GitHub Pages).
- **Percorso locale Windows:** `C:\Dev\win-dynamic-island` (radice interna mantenuta `win-dynamic-island/` negli archivi `lembo-patch-*.zip`).
- **Canale unico di distribuzione:** **Microsoft Store (`MSIX x64`)** — firmato gratuitamente da Microsoft in certificazione (nessun installer pubblico `.exe`/`.msi`, nessuna release pubblica GitHub, nessun pacchetto `winget`).
- **URL ufficiale Microsoft Store:** `https://apps.microsoft.com/detail/9PGLG0VFZ2R1`
- **Identità Partner Center (`packaging/msix/AppxManifest.xml`):**
  - `Package/Identity/Name`: `DomenicoPlacella.Lembo`
  - `Package/Identity/Publisher`: `CN=FFA08D6F-1F08-4C32-A40B-5626C29B993D`
  - `Package/Properties/PublisherDisplayName`: `Domenico Placella`
  - Capability: `internetClient`, `runFullTrust`.
  - Versione live precedente: **`0.77.2.0`** (`NotSigned` pre-invio, `3,96 MB`, SHA-256 `367D1BC10D005A1AB9B9AF31BE63F953E851DCFDCDAE461CCCB1C771BCC012FB`).
  - Versione inviata in certificazione: **`0.77.3.0`** (`Lembo_0.77.3.0_x64.msix`, `4.153 KB` = `4,06 MB` binari / `4,15 MB` decimali; scheda `en-US` completata).
  - Versione sorgenti correnti / prossima build: **`0.77.4` / `0.77.4.0`** (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/src/http_client.rs`, `AboutSection.tsx`, `SettingsWindow.tsx`, `packaging/msix/AppxManifest.xml`, `build-msix.ps1`, `packaging/msix/README.md`).
- **Convenzione testi Partner Center:** fornire sempre *Novità* e *Notes for certification* in **Italiano (`it-IT`)** e **Inglese (`en-US`)**.
- **Identificativo app / AppData Windows:** `com.architect.dynamicisland` (in MSIX virtualizzato sotto `%LOCALAPPDATA%\Packages\<PackageFamilyName>\LocalCache\Roaming\com.architect.dynamicisland`).
- **Nome binario interno:** **`lembo.exe`** (`[package].name = "lembo"` in `src-tauri/Cargo.toml`, aggiornato su 8 file senza residui; Mixer Volume **`Lembo`** confermato OK; `[lib].name = "win_dynamic_island_lib"` e mutex `Local\WinDynamicIsland_SingleInstance_v1` mantenuti invariati per retrocompatibilità).
- **Stack:** Tauri 2 (`tauri 2.13.1`), Rust (edition 2021, `tokio` senza feature `"fs"`, `windows 0.58.0` con `"ApplicationModel"`, `"Graphics"`, `"Graphics_Effects"`, `"Win32_System_WinRT_Graphics_Direct2D"`, `"implement"`, `windows-core = "0.58"`, `base64 = "0.22"`), React `19.3.1`, TypeScript `~5.7.2` (`5.7.3` nel lockfile), Vite `6.4.6`, Tailwind CSS `4.3.5`, `motion 12.43.0`, `hls.js` (`^1.5.17` in `package.json`, risolto a `1.7.5` in `package-lock.json`).
- **Moduli widget (`18`):** `dashboard`, `spotlight`, `translator`, `news`, `media`, `volume`, `meetings`, `calendar`, `drive`, `clipboard`, `filetools`, `whatsapp`, `screenshot`, `notes`, `weather`, `quickactions`, `sysmon`, `support` (`enabled: false` per default).
- **Metriche (`lembo v0.77.4`):** `177` comandi Rust univoci in `generate_handler!`, `177` `#[test]`/`#[tokio::test]` Rust, `136` test unitari frontend (`tests/*.test.mjs`).

## 2. Stato consolidato (`v218 / 0.77.4.0`)
- **CI GitHub Actions:** `.github/workflows/build-lembo.yml` (`Build Lembo`, path `**/src-tauri/target/release/lembo.exe`, `cache: 'npm'` attivo, `cargo fmt --check` e `clippy --all-targets -- -D warnings` bloccanti, `actions.lock` allineato) + `.github/workflows/build-msix.yml` (`workflow_dispatch`, artifact `lembo-msix-microsoft-store`).
- **Sicurezza & Google OAuth (`src-tauri/src/secure_store.rs`):** DPAPI (`__wdiDpapiV1`) su `google_oauth.json`, `google_client_config.json`, `translator_config.json`; OAuth migrato sul progetto Cloud ufficiale **`Lembo`** (mantenere attivo `win-dynamic-island` finché `0.77.2.0` resta in uso).
- **GitHub Pages (`/docs`):** `lembo-docs-media-site-v2.zip` (`docs/index.html` con percorsi `media/`, `18` widget, `6` in evidenza + galleria filtrabile da `13` screenshot immersivi `16:9` + lightbox completo + `crop_immersive_1920.py`). `PRIVACY.md` e `docs/PRIVACY.md` già allineati a DPAPI, audio locale e *Feedback e Supporto*.
- **Novità incluse in `0.77.4.0` (rispetto a `0.77.3.0`):**
  - **Rinomina binario interno:** `win-dynamic-island.exe` → **`lembo.exe`** su 8 file (0 residui, nome **`Lembo`** nel Mixer Volume di Windows).
  - **Ottimizzazione prestazioni Media / *Vetro Liquido* (Lotto 3 — Patch 1, 3, 4):**
    - Sfondo ambient Media pre-ridotto `156×68` (`blur-md saturate-125`, `scale-[4.2]`, zero `wdi-cover-breathe` infinita).
    - Rimossi doppio `backdrop-filter` da `.wdi-accent-card` / `.wdi-accent-tile` / `.wdi-accent-dashed` in *Vetro Liquido* (`src/index.css`).
    - Rimosso filtro SVG `wdi-liquid-caustic-disp` (`feTurbulence` + `feDisplacementMap`) da `NotchBackdropSvg.tsx`, smontaggio automatico `<rect>` caustico (`onAnimationEnd` + fallback `2600 ms`) e `wdi-liquid-goo` condizionale al solo morph Ultra-compatta.
    - Throttle `~30 fps` (`32 ms`) + isolamento `contain: layout style` / `translateZ(0)` su `WavyProgressBar.tsx`; ticker avanzamento `250 ms` in `Lembo.tsx` e `useLocalMedia.ts`.
    - Benchmark verificato su `lembo.exe` ricompilato (`14:45:11`, `60Hz+60Hz`, 8 core, *Vetro Liquido* + *Effetti vetro* + *Animazioni* ON): CPU **`1,71%`** 8c (`13,67%` 1C), GPU **`1,33%`**, WS **`602,5 MB`** / Priv **`306,1 MB`** (`WV2:GPU` `-112,2 MB` WS vs exe non ricompilato; vs baseline `S1 media-live`: CPU **`-79,7%`**, GPU **`-95,1%`**, WS **`-25,4%`**, Priv **`-47,0%`**).
  - **Code-splitting & bundle (`punto5-final-v2` + `hls-lazy-load`):** `manualChunks` in `vite.config.ts` (`vendor-hls`, `vendor-motion`, `vendor-tauri`, `vendor-react`) + `import("hls.js")` dinamico con cache modulo e guardia `hlsLoadingRef` in `src/hooks/useWebRadio.ts` (`-598,94 kB` raw / `-187,01 kB` gzip dal JS iniziale).
  - **Impostazioni & leggibilità UI (`settings-660px` + `lotto3-settings-polish` + `lotto3-perf-ui`):** breakpoint `md:` su 7 sezioni per larghezza minima `660px`, toggle privacy persistente per nascondere la foto profilo Google (`wdi_hide_google_avatar_v1` in `SettingsWindow.tsx`), card *Schermo di ancoraggio* a larghezza piena con 1 solo monitor (`BarSettingsSection.tsx`), opacità placeholder alzata a `0.8` (globale in `src/index.css` + esplicita in `FeedbackSupport`, `Clipboard`, `News`, `Translator`, `Drive`).
  - **Diagnostica (`profile-idle.ps1`):** esportazione dettagli per ruolo processo in `wdi-idle-profile-details.csv`.

## 3. Chiusura `Lembo 0.77.4.0` e backlog `0.78+`
1. **Chiusura e invio `Lembo 0.77.4.0`:**
   - Estrarre in `C:\Dev` anche `lembo-patch-v218-hls-lazy-load.zip` (se non ancora estratta) e **`lembo-patch-v218-release-0.77.4.0.zip`**.
   - Eseguire in `C:\Dev\win-dynamic-island`:
     `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `cargo check --manifest-path src-tauri/Cargo.toml` (aggiorna `src-tauri/Cargo.lock` a `lembo` `0.77.4`), `cargo test --manifest-path src-tauri/Cargo.toml --lib`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `npm run typecheck`, `npm test`, `npm run build` (verificando che `dist/index.html` non precarichi `vendor-hls`).
   - Test sideload/runtime consigliato (`lembo.exe`, Mixer Volume **`Lembo`**, `LemboStartupTask`, stazione radio HLS `.m3u8` + cambio rapido MP3/AAC, toggle privacy avatar Google).
   - Commit (includendo **`src-tauri/Cargo.lock`**), push su `main`, migrazione `/docs/screenshots` → `/docs/media` se non ancora eseguita, generazione **`Lembo_0.77.4.0_x64.msix`** (senza `-SelfSignTest`) e invio su Partner Center con *Novità* e *Notes for certification* (`it-IT` + `en-US`).
2. **Backlog tecnico (`0.78+` / `1.0.0.0`):**
   - **Blocco B — Patch B4b (`lembo-patch-0.78-b4b-final-i18n.zip`, CHIUSURA BLOCCO B):** `i18n` IT/EN esteso ai restanti `30` file UI (`Lembo`, `LemboActiveWorkspace`, `PluginIcon`, `Media`/`MediaPlayerColumn`/`LocalQueueColumn`/`WebRadioColumn`, `Volume`, `Meetings`, `Drive`, `Clipboard`, `DropShelf`, `Screenshot`, `QuickActions`, `SystemTelemetry`/`SysMon`/`Network`/`Battery`, `Calendar` + `calendar/*`, `Dashboard`, `Pomodoro`, `Spotlight`, `WhatsApp`, `Translator`, `News`, `Weather`, `FeedbackSupport`); totale **`1.402` chiavi IT/EN** (`+573` vs B4a). `FocusWidget` e `ClipboardDropShelfWidget` lasciati invariati (wrapper privi di testo).
   - **Blocco B — Patch B4a (`lembo-patch-0.78-b4a-widgets-i18n.zip`, verificata verde su Windows):** fix 2x `Ripristina predefiniti` in `NewsSettingsSection.tsx`; `i18n` IT/EN su `UltraCompactPills`, `NotesWidget`, `KaraokeStageColumn`, `FileToolsWidget` + `filetools/*` (`TOOL_CARDS` preservato, `parentFolderName` con fallback opzionale).
   - **Blocco B — Patch B3 (`lembo-patch-0.78-b3-settings-guide-tray-i18n.zip`, verificata verde su Windows):** `i18n` IT/EN esteso a **tutte** le Impostazioni (`MediaProductivitySettings` restanti 5 sezioni, `WebRadioSettingsCard`, tutte le 11 `utilities/*`), `GuideSection` + `guideChapters` (13 capitoli via `getGuideChapters(locale)`), e **System Tray Rust** (`set_tray_locale` in `tray.rs` + `lib.rs`, sync in `src/i18n/index.ts` e `Lembo.tsx`, +2 test unitari Rust -> `187` attesi).
   - **Blocco B — Patch B2.1 (`lembo-patch-0.78-b2.1-motion-presets-i18n.zip`):** localizzati anche gli `8` preset di animazione (`label` + `description`; badge EN lasciati invariati) in `AppearanceMotionTab.tsx`, portando i dizionari IT/EN a `356` chiavi (`motionPresets.ts` lasciato intatto).
   - **Blocco B — Patch B2 (`lembo-patch-0.78-b2-appearance-telemetry-google-i18n.zip`):** `i18n` IT/EN esteso a `AppearanceSettingsSection` + tutti i 5 componenti `settings/appearance/*` (7 skin + 6 accenti + preset trasparenza/ombra/zoom/effetti Acrylic & GPU), `TelemetrySettingsSection.tsx` e `GoogleAccountModal.tsx`.
   - **Blocco B — Patch B1 (`lembo-patch-0.78-b1-media-edge-bar-and-i18n.zip`, pronta per verifica):** toggle `showEdgeProgressBar` (**off default**) in *Impostazioni → Media Player* che ferma i ticker `1000 ms` su `LemboActiveWorkspace` e `UltraCompactPill` (Pomodoro invariato); `tests/i18n.test.mjs` + `tsconfig.test.json`; `i18n` IT/EN esteso a `IslandOverflowDrawer`, `IslandExpandedPanel`, `SystemHudStrip`, `UltraCompactPill`, `Bar`, `Pills`, `Appearance` (tablist), `Automation`, `System`, `Radio`, `Media` (card Media Player) e `About`.
   - **Blocco B — Patch B0 (`lembo-patch-0.78-b0-i18n-core.zip`, verificata verde):** core `src/i18n/` + selettore `Auto | IT | EN` in `SettingsSidebar.tsx` + `SettingsWindow.tsx`.
   - **Blocco A — Patch A2 (`lembo-patch-0.78-refactor-a2-settings-webradio.zip`):** split di `SettingsWindow.tsx` (`settings/settingsWindowHelpers.ts`, `settings/SettingsSidebar.tsx`) e di `useWebRadio.ts` (`radio/radioTypes.ts`, `radio/hlsLoader.ts`, `radio/hlsStreamRunner.ts`, `radio/mp3WebAudioPipeline.ts`, `radio/mp3MsePipeline.ts`, `radio/useRadioMediaSession.ts`).
   - **Blocco A — Patch A1 (`lembo-patch-0.78-refactor-a1-lembo-widgets.zip`, verificata verde su Windows):** rinomina `DynamicIsland.tsx` → `Lembo.tsx` (+ `island/lemboTypes.ts`, `island/LemboActiveWorkspace.tsx`, `scripts/rename-dynamic-island-to-lembo.ps1` per aggiornare `src/App.tsx` e rimuovere `DynamicIsland.tsx`); split di `FileToolsWidget.tsx`, `CalendarWidget.tsx` e `useLocalMedia.ts`.
   - Localizzazione UI (`i18n` IT/EN) per rimuovere la nota solo-italiano sullo Store.
   - Placeholder espliciti residui / vista estesa Calendario `⤢` (`CalendarWidget.tsx`, `SpotlightWidget.tsx`, `NotesWidget.tsx`, `WhatsAppWidget.tsx`, `WeatherWidget.tsx`).
   - Refactoring moduli `> 1.000` righe + test unitari sui 3 wrapper Rust (`http_client.rs`, `tray.rs`, `vibrancy.rs`).
   - Feature opzionali: *Color Picker*, *File Basket*, monitor download `.crdownload`/`.part`, registrazione schermo/GIF, teleprompter, modalità monitor attivo.
