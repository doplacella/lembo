Patch Lembo 0.85 — Gestione Bluetooth inline (scansione, custom pairing, Connect/Disconnect Classic, Unpair) + split button Wi-Fi
==================================================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: patch 0.84 gia' applicata (incl. lembo-fix-downloads-084-fmt.zip).
Zero nuovi crate Rust o pacchetti npm esterni: aggiunge solo le feature WinRT `Devices_Bluetooth`
e `Devices_Enumeration` al crate `windows 0.58` gia' presente in `Cargo.toml` e la dichiarazione
`<DeviceCapability Name="bluetooth" />` in `packaging/msix/AppxManifest.xml`.

Novita' principali:
1. Split button su **Bluetooth** e **Wi-Fi** nel pannello `Azioni Rapide`:
   - **Bluetooth:** parte sinistra = toggle On/Off completo radio; freccia `>` = apre il pannello
     secondario Bluetooth inline (`QuickActionsBluetoothPane.tsx`).
   - **Wi-Fi:** parte sinistra = toggle On/Off completo radio; freccia `>` = apre le Impostazioni
     Wi-Fi di Windows (`ms-settings:network-wifi`, predisposto per eventuale lista reti futura).

2. Pannello secondario Bluetooth inline (`bt_manager.rs` + `useBluetoothManager.ts`):
   - **Scansione on-demand Classic + BLE** tramite WinRT `DeviceWatcher` (`250 ms` batching,
     stop automatico dopo `25 s`, alla chiusura del pannello o spegnendo la radio Bluetooth).
   - **Custom Pairing inline** (`DeviceInformationPairing.Custom.PairAsync` con `Deferral` e
     `Condvar`, timeout `60 s`): supporta `confirmOnly`, `confirmPinMatch`, `displayPin`
     (chiama `Accept()` immediato mentre l'utente digita il codice sul dispositivo) e `providePin`.
   - **Colonna Accoppiati:** mostra stato connesso/accoppiato, trasporto (`Classic` / `BLE`),
     eventuale `%` batteria abbinata da `btDevices`, pulsante `Connetti` / `Disconnetti` sui
     dispositivi audio Classic tramite `bthprops.cpl` (`BluetoothSetServiceState` su profili
     audio `0x1108/110A/110B/110C/110E/111E`) e pulsante `Rimuovi` (`UnpairAsync` + fallback
     `BluetoothRemoveDevice`) con conferma inline.
   - *(Limite Windows: per i dispositivi BLE puri non esiste una API pubblica `Disconnect()`; su
     quelli viene mostrato solo `Rimuovi` con conferma.)*

3. Privacy & Manifest:
   - `PRIVACY.md` e `docs/PRIVACY.md` aggiornati e identici byte-per-byte (Sez. 2).
   - `<DeviceCapability Name="bluetooth" />` aggiunto in `packaging/msix/AppxManifest.xml`.
   - Nessun indirizzo MAC o PIN salvato su disco o inviato fuori dal PC.

File inclusi (18 + questa nota = 19 voci):
- [MOD] src-tauri/Cargo.toml (`Devices_Bluetooth`, `Devices_Enumeration` su `windows 0.58`)
- [MOD] packaging/msix/AppxManifest.xml (`<DeviceCapability Name="bluetooth" />`)
- [NEW] src-tauri/src/plugins/bt_manager.rs (`9` comandi Rust + `5` #[test] unitari)
- [MOD] src-tauri/src/plugins/quickactions.rs (stop scansione BT su radio off + `settings_wifi`/`settings_bluetooth`)
- [MOD] src-tauri/src/plugins/mod.rs (`pub mod bt_manager;`)
- [MOD] src-tauri/src/lib.rs (`init_bt_manager` + `9` comandi -> 200 comandi Rust univoci)
- [MOD] src/types/plugins.ts (tipi Bluetooth manager & custom pairing)
- [NEW] src/utils/bluetoothCore.ts + [NEW] tests/bluetoothCore.test.mjs (+3 test FE)
- [MOD] tsconfig.test.json (include `src/utils/bluetoothCore.ts`)
- [NEW] src/hooks/useBluetoothManager.ts
- [NEW] src/components/plugins/QuickActionsBluetoothPane.tsx
- [MOD] src/components/plugins/QuickActionsWidget.tsx (split button Bluetooth & Wi-Fi)
- [MOD] src/components/island/LemboActiveWorkspace.tsx (forward `btDevices` & `animationsEnabled`)
- [MOD] src/i18n/messages/it.ts & en.ts (+31 chiavi -> 1.509 chiavi IT/EN)
- [MOD] PRIVACY.md & docs/PRIVACY.md (divulgazione locale on-demand Sez. 2)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 200 (191 + 9)
- Test Rust --lib: 218 (213 + 5)
- Test frontend: 164 (161 + 3)
- Chiavi i18n IT/EN: 1.509 (1.478 + 31)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Apri *Azioni Rapide*: clicca la parte sinistra di *Bluetooth* e *Wi-Fi* per verificare il
     toggle On/Off immediato; clicca la freccia `>` su *Wi-Fi* per aprire le Impostazioni Windows.
  2. Clicca la freccia `>` su *Bluetooth*: verifica elenco *Accoppiati* (con `%` batteria se
     presente), barra ondulata indeterminata durante scansione e auto-stop dopo 25 s o alla chiusura.
  3. Metti in pairing un dispositivo reale (es. cuffie/speaker/mouse) -> clicca `Abbina` e
     verifica il prompt inline (`confirmOnly` / `confirmPinMatch` / `providePin` / `displayPin`).
  4. Su cuffie/speaker Classic connessi: prova `Disconnetti` e poi `Connetti`, infine `Rimuovi`
     con conferma inline.
