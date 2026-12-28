Lembo — Patch v218: Lotto 2 Rifiniture UX Media & Notch
=======================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ così i file
atterrano direttamente in C:\Dev\win-dynamic-island\).

File nuovi (2):
- [NEW] src/components/island/NotchBottomProgress.tsx
    Linea sottile (2px su barra/pannello, 1.5px su UltraCompactPill) lungo il bordo
    inferiore piatto della notch, con micro-glow sull'accento e transizione scaleX GPU.
- [NEW] src/components/island/CompactMiniWaveform.tsx
    Mini-waveform SVG armonica a 5 barre (0% cattura FFT WASAPI, zero timer JS).

File modificati (8):
- [MOD] src/components/plugins/media/WavyProgressBar.tsx
    Pillola temporale fluttuante in hover/drag aggiornata via ref (zero re-render React),
    clamped ai bordi, formattata m:ss tramite formatTime e posizionata sopra la barra
    per non interferire col GlobalTooltip sottostante.
- [MOD] src/components/plugins/media/MediaPlayerColumn.tsx
    Blur-crossfade su titolo/sottotitolo al cambio brano (AnimatePresence + motion.div,
    transitionEnd filter: none per nitidezza WebView2, min-h-8.5 anti-salto) e prop
    durationSec passata alle due <WavyProgressBar>.
- [MOD] src/components/island/UltraCompactPills.tsx
    Sostituiti i 3 blocchi duplicati COMPACT_WAVEFORM_BARS con <CompactMiniWaveform />.
- [MOD] src/components/island/UltraCompactPill.tsx
    Passa animationsEnabled a UltraMediaPill e mostra <NotchBottomProgress /> per audio
    locale, GR finito e Pomodoro (senza duplicare useSmtcMedia).
- [MOD] src/components/DynamicIsland.tsx
    Integra <NotchBottomProgress /> sulla barra/pannello principale (priorità Locale →
    GR finito → SMTC → Pomodoro, ticker 1000ms solo quando un media suona a pannello
    chiuso) e passa le metriche di progresso locale/GR a UltraCompactPill.
- [MOD] src/index.css
    Keyframes @keyframes wdi-mini-wave-a / b + supporto html.no-animations e
    prefers-reduced-motion.
- [MOD] README.md e HANDOFF.md
    Aggiornati con tutte le rifiniture del Lotto 2.

Invariato di proposito: src/components/PluginIcon.tsx (LED arancione microfono mantenuto).
Zero nuove dipendenze; invariati src-tauri/*, package.json, tests/* e privacy policy.

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
