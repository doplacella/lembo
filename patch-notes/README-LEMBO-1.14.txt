Patch Lembo 1.14 — Rifiniture 1.13: Pomodoro 2x2/2x3, i18n Notes 1x1, MiniEqualizer, Popover Karaoke/Launcher
===================================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.13 + `lembo-fix-1.13-tsc-panelLayoutCore.zip`.
Zero modifiche al backend Rust (`src-tauri/`): tutti i 209 comandi e i 29 flag di `active_modules.rs`
restano invariati. Zero modifiche a `index.html` di Vite/Tauri.

Novita' incluse:
1. **PomodoroWidget.tsx (`2x2` riepilogo + `2x3` sessioni reali):**
   - **Riga inferiore di riepilogo** (`Oggi: X sess. · Y min` + 4 micro-pallini Amber) aggiunta
     **solo in modalita' `2x2`** (`colSpan === 2 && rowSpan === 2`).
   - In **`2x3`**: rimosso il valore cablato `dot < 2`; i 4 indicatori usano ora
     `pomodoro.completedSessions` reale con tooltip localizzato (nessuna riga di riepilogo sotto).
   - `1x1` e `2x1` invariati senza riga di riepilogo.

2. **NotesWidget.tsx (`1x1` internazionalizzato):**
   - `"Note"` -> `t("notes.titleShort")` (`Note` / `Notes`).
   - `"+ Nota"` -> `t("notes.quickAddBtn")` (`+ Nota` / `+ Note`).
   - Placeholder inline `"..."` -> `t("notes.newNotePlaceholder")`.

3. **MiniEqualizer animato condiviso (`src/components/plugins/media/MiniEqualizer.tsx`):**
   - Componente CSS puro a 4 barre (zero timer/hook JS, rispetta `prefers-reduced-motion`).
   - Integrato in **`MediaModuleCard.tsx`** (`2x1` e `3x1`) e **`WebRadioModuleCard.tsx`**
     (`3x1` e `3x2`, accanto a titolo/badge `LIVE`).

4. **Allineamento `MediaModuleCard.tsx` con `lembo-widget-studio.json`:**
   - **`2x1`:** cover `54px`, titolo + `MiniEqualizer`, artista, barra seek con **tempi sopra**,
     riga inferiore con **5 controlli compatti** (`Shuffle/Prev/Play/Next/Repeat|Stop`) e badge
     `Sorgente` a destra.
   - **`3x2`:** coda portata da `7` a **`8` brani** (`rows: 8`).

5. **Popover `⚙` dedicati per `Karaoke` e `Launcher` (`FloatingWidgetPopover`):**
   - `utilityCardTypes.tsx`: `KaraokeCardPrefs` (`showSourceBadge`, `showMiniCover`,
     `showSyncFooter`) e `LauncherCardPrefs` (`showActiveLabel`, `showSuggestedFallback`,
     `enableScrollTick`) con chiavi `localStorage` dedicate.
   - `UtilitySettingsPopovers.tsx`: nuovi `KaraokeSettingsPopover` (Fill/Glow, S/M/L, offset
     ±0.25s, toggle card, collegamento `media`) e `LauncherSettingsPopover` (etichetta app,
     app suggerite, tick scorrimento, collegamento `dashboard`).
   - `KaraokeModuleCard.tsx` e `LauncherModuleCard.tsx`: icona `⚙` hover-only (`CardGearButton`)
     con rispetto completo dei toggle.
   - `ModularPanelGrid.tsx`: stato preferenze e rendering lazy dei 2 nuovi popover.

6. **Nota su `clock:2x1`:**
   - `ClockModuleCard.tsx` mostra gia' i secondi reali `:ss` dinamicamente in basso a destra nella
     card Minuti tramite `prefs.showSeconds` (l'elemento di prova `el_mydcaeps` dello Studio non e'
     stato cablato come testo statico).

File inclusi (12 sorgenti TS/TSX + questa nota = 13 voci):
- [NEW] src/components/plugins/media/MiniEqualizer.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/NotesWidget.tsx
- [MOD] src/components/plugins/media/MediaModuleCard.tsx
- [MOD] src/components/plugins/radio/WebRadioModuleCard.tsx
- [MOD] src/components/plugins/utility/utilityCardTypes.tsx
- [MOD] src/components/plugins/utility/UtilitySettingsPopovers.tsx
- [MOD] src/components/plugins/karaoke/KaraokeModuleCard.tsx
- [MOD] src/components/plugins/launcher/LauncherModuleCard.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/i18n/messages/it.ts (1.827 chiavi)
- [MOD] src/i18n/messages/en.ts (1.827 chiavi)
- [NEW] patch-notes/README-LEMBO-1.14.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo check --manifest-path src-tauri/Cargo.toml --locked
