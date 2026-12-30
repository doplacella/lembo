Patch Lembo 0.91 — Batch A6b (Refactoring modulare WeatherWidget.tsx)
======================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86.0.0 + Batch A3/A4/A5/A6a gia' applicati (`WeatherWidget.tsx` da 1.013 L / 38.091 B).

Obiettivo (refactoring puro, zero cambi funzionali):
- Riduce `src/components/plugins/WeatherWidget.tsx` da 1.013 righe (38.091 B) a
  549 righe (20.947 B)
  estraendo helper puri, icona meteo compatta, sfondo condizionale e arco solare vettoriale in
  `src/components/plugins/weather/`.
- Mantiene invariati export pubblici (`WeatherCompact`, `WeatherExpandedCard`), tutti gli id SVG
  (`wdi-weather-sun-*`, `wdi-weather-moon-mask`), tutte le chiamate `t(...)` (29),
  classi Tailwind, shader `WeatherShaderCanvas` e divisori incisi `.wdi-weather-etched`.
- Zero nuove dipendenze npm/Rust e nessun vecchio file da rimuovere.

File inclusi (5 sorgenti TS/TSX + questa nota in patch-notes/ = 6 voci):
1. [NEW] src/components/plugins/weather/weatherUtils.ts (98 L, 2.520 B)
   - `formatTemp`, `formatDurationMinutes`, `formatShortDate`, `formatHourShort`,
     `resolveDayPhaseLabel`, `SunArcGeometry`, `computeSunArcGeometry`.
2. [NEW] src/components/plugins/weather/WeatherIcon.tsx (102 L, 2.845 B)
   - Componente `WeatherIcon` usato da `WeatherCompact`.
3. [NEW] src/components/plugins/weather/WeatherConditionBackdrop.tsx (156 L, 5.496 B)
   - Componente `WeatherConditionBackdrop` (riusa `./WeatherShaderCanvas` locale).
4. [NEW] src/components/plugins/weather/WeatherSunArc.tsx (169 L, 6.331 B)
   - Arco solare 184x48 con `clipPath` ellittico e maschera lunare SVG.
5. [MOD] src/components/plugins/WeatherWidget.tsx (549 L, 20.947 B)
   - Mantiene `WeatherCompact` e `WeatherExpandedCard`, rimuove gli import ora superflui
     (`motion`, `WeatherCondition`, `WeatherShaderCanvas`).
6. [NEW] patch-notes/README-LEMBO-0.91-REFACTOR-A6B.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese (invariate):
- Comandi Rust univoci: 206
- Test Rust --lib: 223
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534
