Patch Lembo 0.82 — Pillole Ultra-compatte: Download (ciclo + fill accent) e Batteria (verde→rosso su soglia PC)
=================================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: patch 0.81 + 0.81b + lembo-fix-downloads-081b-fmt.zip gia' applicate.

Modifiche principali (zero nuove dipendenze Rust/npm, nessuna modifica a battery.rs o Cargo.toml):
1. Pillola Download (`UltraDownloadsPill`):
   - Alterna automaticamente ogni 2,6 s tra velocita' (se attiva), scaricati / totali
     (es. `1.2 / 2.8 GB` o `450 MB / 2.8 GB`, oppure solo scaricati se il totale e' ignoto)
     e percentuale esatta (se nota).
   - Larghezza stabile via `inline-grid` (zero scatti/bounce della notch durante il ciclo).
   - Riempimento orizzontale progressivo da sinistra a destra in base alla `%` usando il colore
     d'accento globale (`var(--wdi-accent)`), con shimmer orizzontale indeterminato se il totale
     non e' disponibile (rispetta `prefers-reduced-motion`) e tinta ambra se in pausa/stallo.
   - Rimosso " · Clicca per aprire File" / " · Click to open Files" dai tooltip
     `pills.downloads.activeTitle` e `pills.downloads.stalledTitle`.

2. Pillola Batteria (`UltraBatteryPill`):
   - Riempimento orizzontale progressivo da sinistra a destra in base alla `%` residua.
   - Transizione di colore continua da **verde** (`100%`, hue 142°) ad **ambra** fino a
     **rosso** (`0°`) in corrispondenza o sotto la soglia di attivazione automatica del
     Risparmio energetico configurata sul PC.
   - Nuovo comando read-only `get_energy_saver_threshold` in `lib.rs` (usa `powrprof.dll`:
     `PowerGetActiveScheme` + `PowerReadDCValueIndex` su `SUB_ENERGYSAVER` / `ESBATTTHRESHOLD`;
     `0` = Mai -> scala lineare 0%..100%; fallback 20% se la API OS non restituisce un valore).
   - Aggiornamento alla mount, ogni 60 s, al focus finestra e al cambio di `batterySaverActive`.

File inclusi (10 + questa nota = 11 voci):
- [MOD] src-tauri/src/lib.rs (`get_energy_saver_threshold` + 1 #[test] -> 191 comandi univoci)
- [NEW] src/utils/pillVisualsCore.ts + [NEW] tests/pillVisualsCore.test.mjs (+3 test FE)
- [MOD] tsconfig.test.json (include `src/utils/pillVisualsCore.ts`)
- [MOD] src/utils/downloadsCore.ts + [MOD] tests/downloadsCore.test.mjs (`formatDownloadPair`,
        `buildDownloadPillFrames`, `buildDownloadPillTooltipDetail`, +1 test FE)
- [MOD] src/utils/ultraLayout.ts (peso `downloads` 58 -> 82; `ULTRA_SIDE_ORDER` invariato)
- [MOD] src/components/island/UltraCompactPills.tsx (`UltraBatteryPill` + `UltraDownloadsPill`)
- [MOD] src/i18n/messages/it.ts & en.ts (rimosso suffix tooltip download, +2 chiavi soglia
        batteria -> 1.473 chiavi IT/EN)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 191 (190 + 1)
- Test Rust --lib: 211 (210 + 1)
- Test frontend: 157 (153 + 4)
- Chiavi i18n IT/EN: 1.473 (1.471 + 2)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Ultra-compatta con download attivo (con opzione Chromium attiva):
     - verifica alternanza velocita' <-> scaricati / totali <-> % senza scatti di larghezza;
     - verifica riempimento orizzontale con l'accent color attivo (es. sky/emerald/rose);
     - verifica tooltip senza " · Clicca per aprire File".
  2. Ultra-compatta con pillola Batteria:
     - verifica riempimento orizzontale proporzionale alla % residua;
     - verifica nel tooltip il valore di soglia letto da Windows ("Risparmio energetico: X%");
     - prova a variare la soglia nelle Impostazioni di Windows e rifocalizza la pillola.
