Patch — Aggiornamento URL ufficiale Microsoft Store (Lembo)
=============================================================
Estrai in C:\Dev (sovrascrive i 3 file dentro C:\Dev\win-dynamic-island\).

URL canonico utilizzato:
  https://apps.microsoft.com/detail/9PGLG0VFZ2R1
  (rimossi i parametri ?hl=it-it&gl=IT&ocid=pdpshare così la pagina IT|EN
   lascia che il Microsoft Store selezioni automaticamente la lingua dell'utente)

File nuovi da aggiungere: nessuno

File da sostituire (3):
- win-dynamic-island\docs\index.html
    -> C:\Dev\win-dynamic-island\docs\index.html
    * og:description: "In arrivo su Microsoft Store." -> "Disponibile su Microsoft Store."
    * CTA principale: href="https://apps.microsoft.com/detail/9PGLG0VFZ2R1" (target="_blank" rel="noopener noreferrer")
      IT: "Scarica da Microsoft Store" | EN: "Get it from Microsoft Store"
    * Requisiti (IT/EN): link cliccabile su "Microsoft Store"
- win-dynamic-island\src\components\AboutSection.tsx
    -> C:\Dev\win-dynamic-island\src\components\AboutSection.tsx
    * DEFAULT_AUTHOR_INFO.repository impostato a https://apps.microsoft.com/detail/9PGLG0VFZ2R1
    * Fallback in lettura di wdi_about_author_meta_v1 se repository è vuoto
- win-dynamic-island\README.md
    -> C:\Dev\win-dynamic-island\README.md
    * Basato sulla versione di win-dynamic-island-patch-build-lembo.zip
      (preserva build-lembo.yml e lembo-lockfiles)
    * Link ufficiale Microsoft Store sotto l'introduzione e in Distribuzione

File da eliminare: nessuno
Non toccati: docs/PRIVACY.md, PRIVACY.md (DPAPI solo al rilascio v218),
  package.json, Cargo.toml, tauri.conf.json, AppxManifest.xml, lockfile e .github\

Comandi rapidi in PowerShell:
  Expand-Archive -Path "$env:USERPROFILE\Downloads\win-dynamic-island-patch-store-url.zip" -DestinationPath "C:\Dev" -Force
  Set-Location "C:\Dev\win-dynamic-island"
  npm run typecheck
  npm run build
  git status
  git add docs/index.html src/components/AboutSection.tsx README.md
  git commit -m "docs: add official Microsoft Store link for Lembo"
  git push
