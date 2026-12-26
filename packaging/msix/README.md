# Pacchetto MSIX per Microsoft Store — Lembo

Questa cartella contiene tutto il necessario per impacchettare **Lembo** (`win-dynamic-island.exe`) come pacchetto **MSIX (`x64`)** da caricare su **Microsoft Partner Center**, dove **Microsoft firma gratuitamente il pacchetto** durante la certificazione (nessun certificato Authenticode richiesto).

## 1. Dati da recuperare su Microsoft Partner Center

Nel portale **Partner Center**, apri la tua app **Lembo** → **Product management → Product identity** e copia esattamente questi 3 valori:
- **`Package/Identity/Name`** (es. `12345DomenicoPlacella.Lembo`)
- **`Package/Identity/Publisher`** (es. `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`)
- **`Package/Properties/PublisherDisplayName`** (es. `Domenico Placella`)

*(Controlla anche nella sezione **Packages** della scheda Store che l'invio accetti pacchetti `.msix` / `.msixupload`; se la prenotazione precedente fosse bloccata esclusivamente su `EXE or MSI`, verifica in Partner Center la creazione o conversione dell'invio MSIX.)*

## 2. Creazione pacchetto `.msix` per lo Store (non firmato)

Assicurati che il **Windows 10/11 SDK** sia installato (fornisce `makeappx.exe`, `makepri.exe` e `signtool.exe`) e che eventuali variabili `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` siano presenti se vuoi includere il fallback OAuth nella build:

```powershell
cd "C:\Dev\win-dynamic-island"
powershell.exe -ExecutionPolicy Bypass -File ".\packaging\msix\build-msix.ps1" `
  -Build `
  -IdentityName "12345DomenicoPlacella.Lembo" `
  -Publisher "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" `
  -PublisherDisplayName "Domenico Placella" `
  -Version "0.77.2.0"
```

*(L'output viene salvato in `packaging\msix\out\Lembo_0.77.2.0_x64.msix`. Non firmare questo file: Microsoft lo firma automaticamente dopo l'upload su Partner Center. L'ultima cifra della versione per lo Store deve restare `0`.)*

## 3. Test locale tramite sideload (prima dell'upload)

Per testare in locale l'app impacchettata come MSIX su Windows 10/11, aggiungi **`-SelfSignTest`** (genera un certificato di test locale) — ricordati poi di rieseguire il comando **senza** `-SelfSignTest` prima dell'upload in Partner Center:

```powershell
powershell.exe -ExecutionPolicy Bypass -File ".\packaging\msix\build-msix.ps1" `
  -IdentityName "12345DomenicoPlacella.Lembo" `
  -Publisher "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" `
  -PublisherDisplayName "Domenico Placella" `
  -SelfSignTest
```

Installa il file `.cer` indicato nello script in `TrustedPeople` (da PowerShell Amministratore), poi fai doppio clic sul `.msix` (oppure `Add-AppxPackage`) e verifica:
- Barra fluttuante `S-Curve` + sfondo **Acrylic DirectComposition** e **Vetro Liquido**
- Shortcut globali (`Alt+Space`, `Ctrl+Shift+V`, `Alt+Shift+S`, `Alt+N`)
- Listener Appunti (`AddClipboardFormatListener`), `Windows.Media.Ocr` e drag-out OLE (`SHDoDragDrop`)
- Condivisione Wi-Fi/QR locale (`lan_share.rs`) e salvataggio in `%USERPROFILE%\Downloads\DynamicIsland`
- Icona curva ciano **senza riquadro** sulla taskbar e in `Alt+Tab` (`altform-unplated`)

## 4. Nota giustificativa `runFullTrust` per Partner Center

Incolla questo testo in inglese in **Notes for certification** (insieme alla nota sulla lingua UI attualmente in italiano):

> Lembo is a desktop productivity bar built with Tauri v2 (Rust + Win32/WinRT + WebView2). It requires the `runFullTrust` capability to operate as a transparent, always-on-top curved overlay anchored to the top edge of the monitor using DirectComposition Acrylic blur (`HostBackdropBrush`), global hotkeys, Win32 clipboard monitoring (`AddClipboardFormatListener`), native file drag-and-drop (`SHDoDragDrop`), WASAPI audio controls/spectrum, WinRT radio toggles (Wi-Fi/Bluetooth/Airplane Mode), offline OCR (`Windows.Media.Ocr`), and Windows DPAPI encryption for optional local credentials. No developer servers, ads, or telemetry are used. The installer/package is available for Windows 10/11 (x64); the app UI is currently in Italian, with English UI localization planned.

## 5. Modifiche consigliate al codice prima della sottomissione finale (`v214`)

1. **Disabilitare l'auto-updater GitHub dentro MSIX (`updater.rs` + `AboutSection.tsx`):** rilevare a runtime la presenza di identità pacchetto via `GetCurrentPackageFullName` (Win32) e mostrare `"Aggiornamenti gestiti dal Microsoft Store"`, bloccando `check_for_updates` e `install_available_update` (in linea con le policy Store per gli aggiornamenti MSIX).
2. **Avvio automatico nativo MSIX (`src-tauri/src/autostart.rs`):** quando il processo gira in un pacchetto MSIX, usare `Windows.ApplicationModel.StartupTask::GetAsync("LemboStartupTask")` al posto di scrivere in `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` (perché il percorso in `WindowsApps\<PackageFullName>` cambia a ogni aggiornamento).
3. **Includere la nuova icona a barra curva (`win-dynamic-island-icons-lembo.zip`):** estrarla in `C:\Dev` prima di compilare `win-dynamic-island.exe`, così icona finestra/tray ed asset MSIX coincidono.
