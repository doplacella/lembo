Patch Lembo 0.92 — Redesign Screenshot 3 colonne (700 px · Mini-Studio SV + Hue)
=================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo 0.86.0.0+ (dopo Batch A3–A6b; nessuna modifica lato Rust).

Riepilogo scelte implementate:
- Larghezza pannello Screenshot portata da 620 px a **700 px** (`SCREENSHOT_PANEL_WIDTH = 700`
  in `constants.ts`; interna `672 px` con padding `28 px`).
- Griglia 3 colonne simmetriche esatte: `SX 296 px` | `gap 10` | `EtchedDivider 2 px` | `gap 10`
  | `rail 36 px` | `gap 10` | `EtchedDivider 2 px` | `gap 10` | `DX 296 px` (= `672 px`).
- Colonna centrale ridotta a **36 px** con **sole 3 icone verticali** (*Cattura*, *Cartella*,
  *Aggiorna*) senza bordo ne' sfondo (`border-0 bg-transparent`), `title`/`aria-label` per
  `GlobalTooltip` e feedback hover con scala e tinta accento.
- Colonna sinistra (`296 px`): Cover-Flow 3D leggermente ampliato (`h-[158px]`, card `198x124`,
  offset `52 px`), invariati OCR, Copia, Apri, cestino SVG con conferma, tasti freccia/Canc
  (ora ignorati automaticamente quando il focus e' su input HEX o slider SV/Hue).
- Colonna destra (`296 px` — `ColorPickerPanel.tsx`, variante **Mini-Studio SV + Hue**):
  swatch `Aa` (copia HEX), input `HEX` manuale + badge contrasto WCAG 2.1, pulsante `Contagocce`
  compatto (lente nativa Win32 `11x11` invariata in `color_picker.rs`), campo 2D **SV** (84 px)
  e slider **Hue** (12 px) con pointer capture e supporto tastiera (`Frecce` / `Maiusc+Frecce` /
  `Invio`), copia rapida `HEX / RGB / HSL`, barra di stato anti-jump e cronologia dei `12` colori
  recenti su **1 riga compatta** (`grid-cols-12`, clic seleziona, doppio clic copia, tasto destro
  rimuove).
- Nessuna modifica a `color_picker.rs`, `LemboActiveWorkspace.tsx`, `Cargo.toml` o `PRIVACY.md`.
- Tema *Adaptive Dark (10%)* e accento *Sky (`#0ea5e9`)* restano controllati dalle preferenze
  globali di Lembo (`--wdi-accent`, `.wdi-surface-*`).

File inclusi (7 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 8 voci):
1. [MOD] src/components/island/constants.ts (58 L, 1.912 B)
2. [MOD] src/utils/colorPickerCore.ts (306 L, 7.622 B) — aggiunti `HsvColor`, `rgbToHsv`, `hsvToRgb`
3. [MOD] tests/colorPickerCore.test.mjs (85 L, 3.468 B) — +1 test HSV (totale FE atteso: 168)
4. [MOD] src/components/plugins/ScreenshotWidget.tsx (422 L, 17.329 B)
5. [MOD] src/components/plugins/ColorPickerPanel.tsx (646 L, 22.961 B)
6. [MOD] src/i18n/messages/it.ts (1.605 L, 96.023 B) — 1.538 chiavi (+4)
7. [MOD] src/i18n/messages/en.ts (1.605 L, 90.862 B) — 1.538 chiavi (+4)
8. [NEW] patch-notes/README-LEMBO-0.92-SCREENSHOT-COLORPICKER-MINISTUDIO.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 168 (167 + 1)
- Chiavi i18n IT/EN: 1.538 (1.534 + 4)
