Patch Lembo 1.18 — Fase C: Drag-to-reorder pillole Ultra-compatte + Fix backend radio Wi-Fi/Bluetooth
=====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.17 (`lembo-patch-1.17.zip` + `allegato.zip`).
Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json`, `index.html` di Vite/Tauri.

Novita' incluse:
1. **Fix backend toggle Wi-Fi / Bluetooth / Modalita' Aereo (`src-tauri/src/plugins/quickactions.rs`):**
   - Tutte le operazioni WinRT `Radio::*` vengono eseguite su un thread MTA dedicato
     (`run_on_mta_thread`), evitando `RPC_E_CHANGED_MODE` o stalli se invocate dal thread STA UI.
   - Richiesta best-effort `Radio::RequestAccessAsync()` e controllo reale di `RadioAccessStatus`
     (`Allowed` / `DeniedByUser` / `DeniedBySystem` / `Unspecified`) e di `RadioState::Disabled`
     al posto del vecchio `let _ = set_op.get();` che inghiottiva gli errori.
   - I comandi `toggle_bluetooth_radio`, `toggle_wifi_radio` e `toggle_airplane_mode` diventano
     `pub async fn` con `tauri::async_runtime::spawn_blocking` e attendono brevemente il driver
     (fino a `5 x 120 ms` max) prima di emettere `quickactions:update` con lo stato aggiornato.
   - Aggiunto `1` test unitario (`maps_radio_access_status_errors`) -> `230` test `--lib` attesi.

2. **Ordine personalizzabile pillole Ultra-compatte (`src/utils/ultraLayout.ts`, `src/types/plugins.ts`):**
   - Nuovo tipo `UltraPillLayoutPref = { left: UltraSidePillId[]; right: UltraSidePillId[] }`,
     salvato come campo opzionale `customPillLayout?: UltraPillLayoutPref | null` in
     `CompactIndicatorsPreferences` (`wdi_compact_indicators_prefs`).
   - Funzioni pure retrocompatibili: `isUltraSidePillId`, `sanitizeUltraPillLayout`,
     `resolveUltraSidePills`, `materializeUltraPillLayout`, `applyVisibleUltraPillReorder`.
   - Tutti i `5` test storici in `tests/ultraLayout.test.mjs` restano invariati (+ `3` nuovi test).

3. **Hook riusabile `src/hooks/useUltraPillDragReorder.ts` (schema `useBarDragReorder.ts`):**
   - Drag orizzontale con Pointer Events (soglia `5 px`, cooldown anti-oscillazione `85 ms`,
     ri-ancoraggio `useLayoutEffect` al puntatore dopo swap flex, cleanup su `pointercancel`/`blur`,
     controllo `e.buttons === 0`, soppressione `click` post-drag di `90 ms`).
   - Consente sia di riordinare le pillole nello stesso lato sia di spostarle oltre i LED privacy
     centrali (e su riga piatta quando i LED privacy sono disattivati).

4. **Integrazione live e Impostazioni:**
   - `UltraCompactPills.tsx`: marcatori `data-ultra-pill-id` sulle 8 pillole laterali (+ 3 rami Media)
     e `data-ultra-privacy-pill="true"` sui LED privacy.
   - `UltraCompactPill.tsx`: drag-to-reorder live con delega `onPointerDown`, blocco click spurio
     via `onClickCapture`, `translateX + scale(1.06)` durante il trascinamento e ricalcolo simmetrico
     di `extraLeft`/`extraRight` via `resolveUltraSidePills`.
   - `Lembo.tsx`: aggiunto `handleUpdateCompactPrefs` e collegato a `<UltraCompactPill />`.
   - `PillsSettingsSection.tsx`: anteprima interattiva riordinabile col drag + pulsante
     *"Ripristina ordine"* per tornare al bilanciamento automatico (`customPillLayout: null`).
   - `it.ts` / `en.ts`: `+3` chiavi -> **`1.835` chiavi** in parita' 1:1.

5. **Companion offline consegnato a parte: `lembo_pills_studio.html`**
   - Editor dedicato per le pillole Ultra-compatte (salvare fuori da `C:\Dev\win-dynamic-island\index.html`).

File inclusi (11 sorgenti RS/TS/TSX/MJS + questa nota = 12 voci):
- [MOD] src-tauri/src/plugins/quickactions.rs (3 #[test])
- [MOD] src/utils/ultraLayout.ts
- [MOD] tests/ultraLayout.test.mjs
- [MOD] src/types/plugins.ts
- [NEW] src/hooks/useUltraPillDragReorder.ts
- [MOD] src/components/island/UltraCompactPills.tsx
- [MOD] src/components/island/UltraCompactPill.tsx
- [MOD] src/components/Lembo.tsx
- [MOD] src/components/settings/PillsSettingsSection.tsx
- [MOD] src/i18n/messages/it.ts (1.835 chiavi)
- [MOD] src/i18n/messages/en.ts (1.835 chiavi)
- [NEW] patch-notes/README-LEMBO-1.18.txt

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
- Test Rust --lib: 230 (229 + 1)
- Chiavi i18n IT/EN: 1.835 (1.832 + 3)
