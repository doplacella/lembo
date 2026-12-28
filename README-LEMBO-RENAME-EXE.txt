Lembo — Helper rinomina binario interno (`win-dynamic-island.exe` -> `lembo.exe`)
=================================================================================
Estrai in C:\Dev (salva lo script in C:\Dev\win-dynamic-island\scripts\rename-exe-to-lembo.ps1).

Perché uno script locale invece di sovrascrivere file completi?
In sandbox non sono presenti gli originali aggiornati di `src-tauri/Cargo.toml`,
`packaging/msix/AppxManifest.xml`, `packaging/msix/build-msix.ps1`, `.vscode/launch.json`
e `.github/workflows/build-lembo.yml` / `build-msix.yml`. Eseguire lo script direttamente
nel repo locale aggiorna tutte le occorrenze in modo atomico senza perdere dipendenze o
personalizzazioni della 0.77.3.0 / 0.77.4.0.

Cosa viene rinominato:
- src-tauri/Cargo.toml               -> [package].name = "lembo" (lascia [lib].name = "win_dynamic_island_lib")
- packaging/msix/AppxManifest.xml    -> Executable="lembo.exe" (Application + StartupTask)
- packaging/msix/build-msix.ps1      -> lembo.exe
- packaging/msix/README.md           -> lembo.exe
- .vscode/launch.json                -> target/debug/lembo.exe
- .github/workflows/build-lembo.yml  -> **/src-tauri/target/release/lembo.exe
- .github/workflows/build-msix.yml   -> lembo.exe (se presente)
- profile-idle.ps1                   -> Get-Process "lembo", $ProcName -eq "lembo", testo errore lembo.exe
- src-tauri/src/lib.rs               -> commento doc lembo.exe

Cosa resta INVARIATO di proposito (retrocompatibilità utenti):
- `identifier` = `com.architect.dynamicisland` (mantiene `%APPDATA%\com.architect.dynamicisland\`)
- `Local\WinDynamicIsland_SingleInstance_v1` (mutex single-instance)
- `[lib].name = "win_dynamic_island_lib"` (mantiene intatto `src-tauri/src/main.rs`)
- `Package/Identity/Name = "DomenicoPlacella.Lembo"` e `StartupTask TaskId = "LemboStartupTask"`
- Cartella locale `C:\Dev\win-dynamic-island` (rinominabile a parte in `C:\Dev\lembo` se lo desideri)

Uso consigliato (PowerShell, da C:\Dev\win-dynamic-island):
  # 1) Anteprima senza modificare nulla
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\rename-exe-to-lembo.ps1 -DryRun

  # 2) Applicazione effettiva
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\rename-exe-to-lembo.ps1
  git diff

  # 3) Rigenera Cargo.lock per il nuovo package name e valida build + test
  cargo check --manifest-path src-tauri/Cargo.toml
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  npm run typecheck
  npm test
  npm run build

  # 4) Verifica manuale post-rinomina (consigliata in sideload MSIX prima dell'invio Store)
  #    - Aggiornamento sopra la build precedente (StartupTask e dati AppData preservati)
  #    - Nome visualizzato nel Mixer Volume di Windows (`Lembo` anziché `Win-dynamic-island`)
  #    - Esclusione della propria sessione SMTC in `src-tauri/src/plugins/smtc.rs`
  #    - Ricorda di includere `src-tauri/Cargo.lock` nel commit così `cargo --locked` resta verde in CI.
