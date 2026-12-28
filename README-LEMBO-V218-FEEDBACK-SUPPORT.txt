Lembo — Patch v218: Nuovo widget «Feedback e Supporto» (0.77.3.0)
=================================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ così i file
atterrano in C:\Dev\win-dynamic-island\).

Scelte applicate:
- Invio form: B (Ibrida — Email mailto: + Copia su tutte e 3 le schede; Issue GitHub
  precompilata aggiuntiva su Richieste e Bug; dettatura Win+H riusando trigger_voice_dictation;
  diagnostica sistema opt-in solo su Bug).
- Recensioni Store: B (fetch su richiesta della pagina pubblica apps.microsoft.com/detail/9PGLG0VFZ2R1,
  parsing JSON-LD/@graph + fallback con cache locale 24h in store_reviews_cache.json e link
  diretto ms-windows-store://review/?ProductId=9PGLG0VFZ2R1).
- Stato predefinito: enabled: false nel gruppo Sistema (0.77.3.0, zero nuove dipendenze).

File nuovi (6):
- [NEW] src/data/guideChapters.ts (GUIDE_CHAPTERS estratto da GuideSection.tsx)
- [NEW] src/utils/supportCore.ts (helper puri + limiti lunghezza URI + formattazione date/rating)
- [NEW] tests/supportCore.test.mjs (7 test unitari FE -> 136 totali)
- [NEW] src/components/plugins/FeedbackSupportWidget.tsx (pannello 620px / h-64 con EtchedDivider)
- [NEW] src/components/settings/utilities/SupportSettingsSection.tsx (scheda Impostazioni)
- [NEW] src-tauri/src/plugins/support.rs (open_support_uri, get_support_diagnostics,
        fetch_store_reviews + 8 test Rust -> 166 totali)

File modificati (18):
- src/components/GuideSection.tsx (include anche i 7 nomi widget allineati di lembo-patch-v218-guide-names.zip)
- src/types/plugins.ts (PluginId += "support")
- src/utils/preferencesCore.ts (DEFAULT_PLUGINS 17 -> 18, enabled: false)
- src/components/settings/shared.tsx (WIDGET_GROUPS + icona salvagente)
- src/components/settings/UtilitiesSystemSettings.tsx
- src/components/PluginIcon.tsx
- src/components/island/IslandExpandedPanel.tsx
- src/components/DynamicIsland.tsx
- src-tauri/src/plugins/mod.rs
- src-tauri/src/lib.rs (176 -> 179 comandi univoci)
- tsconfig.test.json
- tests/preferences.test.mjs (18 plugin, support enabled=false)
- src/components/AboutSection.tsx (18 widget nativi)
- packaging/msix/AppxManifest.xml (18 widget)
- PRIVACY.md e docs/PRIVACY.md (sezione Feedback, Support & Store Reviews)
- packaging/msix/README.md (Notes for certification aggiornate)
- README.md (18 moduli, voce 18, 136 test FE / 166 test Rust)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
