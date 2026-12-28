Lembo — Patch v218: Lotto 3 Patch 1 (Ottimizzazione GPU/CPU Media & Allineamento Placeholder)
===========================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).
Nota: questa patch è destinata alla prossima release (0.77.4.0 / 0.78.0.0) e NON altera la
build 0.77.3.0 già inviata su Microsoft Partner Center.

File modificati (9 + questa nota):
1. [MOD] src/components/plugins/MediaWidget.tsx
   Sostituiti i due layer full-panel <img blur-3xl saturate-150> animati con `wdi-cover-breathe`
   con un layer pre-ridotto 156×68 (`blur-md saturate-125`, `scale-[4.2]` via GPU, statico dopo
   crossfade `500ms`): ~20× meno pixel filtrati per frame, zero animazione infinita e CORS-safe
   anche sui loghi Web Radio remoti. Rimossa variabile inutilizzata `isAnyPlayingLive`.
2. [MOD] src/components/plugins/media/WavyProgressBar.tsx
   Limitato il loop `requestAnimationFrame` dell'onda a ~30 fps (`MIN_FRAME_INTERVAL_MS = 32`,
   `MAX_FRAME_DT_SEC = 0.08`). Lo scrubbing manuale (`scheduleDragPaint`) resta immediato.
3. [MOD] src/components/plugins/FeedbackSupportWidget.tsx
   Opacità placeholder alzata (`placeholder:opacity-80`) su textarea, ricerca Help e Oggetto.
4. [MOD] src/components/plugins/ClipboardWidget.tsx, NewsWidget.tsx, TranslatorWidget.tsx
   Allineato `placeholder:opacity-55` -> `placeholder:opacity-80`.
5. [MOD] src/index.css
   Disabilitata l'animazione/will-change di `.wdi-cover-breathe` e aggiunta regola globale
   `.wdi-surface-light / .wdi-surface-dark :is(input, textarea)::placeholder` (`opacity: 0.8`)
   per allineare subito tutti i pannelli.
6. [MOD] README.md e HANDOFF.md
   Aggiornati con le ottimizzazioni e i promemoria reali per 0.77.4+.

Verifica su Windows (C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  .\profile-idle.ps1 -Scenario media-playing -SampleSec 30
  .\profile-idle.ps1 -Scenario media-live -SampleSec 30
