Patch Lembo 1.16 — Fase A: Pulizie e bugfix rapidi
==================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.15 (`lembo-patch-1.15.zip` + `lembo-fix-1.15-rustfmt.zip`
+ `lembo-fix-1.15-karaoke-hit-test.zip`). Zero nuove dipendenze (`Cargo.toml`/`package.json` invariati).

Novita' incluse:
1. **Rimozione popover Karaoke inutile:**
   - **File obsoleto da eliminare dal repo:** eseguire `git rm src/components/plugins/karaoke/KaraokePopover.tsx`.
   - `KaraokeModuleCard.tsx`: rimossi import, stato, prop popover e pulsanti `⤢` (sostituito su `rowSpan === 1`
     col badge sorgente `sourceLabel`); rimossi anche `handlePrev`/`handleNext` e `KaraokeFontSize` inutilizzati.
   - `ModularPanelGrid.tsx`: rimossi stato `karaokePopoverOpen` e prop `externalSettingsOpen`/`onCloseSettings`.
   - `WidgetGalleryPreviews.tsx`: sostituita icona `⤢` con `♪` nell'anteprima Karaoke.
   - `it.ts` / `en.ts`: rimosse `karaoke.openPopover`, `karaoke.closePopover`, `karaoke.resizeHint`,
     `karaoke.resetPosTitle`; aggiornata `gallery.desc.karaoke` ("Testi live sincronizzati").

2. **Toggle rapidi Bluetooth e Wi-Fi (`QuickTogglesModuleCard` — lato frontend/orchestrazione):**
   - `ModularUtilityCards.tsx`:
     - Chiamata a `onRefreshQuickActions?.()` al mount del widget nel pannello modulare (prima veniva
       chiamato solo aprendo i plugin barra `dashboard` o `quickactions`, lasciando `wifiAvailable` /
       `bluetoothAvailable` fermi sullo stato iniziale `EMPTY_QA = false`).
     - Wi-Fi e Bluetooth non restano piu' bloccati `disabled` in modo permanente su stato stale/null:
       sono disabilitati solo durante `busyAction === "wifi" | "bluetooth"`; se risultano non disponibili
       al click viene eseguito un refresh prima del toggle e `actionError` compare in tooltip + bordo rosa.
     - Su `1x1` (`4` slot), `terminal` resta ora in coda (`trailingExtras`) cosi' `Wi-Fi` e `Bluetooth`
       non vengono scalzati da `showTerminalShortcut: true` accanto a `Lettura` e `Tema`.
   - `ModularPanelGrid.tsx` e `LemboActiveWorkspace.tsx`: esposti `quickActionError` e `quickBusyAction`.
   - **Nota:** `src-tauri/src/plugins/quickactions.rs` e `src/hooks/useQuickActions.ts` non erano negli
     archivi montati in questo turno; se i toggle falliscono ancora a livello WinRT dopo il build,
     allegare quei due file per un fix mirato lato Rust/IPC.

3. **Color Picker `1x1` (Swatch + Contagocce):**
   - `ColorPickerPanel.tsx`: nuova griglia superiore `grid-cols-2` con **Swatch `Aa`** (`h-[48px]`,
     click copia HEX) e **Contagocce** (`h-[48px]`, `wdi-accent-soft`, disabilitato durante `isPicking`),
     con `HEX` + badge `WCAG` sotto e margine superiore per l'ingranaggio `⚙`.

4. **Pulizia residuo `compactLabels`:**
   - Rimosso da `utilityCardTypes.tsx`, `UtilitySettingsPopovers.tsx`, `it.ts` e `en.ts`.

5. **Persistenza *Modalita' lettura* (`src-tauri/src/plugins/battery.rs`):**
   - Aggiunto `#[serde(default)] reading_mode: bool` a `StoredBrightnessConfig` (`brightness_state.json`,
     retrocompatibile con file JSON esistenti senza `readingMode`).
   - `set_reading_mode(enabled, state: State<'_, BatteryState>)` salva lo stato su disco (invariata la
     firma IPC vista dal frontend `invoke("set_reading_mode", { enabled })`).
   - `init_battery` ripristina `READING_MODE_ACTIVE` e ri-applica la gamma calda all'avvio se attiva.
   - `set_monitor_brightness` e il reset hardware preservano `reading_mode` invece di sovrascriverlo.
   - Aggiornato test esistente + aggiunto test retrocompatibilita' JSON legacy (`+1` `#[test]` -> `229` attesi).

File inclusi (11 sorgenti RS/TS/TSX + questa nota = 12 voci):
- [MOD] src-tauri/src/plugins/battery.rs (5 #[test])
- [MOD] src/components/plugins/karaoke/KaraokeModuleCard.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/plugins/modular/WidgetGalleryPreviews.tsx
- [MOD] src/components/plugins/ColorPickerPanel.tsx
- [MOD] src/components/plugins/utility/utilityCardTypes.tsx
- [MOD] src/components/plugins/utility/UtilitySettingsPopovers.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.828 chiavi)
- [MOD] src/i18n/messages/en.ts (1.828 chiavi)
- [NEW] patch-notes/README-LEMBO-1.16.txt

Rimozione manuale post-estrazione (in C:\Dev\win-dynamic-island):
  git rm src/components/plugins/karaoke/KaraokePopover.tsx

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 211 (invariati)
- Test Rust --lib: 229 (228 + 1)
- Chiavi i18n IT/EN: 1.828 (1.833 - 5)
