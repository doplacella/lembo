# Pacchetto MSIX per Microsoft Store — Lembo

Questa cartella contiene tutto il necessario per impacchettare **Lembo** (`lembo.exe`) come pacchetto **MSIX (`x64`)** da caricare su **Microsoft Partner Center**, dove **Microsoft firma gratuitamente il pacchetto** durante la certificazione (nessun certificato Authenticode richiesto).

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
  -Version "0.86.0.0"
```

*(L'output viene salvato in `packaging\msix\out\Lembo_0.86.0.0_x64.msix`. Non firmare questo file: Microsoft lo firma automaticamente dopo l'upload su Partner Center. L'ultima cifra della versione per lo Store deve restare `0`.)*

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

Incolla questo testo in inglese in **Notes for certification**:

> Lembo is a desktop productivity bar built with Tauri v2 (Rust + Win32/WinRT + WebView2) for Windows 10/11 (x64) with full Italian and English UI localization (`Auto | IT | EN`). It declares `internetClient`, `runFullTrust`, and `DeviceCapability Name="bluetooth"` (introduced in `0.86.0.0` for the on-demand Bluetooth device manager). `runFullTrust` is required to render a transparent, always-on-top curved overlay using DirectComposition Acrylic blur (`HostBackdropBrush`), global hotkeys, Win32 clipboard monitoring (`AddClipboardFormatListener`), native file drag-and-drop (`SHDoDragDrop`), WASAPI audio controls/spectrum, WinRT radio toggles (Wi-Fi/Bluetooth/Airplane Mode), offline OCR (`Windows.Media.Ocr`), a native Win32 eyedropper color picker, local audio playback over an authenticated loopback server (`127.0.0.1` with a random per-session token), and Windows DPAPI encryption (`CryptProtectData` / `CryptUnprotectData`, envelope `__wdiDpapiV1`) for optional local credentials. Optional on-demand features run strictly locally: Bluetooth discovery/custom pairing/Classic audio profile toggling (`Windows.Devices.Enumeration` + `bthprops.cpl`, auto-stop after 25 s), Wi-Fi network scanning/profile management (`wlanapi.dll`, security key passed only in memory to `WlanSetProfile`; Windows 11 24H2+ may require Location permission for desktop apps), and an opt-in (off by default) read-only `total_bytes`/`received_bytes` lookup from a temporary copy of Chromium `History` SQLite databases via `winsqlite3.dll` (immediately deleted after each read; no URLs or browsing history read or sent). An optional Feedback & Support widget (disabled by default) fetches public Microsoft Store reviews on demand (24 h local cache) and opens user-initiated `mailto:` or GitHub Issue links. No developer servers, ads, or telemetry are used. The executable is `lembo.exe` (`DomenicoPlacella.Lembo`, app data folder `com.architect.dynamicisland`, StartupTask `LemboStartupTask`).

## 5. Stato requisiti Store (completati da `v217`–`v218`)

- **Auto-updater GitHub rimosso (`v217`):** `tauri-plugin-updater`, `@tauri-apps/plugin-updater` e `updater.rs` sono stati rimossi; gli aggiornamenti passano esclusivamente dal Microsoft Store.
- **Avvio automatico nativo MSIX (`v217`):** `src-tauri/src/autostart.rs` utilizza `Windows.ApplicationModel.StartupTask` (`LemboStartupTask`).
- **Icona definitiva e DPAPI (`v217`–`v218`):** icona a barra curva allineata tra app e asset MSIX; `src-tauri/src/secure_store.rs` cifra a riposo con Windows DPAPI `google_oauth.json`, `google_client_config.json` e `translator_config.json`.
- **Capability Bluetooth e feature locali (`0.86.0.0`):** aggiunto `<DeviceCapability Name="bluetooth" />` in `AppxManifest.xml` per la scansione e il custom pairing on-demand; verifica impacchettamento con `makeappx.exe` e sideload `-SelfSignTest` prima dell'upload finale senza `-SelfSignTest`.
