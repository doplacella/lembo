Patch Lembo — Area Drag & Drop stretta + Drop su Ultra-compatta verso DropShelf
================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

File modificati (3):
1. src-tauri/src/hit_test.rs
   - Eliminata l'espansione della hit-box durante il trascinamento (prima pad_x=48px,
     pad_y=36px, effective_h=max(76px) -> area attiva 112px verticali e +96px orizzontali
     che intercettava le icone del Desktop vicine alla barra normale e alla Ultra-compatta).
   - Distinzione tra drag avviato fuori dalla barra (bounds stretti: pad_x=0px, pad_y=2px,
     top_pad=1px, altezza reale) e pressione avviata dentro la barra (slider/riordino:
     pad_x=6px, pad_y=6px, top_pad=4px). Hover normale ristretto a 2px per lato.
   - Campo opzionale `earWidth` (retrocompatibile con #[serde(default, rename = "earWidth")])
     su LogicalRect: sotto la meta' altezza della pillola Ultra-compatta esclude i triangoli
     vuoti sotto le ali concave laterali.
   - Esportata `is_point_in_drag_hit_box(...)` riutilizzata da lib.rs come unica fonte di verita'.
   - Guardia su `scale_factor` non finito / <= 0.
   - Aggiornato test esistente + aggiunto test `trims_lower_outer_wings_in_ultra_compact_drag_hit_box`.

2. src-tauri/src/lib.rs
   - `WindowEvent::DragDrop` ora valida `position` (in coordinate CSS tramite `tf.scale_factor`)
     con `is_point_in_drag_hit_box` in Enter, Over e Drop: un trascinamento fuori dalla barra
     o dalla pillola non sveglia Ultra-compatta, non emette drag-over e non apre DropShelf.
   - Quando un drag entra/cade davvero sopra la pillola in Ultra-compatta, forza sempre
     `DROP_TARGET_DROPSHELF` (ignorando eventuali target residui FileTools/Media prima del
     collasso) e apre l'Area di Appoggio file (ritardo max 260ms dal risveglio per evitare
     race col mount di LemboActiveWorkspace).
   - `try_state::<AppState>()` al posto di `state::<AppState>()`.
   - `ear_width: 0.0` inizializzato in `initial_hit_box`.
   - Aggiunto test `routes_ultra_compact_drops_to_dropshelf_even_with_stale_target`.

3. src/components/island/UltraCompactPill.tsx
   - Passa `earWidth: roundedEar` in `update_interactive_bounds` e aggiorna `lastBoundsRef`
     (nessun impatto richiesto su DynamicIsland.tsx grazie a `#[serde(default)]`).

Test attesi:
- Rust --lib: 192 + 1 nuovo (hit_test.rs) + 1 nuovo (lib.rs) = 194 test (se C1-C4 sono gia' applicati).
- Frontend: invariato (142 test).

Verifica consigliata su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Verifica manuale su Windows:
  1. Barra normale: trascina un'icona Desktop a 5-10px di lato o sotto la barra -> resta sul Desktop.
  2. Ultra-compatta: trascina un'icona Desktop a 5-10px di lato o sotto la pillola -> la pillola NON
     si sveglia e NON apre DropShelf.
  3. Ultra-compatta: trascina un file esattamente SOPRA la pillola e rilascia -> la barra si apre e
     aggiunge il file nell'Area di Appoggio (DropShelf).
  4. Barra normale: verifica drag-and-drop intenzionale su DropShelf, FileTools e coda Media locale.
  5. Verifica slider (Volume / barra media) e drag-out da DropShelf verso il Desktop.
