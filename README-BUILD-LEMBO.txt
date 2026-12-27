Patch CI — Rinomina build-windows.yml -> build-lembo.yml (Lembo)
================================================================
Estrai in C:\Dev (sovrascrive i file in C:\Dev\win-dynamic-island\),
poi rimuovi il vecchio file del workflow in locale:

  Set-Location "C:\Dev\win-dynamic-island"
  git rm .github/workflows/build-windows.yml
  git status
  git add .github/workflows/build-lembo.yml .github/workflows/actions.lock README.md HANDOFF.md
  git commit -m "chore(ci): rename build-windows.yml to build-lembo.yml"
  git push

File inclusi (4):
- [NEW] .github/workflows/build-lembo.yml
    * name: Build Lembo
    * job: build-lembo
    * artifact lockfiles: lembo-lockfiles (staging temp: lembo-lockfiles)
    * artifact eseguibile/installer: lembo-windows-x64
    * NOTA: path binario mantenuto su `win-dynamic-island.exe` finche'
      [package].name in src-tauri/Cargo.toml e Executable in
      packaging/msix/AppxManifest.xml restano `win-dynamic-island`.
- [MOD] .github/workflows/actions.lock (chiave workflow aggiornata a build-lembo.yml)
- [MOD] README.md (percorso workflow e nome artifact lockfiles)
- [MOD] HANDOFF.md (percorso workflow nella nota actions.lock)
