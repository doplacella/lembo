Patch Lembo 0.84 — Pannello File/Drive 3 colonne (820 px), icone/miniature, fix Download e barra ondulata nei pannelli
=======================================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: patch 0.83 gia' applicata (incl. 0.81b + lembo-fix-downloads-081b-fmt.zip e 0.82).
Zero nuove dipendenze Rust/npm, zero nuovi comandi Rust (riusa `get_launcher_icons`), zero modifiche
a `Cargo.toml`, `PRIVACY.md` o alle pillole Ultra-compatte (`UltraCompactPills.tsx` invariato).

Novita' principali:
1. Diagnostica & fix download (`src-tauri/src/plugins/downloads.rs`):
   - **Rimozione automatica file eliminati/spostati:** `update_from_snapshot` filtra ora
     `recent_completed` sui file effettivamente presenti in `Downloads` (solo quando `read_dir`
     riesce, cosi' eventuali errori transitori non svuotano la lista).
   - **Riconoscimento Chrome in italiano e canali extra:** `is_unconfirmed_temp_name` include
     `"non confermato "`, `discover_chromium_history_paths` aggiunge `Chrome Beta/Dev/Canary` ed
     `Edge Beta/Dev` (+ check `History` diretto in `User Data`), `MAX_CHROMIUM_PROFILES` 12 -> 16,
     `LIMIT` query 50 -> 80.
   - **Fallback basename & resilienza SQLite:** `match_chromium_row` prova prima i path completi
     (`current_path`, `target_path`) e poi il nome file base (alias/junction/OneDrive);
     `copy_file_bounded` ritenta 3 volte su lock transitori (40 ms, via `copy_file_bounded_once`);
     `open_v2` ripiega su `SQLITE_OPEN_READONLY` se l'apertura RW fallisce.
   - **Diagnostica trasparente nel tooltip:** `progress_source` riporta sempre il motivo esatto
     in caso di mancato aggancio (`disk · off`, `disk · no-dll`, `disk · no-db`, `disk · copy-err`,
     `disk · open-err:<code>`, `disk · sql-err:<code>`, `disk · no-match`, `<browser> · zero-total`)
     oppure il nome del browser (`chrome`, `edge`, `brave`, `vivaldi`, `opera`, `operagx`).
   - +2 nuovi test unitari Rust (`removes_completed_download_when_deleted_from_disk`,
     `recognizes_italian_unconfirmed_and_falls_back_to_basename`).

2. Pannello `File Recenti e Google Drive` a 3 colonne (`820 px`):
   - `constants.ts`: nuovo `DRIVE_PANEL_WIDTH = 820` restituito da `getPluginTabWidth("drive", ...)`.
   - `DriveWidget.tsx`: **Download** (sx) | `EtchedDivider` | **File locali** (centro) |
     `EtchedDivider` | **Google Drive** (dx).
   - Chip **`% reale`** (`Exact %`) 1-clic nell'header della colonna *Download* collegato a
     `liveActivityPrefs.chromiumDownloadProgress` tramite `savePrefJson` (resta OFF di default
     in `preferencesCore.ts` in linea con `PRIVACY.md`).
   - Nuovo hook `src/hooks/useFileIcons.ts`: usa `get_launcher_icons(..., includeImageThumbs: true)`
     con cache in memoria (max 256) e batch da 32 per mostrare icone reali Windows e miniature
     `24x24` per le immagini (`png`/`jpg`/`jpeg`/`bmp`/`webp`).

3. Barra ondulata condivisa (`WavyLinearProgress.tsx` + `wavyPathCore.ts`):
   - **Animata (~30 fps via ref, o guidata da `effectivePosMs`):** Download attivi (`DriveWidget`),
     elaborazione batch (`FileToolsWidget`), avanzamento verso sincronizzato (`KaraokeStageColumn`).
   - **Statica leggera (zero loop `rAF`):** *Day Progress* (`DashboardWidget`), periferiche Bluetooth
     (`BatteryWidget`), tile CPU/RAM/Disco/Rete/Latenza/Batteria + dischi extra (`SysMonWidget`),
     `SystemHudStrip` (`overlay` e `notch`), range temperature 7 giorni (`WeatherWidget`).
   - **Invariate:** `UltraCompactPills.tsx`, `UltraCompactPill.tsx`, `MediaPlayerColumn.tsx`,
     `NotchBottomProgress.tsx`.

File inclusi (18 + questa nota = 19 voci):
- [MOD] src-tauri/src/plugins/downloads.rs (+2 #[test] Rust)
- [MOD] src/components/island/constants.ts (`DRIVE_PANEL_WIDTH = 820`)
- [NEW] src/utils/wavyPathCore.ts + [NEW] tests/wavyPathCore.test.mjs (+3 test FE)
- [MOD] tsconfig.test.json (include `src/utils/wavyPathCore.ts`)
- [NEW] src/components/ui/WavyLinearProgress.tsx
- [NEW] src/hooks/useFileIcons.ts
- [MOD] src/components/plugins/DriveWidget.tsx (3 colonne + icone/miniature + wavy + `% reale`)
- [MOD] src/components/island/LemboActiveWorkspace.tsx (forward `chromiumProgressEnabled` / toggle)
- [MOD] src/components/plugins/FileToolsWidget.tsx
- [MOD] src/components/plugins/DashboardWidget.tsx
- [MOD] src/components/plugins/BatteryWidget.tsx
- [MOD] src/components/plugins/SysMonWidget.tsx
- [MOD] src/components/plugins/media/KaraokeStageColumn.tsx
- [MOD] src/components/island/SystemHudStrip.tsx
- [MOD] src/components/plugins/WeatherWidget.tsx
- [MOD] src/i18n/messages/it.ts & en.ts (+6 chiavi -> 1.478 chiavi IT/EN)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 191 (invariati)
- Test Rust --lib: 213 (211 + 2)
- Test frontend: 161 (158 + 3)
- Chiavi i18n IT/EN: 1.478 (1.472 + 6)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Apri *File Recenti e Google Drive*: verifica larghezza 820 px, 3 colonne bilanciate, icone
     reali e miniature sulle immagini in *File locali* e nei download completati.
  2. Nella colonna *Download*, clicca il chip `% reale` (se spento) e avvia un download in Chrome
     normale (con `Content-Length`): passa il mouse sulla riga per leggere `[chrome]` o eventuale
     codice diagnostico `[disk · ...]` tra parentesi quadre.
  3. Elimina un file scaricato dalla cartella *Download*: verifica la rimozione automatica della voce.
  4. Controlla la coerenza visiva della barra ondulata in Download, FileTools, Karaoke, Dashboard,
     Batteria BT, Sistema, Meteo 7 giorni e HUD (e che le pillole Ultra restino a riempimento pieno).
