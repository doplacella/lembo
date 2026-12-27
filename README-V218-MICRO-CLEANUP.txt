Patch v218 — Micro-pulizie codice e CI (basso rischio) per Lembo
=================================================================
Applicabile sopra C:\Dev\win-dynamic-island (con patch 0.77.3.0 e build-lembo.yml).
Estrai in C:\Dev (sovrascrive i 6 file dentro C:\Dev\win-dynamic-island\).

File modificati (6):
1. .github/workflows/build-lembo.yml
   - Step "Rust format check (strict)": rimosso `continue-on-error: true`
     (eseguire `cargo fmt --manifest-path src-tauri/Cargo.toml` in locale
     prima del push cosi' la CI resta verde).
2. README.md
   - Aggiornata la descrizione CI da `(advisory)` a `(bloccante)` preservando
     `build-lembo.yml`, URL Store `9PGLG0VFZ2R1` e conteggi test `129` / `158`.
3. src-tauri/src/plugins/google/calendar.rs
   - `encode_path_segment`: sostituito `out.push_str(&format!("{b:02X}"))` con
     lookup esadecimale `HEX_UPPER` (zero allocazioni extra, zero warning Clippy).
4. src/components/settings/context.ts
   - Rimosso il campo inutilizzato `togglePlugin` da `SettingsSectionsContext`.
5. src/components/SettingsWindow.tsx
   - Rimosso `togglePlugin` dall'oggetto `sectionsCtx` (la funzione locale e la
     chiamata interna restano intatte; versione 0.77.3 preservata).
6. src/hooks/useWindowsTheme.ts
   - Rimossa la chiamata obsoleta `html.classList.remove("wdi-native-vibrancy")`.

File volutamente lasciati invariati:
- `src/types/plugins.ts` e `src/utils/preferencesCore.ts`: campo opzionale
  legacy `settingsVibrancy` mantenuto per retrocompatibilita' dei backup JSON.
- `Cargo.toml`, `package.json`, `AppxManifest.xml`, `PRIVACY.md`, `docs/PRIVACY.md`.

Verifica consigliata su Windows (dentro C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
