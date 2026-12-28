Lembo - Patch 0.78+ Blocco B3 (Chiusura i18n IT/EN: tutte le Impostazioni, Guida 13 cap., System Tray)
========================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO B0 + B1 + B2 + B2.1 (it.ts, en.ts, Lembo.tsx e HANDOFF.md partono
dallo stato post-Patch B2.1).

File inclusi (22 file sorgente/doc + questa nota):
1. System Tray multilingua (Rust + sync FE)
   - [MOD] src-tauri/src/tray.rs: normalize_tray_locale, resolve_tray_labels, build_tray_menu,
           comando #[tauri::command] set_tray_locale (ricostruisce menu su tray_by_id("wdi-tray")),
           +2 test unitari offline (6 test in tray.rs -> 187 test Rust --lib attesi).
   - [MOD] src-tauri/src/lib.rs: import e registrazione di set_tray_locale in generate_handler! (178 comandi).
   - [MOD] src/i18n/index.ts: syncTrayLocale() protetto da "__TAURI_INTERNALS__" in window con deduplica.
   - [MOD] src/components/Lembo.tsx: chiamata useI18n() per sincronizzare la tray gia' all'avvio.
2. Dizionari IT/EN
   - [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
           Estesi da 356 a 689 chiavi tipizzate (parita' esatta e placeholder verificati).
3. Guida interattiva (13 capitoli)
   - [MOD] src/data/guideChapters.ts: aggiunto GUIDE_CHAPTERS_EN + getGuideChapters(locale)
           (GUIDE_CHAPTERS e valori category interni mantenuti invariati per retrocompatibilita').
   - [MOD] src/components/GuideSection.tsx: UI, ricerca e categorie localizzate IT/EN.
4. Impostazioni Media, Produttivita' & Web Radio
   - [MOD] src/components/settings/MediaProductivitySettings.tsx
           (Volume, Meetings, Calendar, File Recenti & Google Drive, FileTools; invariato %APPDATA%\Microsoft\Windows\Recent)
   - [MOD] src/components/WebRadioSettingsCard.tsx (etichette, catalogo Radio-Browser, form, editor e badge)
5. Tutte le 11 sotto-sezioni in src/components/settings/utilities/
   - Spotlight, Support, Screenshot, QuickActions, ClipboardDropShelf, Focus, Weather, Translator,
     Contacts (incluso toLocaleString locale-aware), News, Dashboard.
6. [MOD] HANDOFF.md

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b3-settings-guide-tray-i18n.zip" -DestinationPath "C:\Dev" -Force
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  npm run typecheck
  npm test
  npm run build
