Patch Lembo 0.86 — Pannello secondario reti Wi-Fi inline in Azioni Rapide (native wlanapi.dll)
==================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: patch 0.85 gia' applicata (incl. lembo-fix-bt-manager-e0282-fmt.zip e
lembo-fix-bt-manager-085-fmt.zip).
Zero nuovi crate Rust, zero nuove feature in `Cargo.toml`, zero modifiche a `Cargo.lock` o
`packaging/msix/AppxManifest.xml`: carica `wlanapi.dll` di sistema (`LOAD_LIBRARY_SEARCH_SYSTEM32`)
dinamicamente via `LoadLibraryExW` + `GetProcAddress`.

Novita' principali:
1. Split button **Wi-Fi** in `QuickActionsWidget.tsx` simmetrico a Bluetooth:
   - Parte sinistra: toggle **On/Off** completo della radio Wi-Fi.
   - Freccia `>`: apre il nuovo pannello secondario inline **`QuickActionsWifiPane.tsx`**
     (con pulsante `↗` nell'header per aprire all'occorrenza `ms-settings:network-wifi`).

2. Gestore reti Wi-Fi nativo (`src-tauri/src/plugins/wifi_manager.rs` + `useWifiManager.ts`):
   - Elenca la rete **connessa**, le reti **salvate** (in portata e fuori portata) e le reti
     **disponibili** ordinate per potenza del segnale (`0-100%`, icone a 4 barre SVG, lucchetto,
     etichetta sicurezza `WPA3` / `WPA2` / `WPA` / `WEP` / `Aperta` / `802.1X` e generazione PHY
     `Wi-Fi 4/5/6/7` da `dot11PhyTypes`).
   - **Scansione manuale (`Scansiona`)** con barra ondulata indeterminata `WavyLinearProgress`
     (`WlanScan` + attesa `1,5 s` per raccogliere i beacon freschi).
   - **Connessione:**
     - reti salvate e reti aperte / Enhanced Open (`OWE`): 1 clic (`WlanSetProfile` + `WlanConnect`);
     - reti protette `WPA3` / `WPA2` / `WPA` / `WEP` nuove: **prompt password inline** con
       toggle mostra/nascondi e checkbox *Connetti automaticamente* (la chiave viene passata solo
       in memoria a Windows via `WlanSetProfile`, mai salvata o registrata da Lembo);
     - reti aziendali `802.1X`: pulsante diretto verso le Impostazioni Wi-Fi di Windows.
   - **Disconnetti** la rete corrente senza spegnere la radio (`WlanDisconnect`).
   - **Dimentica** qualsiasi profilo salvato (`WlanDeleteProfile`) con conferma inline.
   - **Nota Windows 11 (24H2+):** se Windows restituisce `ERROR_ACCESS_DENIED (5)` per il permesso
     di accesso alla *Posizione* per le app desktop, il pannello mostra un avviso chiaro con il
     pulsante `Apri Posizione` (`ms-settings:privacy-location`).

3. Privacy:
   - `PRIVACY.md` e `docs/PRIVACY.md` aggiornati e identici byte-per-byte (Sez. 2).

File inclusi (15 + questa nota = 16 voci):
- [NEW] src-tauri/src/plugins/wifi_manager.rs (`6` comandi Rust + `5` #[test] unitari)
- [MOD] src-tauri/src/plugins/quickactions.rs (`clear_on_radio_off` su Wi-Fi off + `settings_location`)
- [MOD] src-tauri/src/plugins/mod.rs (`pub mod wifi_manager;`)
- [MOD] src-tauri/src/lib.rs (`init_wifi_manager` + `6` comandi -> 206 comandi Rust univoci)
- [MOD] src/types/plugins.ts (tipi Wi-Fi manager)
- [NEW] src/utils/wifiCore.ts + [NEW] tests/wifiCore.test.mjs (+3 test FE)
- [MOD] tsconfig.test.json (include `src/utils/wifiCore.ts`)
- [NEW] src/hooks/useWifiManager.ts
- [NEW] src/components/plugins/QuickActionsWifiPane.tsx
- [MOD] src/components/plugins/QuickActionsWidget.tsx (split button Wi-Fi apre `QuickActionsWifiPane`)
- [MOD] src/i18n/messages/it.ts & en.ts (+25 chiavi -> 1.534 chiavi IT/EN)
- [MOD] PRIVACY.md & docs/PRIVACY.md (divulgazione locale on-demand Sez. 2)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 206 (200 + 6)
- Test Rust --lib: 223 (218 + 5)
- Test frontend: 167 (164 + 3)
- Chiavi i18n IT/EN: 1.534 (1.509 + 25)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Apri *Azioni Rapide* -> freccia `>` su *Wi-Fi*: verifica rete connessa, profili salvati
     (in portata e fuori portata) e reti disponibili ordinate per segnale.
  2. Se Windows 11 blocca la scansione (errore Posizione), verifica comparsa banner + pulsante
     `Apri Posizione`, poi ripremi `Scansiona`.
  3. Prova `Disconnetti` e riconnessione 1-clic su una rete salvata; prova il prompt password
     inline su una rete protetta nuova (es. hotspot telefono) e `Dimentica` con conferma inline.
  4. Spegni e riaccendi la radio Wi-Fi dall'header del pannello: verifica stato coerente.
