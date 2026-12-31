Patch Lembo 1.02 — Flip Clock: Popover flottante (Opzione A) + Orologio singolo (singleton)
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.01 (`lembo-patch-1.01-flip-clock-v3-minimal.zip`).
Zero modifiche a `useIslandMorphEngine.ts`, `Cargo.toml`, `package.json`, `tsconfig.test.json`,
`drag_session.rs`, `FocusWidget.tsx`, `it.ts` / `en.ts`.

Novita' principali:
1. Menu Impostazioni Orologio come **Popover flottante (Opzione A)** fuori dal pannello:
   - `ClockSettingsOverlay.tsx` usa `createPortal(..., document.body)` con `position: fixed`:
     aprendo `⚙` il pannello sottostante **non si allarga e non si allunga** (rimossi `minHeight`
     da `ModularPanelGrid.tsx` e larghezza minima `326 px` da `LemboActiveWorkspace.tsx`).
   - Posizionamento intelligente dentro il canvas logico `960x560 px`:
     - Pannelli compatti (`1x1`, `2x1`, `1x2`, `2x2`): popover **1 colonna (`276 px`)** a destra
       (o a sinistra) del pannello, senza coprire il quadrante.
     - Pannelli larghi (`Focus`, `Oggi`, `3x2`, `>= 420 px`): popover **2 colonne (`472 px`)**
       subito sotto al pannello, compattato per stare in `~286 px` senza scroll.
     - Pannelli molto grandi (`6x5`): fallback centrato con scroll interno.
   - Chiusura con `Esc` (capture phase), click `×`, toggle sullo stesso `⚙` o click fuori dal
     popover dentro la notch (`data-clock-settings-trigger="true"`).

2. Hit-testing Win32 dedicato senza click-through (`hit_test.rs` + `lib.rs`):
   - Nuovo `SharedPopoverHitBox = Arc<Mutex<Option<LogicalRect>>>` e nuovo comando Tauri
     `update_popover_interactive_bounds(rect: Option<LogicalRect>)` (`206 -> 207` comandi Rust).
   - `evaluate_cursor_hit_with_popover` accetta hover e hold slider/bottoni dentro al popover,
     mantiene **click-through** sullo spazio vuoto tra pannello e popover, e **esclude** il popover
     dai drag file esterni OLE (`drag_session.rs` continua a usare solo `hit_box`).
   - `ClockSettingsOverlay` aggiorna i propri bounds tramite `ResizeObserver` e invia `null` in
     cleanup alla chiusura/smontaggio.
   - +1 test unitario Rust in `hit_test.rs` (`223 -> 224` test Rust `--lib` attesi).

3. **Orologio singolo (`singleton: true`)**:
   - `src/utils/panelLayoutCore.ts`: impostato `singleton: true` per `clock` in
     `DEFAULT_MODULE_REGISTRY` (allineato agli altri 8 moduli).
   - Le copie duplicate gia' presenti in `wdi_panel_layouts_v1` vengono deduplicate
     automaticamente preservando la prima istanza (incluso il suo `instanceKey` e le relative
     preferenze in `wdi_clock_prefs_<instanceKey>_v1`), e il cassetto mostra `Attivo`.
   - `tests/panelLayoutCore.test.mjs`: aggiornato il test di sanitizzazione (`176` test FE invariati).

File inclusi (8 sorgenti RS/TS/TSX/MJS + questa nota in patch-notes/ = 9 voci):
- [MOD] src-tauri/src/hit_test.rs (+1 test Rust -> 224 attesi)
- [MOD] src-tauri/src/lib.rs (+1 comando Rust -> 207 univoci)
- [MOD] src/utils/panelLayoutCore.ts (`clock.singleton = true`)
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/clock/ClockSettingsOverlay.tsx
- [MOD] src/components/plugins/ClockModuleCard.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [NEW] patch-notes/README-LEMBO-1.02-CLOCK-FLOATING-POPOVER-SINGLETON.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 207 (206 + 1)
- Test Rust --lib: 224 (223 + 1)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.674 (invariate)
