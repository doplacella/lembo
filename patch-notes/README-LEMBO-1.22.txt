Patch Lembo 1.22 — Pannelli persistenti e chiusura in Ultra-compatta su clic sul desktop
==========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.21 (`lembo-patch-1.21.zip`).
Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json`, `lib.rs` o i18n.

Comportamento aggiornato:
1. **Pannelli persistenti (`src/components/island/LemboActiveWorkspace.tsx`):**
   - `scheduleCloseExpanded()` non avvia piu' il timer di auto-chiusura su `onMouseLeave`: una volta
     aperto un pannello (via hover, clic o dock), resta aperto anche spostando il cursore lontano.
   - Rimosso `setHoveredPlugin(null)` da `onMouseEnter` delle icone laterali (`⋯`, pannelli custom,
     Ultra-compatta, Gmail, Ingranaggio) e dal clic sull'Ingranaggio, cosi' passare sopra quelle
     icone o aprire `BarSettingsPopover` non chiude il pannello aperto.
   - Il clic sull'eventuale area trasparente esterna del container full-screen chiama
     `beginSmoothCollapseToUltra()` (con guardia `e.target !== e.currentTarget` per ignorare i clic
     provenienti dai portal React di popover impostazioni e galleria widget).
   - `beginSmoothCollapseToUltra()` chiude esplicitamente anche `focusEditMode`, `widgetSettingsOpen`
     e `barSettingsOpen`, garantendo la pulizia delle hit-box native di popover e galleria.
   - Resta invariata l'auto-chiusura della sola anteprima temporanea di trascinamento file fallito
     (`handleDropDragLeaveBar`) e la durata delle notifiche Live Activity mai toccate col mouse.

2. **Rilevamento clic sul desktop (`src-tauri/src/hit_test.rs`):**
   - Nuovo `OutsideClickTracker` puro e deterministico (pressione + rilascio di `VK_LBUTTON` o
     `VK_RBUTTON` fuori da tutte le hit-box: barra, dock staccata, popover e galleria widget).
   - Protezione **`is_point_on_own_process_window`** (`WindowFromPoint` + `GetWindowThreadProcessId`):
     ignora i clic su altre finestre dello stesso processo (finestra Impostazioni, contagocce nativo
     Color Picker, finestre di dialogo apri/salva file).
   - Ignora i trascinamenti file esterni (OLE) verso la barra, i rilasci partiti dall'interno, la
     modalita' schermo intero nascosta e i clic quando l'app e' gia' in Ultra-compatta.
   - Cooldown anti-rimbalzo `350 ms` ed emissione mirata dell'evento **`system:outside-click`**
     alla finestra principale.
   - Polling adattivo a `16 ms` finche' la barra e' aperta (`!widgets_paused`) per cogliere anche
     clic rapidi ovunque sul desktop; resta invariato (`16/48 ms`) in modalita' Ultra-compatta.
   - Aggiunto `1` test unitario (`detects_outside_desktop_click_with_guards_and_cooldown`) ->
     **`12` `#[test]`** in `hit_test.rs` (**`234` test `--lib` attesi**).

3. **Chiusura fluida in Ultra-compatta (`src/components/Lembo.tsx`):**
   - Nuovo listener su `"system:outside-click"`: se l'app non e' gia' in Ultra-compatta, avvia la
     stessa animazione morbida di chiusura usata da `Alt+I` e dal pulsante Ultra-compatta
     (`collapseOriginRef.current = "user"; setExternalCollapseSeq((s) => s + 1);`).

File inclusi (3 sorgenti RS/TSX + questa nota = 4 voci):
- [MOD] src-tauri/src/hit_test.rs (12 #[test])
- [MOD] src/components/Lembo.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [NEW] patch-notes/README-LEMBO-1.22.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 213 (invariati)
- Test Rust --lib: 234 (233 + 1)
- Chiavi i18n IT/EN: 1.869 (invariate)
- Widget modulari: 15 (invariati)
