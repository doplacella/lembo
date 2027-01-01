Patch Lembo 1.15 — Fix Popover Karaoke, Launcher mazzo, Pomodoro righello, Volume EQ, Toggle verticali
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.14 (`lembo-patch-1.14.zip`).
Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json`, `index.html` di Vite/Tauri.

Novita' incluse:
1. **Fix spostamento e resize `KaraokePopover.tsx`:**
   - Allineato a `FloatingWidgetPopover.tsx`: `setPointerCapture` con fallback su `window`, soglia
     di attivazione `3 px`, **espansione temporanea di `update_popover_interactive_bounds` a tutto il
     canvas `(0, 0, innerWidth, innerHeight)`** durante drag/resize (elimina click-through Win32 su
     movimenti rapidi), aggiornamenti fluidi via `requestAnimationFrame` su DOM diretto, controllo
     `ev.buttons === 0`, listener `blur` e `pointercancel`, ripristino posizione con `↺` o doppio
     clic sull'header, e sospensione di `scrollIntoView` durante l'interazione.
   - Nota: essendo un portal `position: fixed`, il popover resta confinato al canvas WebView2
     principale (`1360x760 px` centrato in alto). Per portarlo fuori dal canvas servirebbe una
     seconda finestra Tauri nativa dedicata.

2. **Widget `LauncherModuleCard.tsx` — mazzo orizzontale sovrapposto con ombre:**
   - Layout piatto orizzontale (`translateY(0)`, zero rotazione) con card squircle sovrapposte,
     ombra direzionale su ogni icona, oscuramento progressivo (`brightness`) e maschera sfumata su
     entrambi i bordi sinistro e destro.
   - **`1x1`:** `3` icone visibili (`46 px`, `pitch 28 px`).
   - **`2x1`:** `5` icone visibili (`48 px`, `pitch 35 px`).
   - **`3x1`:** `7` icone visibili (`50 px`, `pitch 38 px`).
   - Drag orizzontale, rotella mouse, tastiera `<- / ->`, click laterale per centrare, click al
     centro per lanciare, tick tattile opzionale.

3. **Widget `PomodoroWidget.tsx` — rimosso `2x3` + nuova barra righello:**
   - Eliminato `2x3` da `panelLayoutCore.ts` (`allowedSpans: ["1x1", "2x1", "2x2"]`, `maxRowSpan: 2`)
     e aggiornato `tests/panelLayoutCore.test.mjs`. Eventuali layout salvati `2x3` si adattano a `2x2`.
   - Nuova barra righello interattiva (ambra caldo a sinistra, puntatore centrale verticale bianco
     alto con sporgenza, grigio a destra, numeri ogni 5 min sotto e fade laterale) usata in
     **`1x1`, `2x1` e `2x2`**.
   - Fix riaggancio listener `wheel` non-passive quando il widget cambia dimensione (`[stepMinutes, colSpan, rowSpan]`).
   - Riga di riepilogo sessioni mantenuta **solo in `2x2`**.

4. **Widget `VolumeModuleCard` (`2x1`) — equalizzatore spettro reale:**
   - Riusa `SpectrumCanvas` del pannello Volume (16 bande, gradiente cyan/sky/emerald, riflesso e
     peak-hold), collegato a `volumeSpectrum` in `LemboActiveWorkspace.tsx` e `ModularPanelGrid.tsx`.
   - Attiva/disattiva `set_volume_spectrum_active` via IPC solo quando la card `2x1` e' montata e
     `showSpectrum` e' attivo (toggle aggiunto in `VolumeSettingsPopover`).

5. **Widget `QuickTogglesModuleCard` — interruttori verticali + Modalita' lettura + Tema:**
   - Interruttori verticali a pillola minimal: cursore scuro in basso con icona chiara (OFF),
     capsula luminosa con cursore nero in alto (ON), **4** switch su `1x1` (`18 px`, `gap 4 px`
     = `84 px` esatti) e fino a **6** su `2x1` (`26 px`, `gap 6 px` = `186 px` esatti).
   - **Modalita' lettura (filtro caldo reale Windows):** nuovi comandi Rust `get_reading_mode` e
     `set_reading_mode(enabled)` in `src-tauri/src/plugins/battery.rs` + `src-tauri/src/lib.rs`
     (usa `SetDeviceGammaRamp` gia' presente, canali R `1.00`, G `0.83`, B `0.60`, nessuna nuova
     dipendenza, +1 test unitario).
   - **Tema chiaro/scuro:** commuta `appearancePrefs.themeMode` (`light` / `dark`) in `APPEARANCE_PREFS_KEY`.
   - Toggle dedicati in `QuickTogglesSettingsPopover`.

File inclusi (14 sorgenti RS/TS/TSX/MJS + questa nota = 15 voci):
- [MOD] src-tauri/src/plugins/battery.rs (+1 #[test])
- [MOD] src-tauri/src/lib.rs (211 comandi univoci)
- [MOD] src/components/plugins/karaoke/KaraokePopover.tsx
- [MOD] src/components/plugins/launcher/LauncherModuleCard.tsx
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/utility/utilityCardTypes.tsx
- [MOD] src/components/plugins/utility/UtilitySettingsPopovers.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.833 chiavi)
- [MOD] src/i18n/messages/en.ts (1.833 chiavi)
- [NEW] patch-notes/README-LEMBO-1.15.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 211 (209 + 2)
- Test Rust --lib: 228 (227 + 1)
- Chiavi i18n IT/EN: 1.833 (1.827 + 6)
