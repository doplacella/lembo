# Stato Progetto — Lembo (ex Win Dynamic Island)

*Ultimo aggiornamento: 28 dicembre 2026 (`Lembo 0.77.2.0` live su Microsoft Store; sorgenti `v218 / 0.77.3.0` pronti per verifica locale finale, build MSIX e invio su Partner Center)*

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
  - Versione live sullo Store: **`0.77.2.0`** (`NotSigned` pre-invio, `3,96 MB`, SHA-256 `367D1BC10D005A1AB9B9AF31BE63F953E851DCFDCDAE461CCCB1C771BCC012FB`).
  - Versione sorgenti correnti: **`0.77.3` / `0.77.3.0`** (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/src/http_client.rs`, `AboutSection.tsx`, `SettingsWindow.tsx`, `packaging/msix/AppxManifest.xml`).
- **Convenzione testi Partner Center:** fornire sempre *Novità* e *Notes for certification* in **Italiano (`it-IT`)** e **Inglese (`en-US`)**.
- **Identificativo app / AppData Windows:** `com.architect.dynamicisland` (in MSIX virtualizzato sotto `%LOCALAPPDATA%\Packages\<PackageFamilyName>\LocalCache\Roaming\com.architect.dynamicisland`).
- **Nome binario interno:** `win-dynamic-island.exe` (mantenuto per compatibilità con `Cargo.toml`, `AppxManifest.xml`, `build-msix.ps1`, `.vscode/launch.json` e `profile-idle.ps1`).
- **Stack:** Tauri 2 (`tauri 2.13.1`), Rust (edition 2021, `tokio` senza feature `"fs"`, `windows 0.58.0` con `"ApplicationModel"`, `base64 = "0.22"`), React 19, TypeScript `~5.7.2`, Vite 6, Tailwind CSS v4, `motion 12`, `hls.js 1.5.17`. `tauri-plugin-updater` e `@tauri-apps/plugin-updater` rimossi in `v217`.
- **Moduli widget (`18`):** `dashboard`, `spotlight`, `translator`, `news`, `media`, `volume`, `meetings`, `calendar`, `drive`, `clipboard`, `filetools`, `whatsapp`, `screenshot`, `notes`, `weather`, `quickactions`, `sysmon`, `support` (`enabled: false` per default).
- **Metriche attese (`v218 / 0.77.3.0`):** `177` comandi Rust univoci in `generate_handler!`, `177` `#[test]`/`#[tokio::test]` Rust, `136` test unitari frontend (`tests/*.test.mjs`).
- **Convenzioni patch:**
  - Elencare esplicitamente file nuovi, file sostituiti, file da rimuovere e file non toccati.
  - Non sovrascrivere `.git`, `.env`, `node_modules`, `src-tauri/target`.

## 2. Stato consolidato (`v218 / 0.77.3.0`)
- **CI GitHub Actions:** `.github/workflows/build-lembo.yml` (`Build Lembo`, `cargo fmt --check` bloccante, `clippy --all-targets -- -D warnings`, `actions.lock` allineato) + `.github/workflows/build-msix.yml` (`workflow_dispatch`, artifact `lembo-msix-microsoft-store`).
- **Sicurezza & Google OAuth (`src-tauri/src/secure_store.rs`):**
  - Cifratura a riposo con **Windows DPAPI** (`CryptProtectData` / `CryptUnprotectData`, `CRYPTPROTECT_UI_FORBIDDEN`, envelope `__wdiDpapiV1`) per `google_oauth.json`, `google_client_config.json` e `translator_config.json`.
  - Migrazione OAuth completata sul progetto Google Cloud ufficiale **`Lembo`** (mantenere attivo il vecchio progetto `win-dynamic-island` finché `0.77.2.0` resta in uso dagli utenti).
- **GitHub Pages (`/docs`):** `docs/index.html` con URL Store `9PGLG0VFZ2R1` e mockup hero `Laptop.png` (`320px`, `640×355` RGBA lossless); `PRIVACY.md` e `docs/PRIVACY.md` allineati a DPAPI, audio locale e widget `Feedback e Supporto`.
- **UI/UX e funzionalità `v218`:**
  - **Media Player & Coda locale (`local_media.rs`, `useLocalMedia.ts`, `MediaWidget.tsx`, `KaraokeStageColumn.tsx`):** pannello `620px` (`592px` interni × `256px` / `h-64`), copertina `100×100px`, 6 comandi uniformi, zero pallini interni al pannello Media, Karaoke **Stile B (`Spotlight Focus`)**, griglia Web Radio 4 colonne persistente, esclusività audio a 3 vie (`media_pause` in `smtc.rs`/`lib.rs`), fix falso errore a coda vuota (`audio.removeAttribute("src"); audio.load();`).
  - **Divisori incisi `2px` (`EtchedDivider.tsx`):** applicati in tutti i pannelli (incluso `WeatherWidget.tsx` con `.wdi-weather-etched`) e nelle Impostazioni.
  - **Tooltip globali a tema HUD Volume (`GlobalTooltip.tsx`):** sostituiscono i tooltip nativi seguendo polarità/finitura della superficie e `--wdi-accent`; rimosso `"(trascina per riordinare)"` dai tooltip della barra principale; applicate e uniformate le `32` modifiche ai tooltip (compreso `DR3` → `"Aggiungi in Clipboard"`).
  - **Menu Impostazioni, Titoli e Guida:** gruppi sidebar `Sistema`, `Panoramica`, `Multimedia` (con `Web Radio`), `Produttività`, `Utilità`, `Sistema`; nomi widget e `GuideSection.tsx` riallineati (`News`, `Volume`, `Riunioni`, `File Recenti e Google Drive`, `Clipboard`, `Focus (Note e Timer)`, `Meteo`, `Azioni rapide`, `Sistema e Batteria`, `Spotlight`); rimosso `<h1>` da `TelemetrySettingsSection.tsx`; rimosso toggle morto `showLyrics` da `MediaProductivitySettings.tsx` / `constants.ts` / `DynamicIsland.tsx` (lasciato campo opzionale legacy in `types/plugins.ts` e `preferencesCore.ts` per compatibilità backup JSON); rimosso elenco widget dalla card *Modifica ordine* in `BarSettingsSection.tsx` (rimane solo titolo, descrizione e *Ripristina ordine*) e pulizia hook `useSettingsTileReorder` in `SettingsWindow.tsx` / `context.ts`.
  - **Resilienza:** introdotto `src/components/ui/PanelErrorBoundary.tsx` a protezione di ogni widget in `IslandExpandedPanel.tsx`.
  - **18° widget opzionale `Feedback e Supporto` (`support`, `enabled: false`):** `src/data/guideChapters.ts` (guida condivisa), `src/utils/supportCore.ts` + `tests/supportCore.test.mjs`, `FeedbackSupportWidget.tsx` (fix `BarSurfaceTheme`), `SupportSettingsSection.tsx`, `src-tauri/src/plugins/support.rs` (`open_support_uri` allowlist stretta, `get_support_diagnostics`, `fetch_store_reviews` con cache `24h` in `store_reviews_cache.json` e fix `scan_embedded_number`).

## 3. Coda aperta / prossimi passi
1. **Chiusura rilascio `Lembo 0.77.3.0`:**
   - Estrarre `lembo-patch-v218-section1-cleanup-v2.zip`, `lembo-patch-v218-quality-split-tests.zip`, `lembo-patch-v218-ux-media-notch.zip` e `lembo-patch-v218-static-weather-icon.zip` (e rimuovere opzionalmente il file orfano `src/hooks/useSettingsTileReorder.ts` con `git rm`).
   - Eseguire in locale `cargo fmt`, `npm run typecheck`, `npm test` (`136`), `npm run build`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --lib` (`177`), verificando `src-tauri/Cargo.lock` aggiornato a `0.77.3`.
   - Testare in runtime svuotamento coda locale, `GlobalTooltip`, `Feedback e Supporto → Recensioni` (piano B `docs/store-reviews.json` se lo Store serve i rating solo via JS client-side), *Modifica ordine* semplificato in *Barra e Monitor*.
   - Generare `Lembo_0.77.3.0_x64.msix` (senza `-SelfSignTest`) e inviarlo su Partner Center pubblicando contestualmente `PRIVACY.md` e `docs/PRIVACY.md`.
2. **Pulizie / asset opzionali:**
   - Migrato `/docs` a `docs/media/` (`lembo-docs-media-site-v2.zip`, 13 screenshot immersivi `16:9` + `crop_immersive_1920.py`), `cache: 'npm'` già attivo in `build-lembo.yml`, scheda `en-US` inserita su Partner Center.
3. **Backlog tecnico (`0.78+` / `1.0.0.0`):**
   - Localizzazione UI (`i18n` IT/EN) e `manualChunks` opzionale in `vite.config.ts` (code-splitting `SettingsWindow` già applicato in `src/App.tsx`).
   - Test unitari Rust residui solo sui `3` wrapper infrastrutturali (`vibrancy.rs`, `tray.rs`, `http_client.rs`).
   - Refactoring moduli `> 1.000` righe (`webradio.rs`, `DynamicIsland.tsx`, `useWebRadio.ts`, `acrylic.rs`, `smtc.rs`, `lib.rs`, `local_media.rs`, `SettingsWindow.tsx`, ecc.).
   - Micro-residui: rinomina `win-dynamic-island.exe` → `lembo.exe` completata e verificata (0 residui, Mixer Volume OK); `is_multiple_of` in `smtc.rs:1106` mantenuto per compatibilità `clippy` Rust 1.87+.
   - Icona Meteo statica in barra principale (`lembo-patch-v218-static-weather-icon.zip`): `PluginIcon.tsx` usa la nuvola monocromatica duotone statica (come `SidebarStaticPluginIcon` in `shared.tsx`); solo la pillola Ultra-compatta (`UltraWeatherPill`) mostra le condizioni meteo reali con `weatherIconStyle` (pannelli interni invariati); aggiornata la descrizione in `WeatherSettingsSection.tsx`.
   - Rifiniture UX Lotto 2 applicate (`lembo-patch-v218-ux-media-notch.zip`): anteprima temporale hover/drag su `WavyProgressBar.tsx`, *blur-crossfade* titolo/artista in `MediaPlayerColumn.tsx`, `NotchBottomProgress.tsx` sul bordo inferiore notch/Ultra-compatta, `CompactMiniWaveform.tsx` SVG/CSS a 0% FFT in `UltraMediaPill` (LED arancione microfono in `PluginIcon.tsx` mantenuto).
   - **Lotto 3 — Patch 1 (`lembo-patch-v218-lotto3-perf-ui.zip`, pronta per `0.77.4.0`):** sfondo ambient Media ridotto a `156×68` con `blur-md` scalato GPU `4.2×` (rimossa `wdi-cover-breathe` infinita e `blur-3xl`, CORS-safe), cap ~`30 fps` (`32 ms`) sul loop `rAF` di `WavyProgressBar.tsx`, opacità placeholder alzata a `0.8` in `FeedbackSupportWidget.tsx`, `ClipboardWidget.tsx`, `NewsWidget.tsx`, `TranslatorWidget.tsx` e regola globale `.wdi-surface-* :is(input, textarea)::placeholder` in `src/index.css`.
   - **Lotto 3 — Patch 5 (`lembo-patch-v218-hls-lazy-load.zip`, pronta per `0.77.4.0`):** convertito `import Hls from "hls.js"` in `import type Hls from "hls.js"` + dynamic `import("hls.js")` con cache modulo (`loadHlsConstructor()`, reset in `.catch`) e guardia anti-race `hlsLoadingRef` in `src/hooks/useWebRadio.ts`. Rimuove `vendor-hls` (`598,94 kB` / `187,01 kB` gzip) dal caricamento iniziale della barra.
   - **Lotto 3 — Patch 4 (`lembo-patch-v218-lotto3-liquid-svg-perf.zip`, verificata su `lembo.exe` ricompilato alle `14:45:11`: CPU `1,71%` 8c, GPU `1,33%`, WS `602,5 MB`, Priv `306,1 MB`):** rimosso il filtro SVG `wdi-liquid-caustic-disp` (`feTurbulence` + `feDisplacementMap`) in `NotchBackdropSvg.tsx` che restava montato permanentemente in `fxSvgRef` a pannello aperto (test `Effetti vetro OFF` su PID `35504`: CPU `-61,5%`, GPU `4,40%` → `1,67%`, `WV2:GPU` WS `-104,1 MB`, `WV2:Renderer` `-15,73 pp`), aggiunto smontaggio automatico del `<rect>` caustico (`onAnimationEnd` + fallback `2600 ms`), condizionato `<filter id="wdi-liquid-goo">` al solo morph Ultra-compatta e rimossi gli ultimi `backdrop-filter: blur(6px)` da `.wdi-accent-tile` / `.wdi-accent-dashed` in `src/index.css`.
   - **Lotto 3 — Patch 3 (`lembo-patch-v218-lotto3-media-perf-v2.zip`, applicata):** rimosso il doppio `backdrop-filter` da `.wdi-accent-card` in *Vetro Liquido* (`src/index.css`, sostituito da gradiente speculare leggero perché `HostBackdropBrush` sfoca già il desktop — Test 1 ha confermato il crollo GPU `7,00%` → `0,00%` e WS `WV2:GPU` `-139,7 MB`), alzati i ticker di avanzamento da `100 ms`/`120 ms` a `250 ms` (`DynamicIsland.tsx`, `useLocalMedia.ts` — Test 2 ha mostrato CPU invariata con animazioni spente) e isolato il layer `<svg>` di `WavyProgressBar.tsx` (`contain: layout style` + `translateZ(0)` senza ritagliare la pillola hover). Test 3 (`Coda locale` vs `Karaoke` / Mixer Volume **`Lembo`**) confermato OK.
   - **Lotto 3 — Patch 2 (`lembo-patch-v218-lotto3-settings-polish.zip`, pronta per `0.77.4.0`):**
     - **Privacy foto profilo Google (`SettingsWindow.tsx`):** aggiunto pulsante occhio/occhio-barrato accanto ad *Accesso eseguito* (`localStorage` `wdi_hide_google_avatar_v1`, backup automatico) che sostituisce la foto con il badge iniziale sull'accento attivo.
     - **Troncamento monitor (`BarSettingsSection.tsx`):** con 1 solo monitor la card occupa il 100% della larghezza (`md:grid-cols-2` solo con `>= 2` monitor), più `gap-2` e `title={mon.label}`.
     - **Placeholder (`DriveWidget.tsx`):** esteso esplicitamente `placeholder:opacity-80` (tutti i 5 widget in patch delta sono allineati, oltre alla regola CSS globale in `src/index.css`).
   - **Promemoria residui che richiedono i sorgenti dal repo locale (`0.77.4+`):**
     - **Placeholder espliciti residui / feature widget:** allegare `CalendarWidget.tsx` (anche per eventuale vista estesa `⤢` / Reminders), `SpotlightWidget.tsx`, `NotesWidget.tsx`, `WhatsAppWidget.tsx`, `WeatherWidget.tsx`.
     - **Landing page (`docs/index.html`):** rivedere i testi italiani duplicati e potenziare il lightbox screenshot.
   - Feature opzionali residue: vista estesa Calendario `⤢` / Reminders, *File Basket*, *Color Picker*, monitor download `.crdownload`/`.part`, registrazione schermo/GIF, teleprompter, modalità monitor attivo.

## 4. Troubleshooting e comandi rapidi (PowerShell)
```powershell
Set-Location "C:\Dev\win-dynamic-island"
cargo fmt --manifest-path src-tauri/Cargo.toml
npm run typecheck
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --lib
```
- **Scope OAuth richiesti:** `calendar.events`, `calendar.calendarlist.readonly`, `drive.readonly`, `contacts.readonly`, `gmail.readonly`, `userinfo.email`, `userinfo.profile`.
- **Priorità credenziali Google OAuth (`src-tauri/src/plugins/google/auth.rs`):** 1) `%APPDATA%\com.architect.dynamicisland\google_client_config.json`, 2) env `GOOGLE_CLIENT_ID`, 3) `option_env!` da GitHub Secrets.
