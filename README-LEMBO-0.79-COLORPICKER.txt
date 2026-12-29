Patch Lembo 0.79 — Color Picker (Layout A + lente 11x11) nel pannello Screenshot
================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Obiettivo:
- Restano 18 widget (nessuna modifica a PluginIcon.tsx, LemboActiveWorkspace.tsx,
  IslandExpandedPanel.tsx, preferences*.ts, SettingsWindow.tsx, Cargo.toml o package.json).
- Zero nuove dipendenze Rust/npm e zero nuove capability MSIX (solo internetClient + runFullTrust).
- Nessuna modifica richiesta a PRIVACY.md (elaborazione 100% locale in RAM, nessun invio rete).

Modifiche (10 file sorgente + questa nota):
1. [NEW] src-tauri/src/plugins/color_picker.rs
   - Contagocce nativo Win32 GDI/User32 con overlay lente 11×11 che segue il puntatore
     (scaling DPI, flip automatico ai bordi del monitor attivo, mirino ad alto contrasto,
     anteprima swatch + #RRGGBB + rgb(R, G, B), snapshot pulito pre-overlay con SRCCOPY|CAPTUREBLT
     per evitare contaminazioni/flicker, frecce per nudge di 1px, Clic/Invio/Spazio confermano,
     Esc/tasto destro/centrale annullano).
   - Comandi Tauri: `pick_screen_color` (async su thread Win32 dedicato) e `copy_color_text`
     (scrive negli Appunti Win32 riusando `clipboard::copy_text_to_clipboard`).
   - Cleanup garantito via Drop + `cancel_active_color_picker()` su chiusura app.
   - 4 #[test] unitari Rust sui helper puri (BGRA/HEX/COLORREF, metriche DPI, flip bordi, grid 11x11).

2. [MOD] src-tauri/src/plugins/mod.rs
   - Aggiunto `pub mod color_picker;`.

3. [MOD] src-tauri/src/lib.rs
   - Import e registrazione di `pick_screen_color` e `copy_color_text` (182 -> 184 comandi univoci).
   - Chiamata a `cancel_active_color_picker()` in `exit_application` e `RunEvent::Exit`.

4. [NEW] src/utils/colorPickerCore.ts
   - Conversioni pure HEX <-> RGB <-> HSL, formattazione, contrasto WCAG 2.1 (bianco/nero + badge
     AAA / AA / AA large / Low), normalizzazione e gestione deduplicata cronologia (`max 12`).

5. [NEW] tests/colorPickerCore.test.mjs
   - 4 test unitari frontend su `colorPickerCore.ts`.

6. [MOD] tsconfig.test.json
   - Incluso `src/utils/colorPickerCore.ts`.

7. [NEW] src/components/plugins/ColorPickerPanel.tsx
   - Layout A (Compatto): swatch `Aa` cliccabile (copia HEX), input HEX manuale validato, badge
     contrasto WCAG 2.1, pulsante Contagocce (lente 11×11), copia rapida HEX / RGB / HSL con
     feedback inline anti-jump e griglia fino a 12 colori recenti (`localStorage`, clic seleziona,
     doppio clic copia, tasto destro rimuove, Svuota).

8. [MOD] src/components/plugins/ScreenshotWidget.tsx
   - Nuovo layout a 3 colonne (`minmax(0,1fr) | 2px | 74px | 2px | minmax(0,1fr)`):
     * Sinistra: Cover-Flow attuale leggermente ridotto (`h-34`, card `h-28 w-44`, offset `42px`),
       pulsante `"X"` sostituito con icona cestino SVG (mantenuta conferma `OK?`), OCR/Copia/Apri invariati.
     * Centro (`74px`): i 3 pulsanti Cattura / Cartella / Aggiorna in verticale, pari dimensione
       (`flex-1`), con icona sopra e testo centrato sotto.
     * Destra (stessa larghezza della sinistra): `ColorPickerPanel`.

9. [MOD] src/i18n/messages/it.ts & src/i18n/messages/en.ts
   - Aggiunte 17 chiavi `colorPicker.*` in entrambe le lingue (1.439 -> 1.456 chiavi IT/EN).

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 184 (182 + 2)
- Test Rust --lib: 197 + 4 = 201
- Test frontend: 142 + 4 = 146
- Chiavi i18n IT/EN: 1.456 (1.439 + 17)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo manuale consigliato:
  1. Apri Screenshot: verifica 3 colonne bilanciate (Sinistra == Destra, Centro 74px con
     Cattura / Cartella / Aggiorna verticali alla stessa altezza e testo sotto ogni icona).
  2. Verifica icona cestino al posto di "X" -> primo clic mostra `OK?`, secondo elimina.
  3. Premi Contagocce: verifica lente 11×11 nitida su tutti i monitor, nudge 1px con frecce,
     flip ai bordi del monitor, Esc/tasto destro annullano, Clic campiona e copia nel formato
     attivo (HEX/RGB/HSL) aggiungendo il colore nei Recenti e negli Appunti Windows.
  4. Verifica input HEX manuale (3 e 6 cifre), badge WCAG, copia HEX/RGB/HSL, tasto destro per
     rimuovere uno swatch recente e Svuota.
