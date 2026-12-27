Patch v218 — Media UI + Pillola audio locale + Fix primo piano finestre massimizzate
======================================================================================
Applicabile sopra C:\Dev\win-dynamic-island (stato v218 r2).
Estrai in C:\Dev (sovrascrive i 10 file dentro C:\Dev\win-dynamic-island\).
Include sia le 7 modifiche frontend (v218-media-ui) sia i 3 fix Rust per il primo piano.

File frontend inclusi (7):
1. src/components/DynamicIsland.tsx
   - Passa localTitle, localArtist, localCoverUrl e localPlaying a UltraCompactPill.
2. src/components/island/UltraCompactPill.tsx
   - Inoltra le prop local* a UltraMediaPill.
3. src/components/island/UltraCompactPills.tsx
   - UltraMediaPill mostra anche i file audio locali in riproduzione
     (priorita': Locale > Radio > SMTC esterno).
4. src/components/plugins/MediaWidget.tsx
   - Menu rapido superiore ridotto a "Apri file audio..." e "Apri cartella..."
     (rimosse "Sorgente: ...", "Ripetizione" e "Apri con app esterna").
   - Colonna sinistra portata a minmax(232px,0.74fr).
   - Cablaggio repeatMode/onCycleRepeat al player e isDragOver a LocalQueueColumn;
     overlay a tutto pannello nascosto quando la vista destra e' Coda locale.
5. src/components/plugins/media/MediaPlayerColumn.tsx
   - Rimossa etichetta sorgente superiore (Locale / media.appName); resta solo lo
     stato radio (Notiziario GR / Connessione... / In pausa) quando rilevante.
   - Aggiunto pulsante Ripetizione (Off / Tutte / Singola) accanto a Stop
     (abilitato per audio locale) e ridimensionati i 6 comandi per 212px utili.
6. src/components/plugins/media/LocalQueueColumn.tsx
   - Drag & drop visivo integrato (isDragOver via eventi Tauri localmedia:*).
   - Rimossi mini equalizzatore, pulsanti Su/Giu, Esterno/player predefinito,
     Aggiungi file audio, Aggiungi cartella, Casuale e Ripetizione.
7. src/components/plugins/media/WebRadioColumn.tsx
   - Tile verticali compatte su 4 colonne (3 file per le 10 stazioni abilitate di
     default; scroll verticale oltre 12 stazioni).

File Rust inclusi (3):
8. src-tauri/src/hit_test.rs
   - Esclude le finestre desktop massimizzate standard (WS_MAXIMIZE con WS_CAPTION o
     WS_THICKFRAME) dal rilevamento automatico "schermo intero".
   - Ri-afferma HWND_TOPMOST sul main thread (SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
     all'uscita da schermo intero, su perdita di WS_EX_TOPMOST, o quando un'altra
     finestra normale diventa attiva / passa a massimizzata (escludendo overlay shell
     e finestre WS_EX_TOPMOST altrui).
   - Chiama crate::acrylic::refresh_backdrop_zorder_async() dopo il SetWindowPos.
   - +3 nuovi #[test] unitari (3 -> 6 in hit_test.rs; 155 -> 158 totali).
9. src-tauri/src/lib.rs
   - Preserva WS_EX_TOPMOST_BIT (0x0000_0008) in WM_STYLECHANGING e install_top_dock_hook.
   - Imposta hwndInsertAfter = HWND_TOPMOST in WM_WINDOWPOSCHANGING (quando SWP_NOZORDER
     non e' impostato) e rimuove SWP_NOZORDER dalla SetWindowPos di install_top_dock_hook.
10. src-tauri/src/acrylic.rs
   - Aggiunti BackdropMsg::RefreshZOrder e refresh_backdrop_zorder_async() per mantenere
     WDI_AcrylicBackdrop subito sotto la finestra principale dopo il ri-allineamento z-order.

Zero nuove dipendenze; Cargo.toml, package.json e AppxManifest.xml invariati.
Comandi Tauri: 175 univoci (invariato).
Test Rust (--lib): 158 attesi (155 precedenti + 3 nuovi in hit_test.rs).
Test frontend: 130 attesi (invariato).

Verifica consigliata su Windows (dentro C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
