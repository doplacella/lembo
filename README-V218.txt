Patch v218 — Media locali unificati (Opzione 2) per Lembo
=========================================================
Destinata al prossimo aggiornamento (es. 0.77.3.0 o 1.0.0.0).
NON modificare la build 0.77.2.0 attualmente in valutazione su Microsoft Partner Center.

Ordine di estrazione consigliato (in C:\Dev):
1. Estrai prima: lembo-patch-dpapi-v218.zip (crea src-tauri/src/secure_store.rs).
2. Estrai poi:   win-dynamic-island-patch-v218-local-media.zip
   (lib.rs incluso in questa patch contiene gia' `mod secure_store;`, quindi
    non sovrascrive ne' perde la patch DPAPI).

File inclusi (20 — pacchetto completo DPAPI + Media locali + pulizia intestazioni UI):
- [NEW] src-tauri/src/plugins/local_media.rs
    Playlist persistente (local_media_playlist.json, avvio silenzioso in pausa,
    pulizia file rimossi), scansione ricorsiva cartelle, parser ID3v2.3/v2.4
    minimale (TIT2/TPE1/TALB/APIC), server loopback 127.0.0.1:0 con token tok
    e Range HTTP 206/416 (std::fs in spawn_blocking, zero feature tokio/fs).
    10 nuovi comandi Tauri (165 -> 175). 6 #[test] Rust.
- [MOD] src-tauri/src/plugins/mod.rs (pub mod local_media;)
- [MOD] src-tauri/src/lib.rs (mod secure_store; + 10 comandi local_media +
    init_local_media + ACTIVE_DROP_TARGET AtomicU8: dropshelf/filetools/media
    con offload in spawn_blocking sul Drop media per non bloccare la UI)
- [MOD] src/types/plugins.ts (tipi LocalMedia*)
- [NEW] src/utils/localMediaCore.ts (helper puri senza import esterni)
- [MOD] tsconfig.test.json (include localMediaCore.ts)
- [NEW] tests/localMedia.test.mjs (5 test unitari frontend)
- [NEW] src/hooks/useLocalMedia.ts (<audio> dedicato, ripristino silenzioso,
    load src sicuro senza race play()/load(), persistenza posizione ~5s e su
    pausa/unload, drag & drop)
- [NEW] src/components/plugins/media/LocalQueueColumn.tsx (coda locale h-54)
- [MOD] src/components/plugins/MediaWidget.tsx (priorita' Locale > Radio > SMTC
    con pausa reciproca a 3 vie, menu Sorgente ▾, pill-and-dot Player | Coda |
    Web Radio, overlay Drag & Drop)
    NOTA: MediaPlayerColumn.tsx v217 resta INVARIATO.
- [MOD] src/components/DynamicIsland.tsx (useLocalMedia al root, coordinamento
    pausa tra Locale/Radio/News GR/SMTC, drop target "media")
- [NEW] README-V218.txt

Invariati (non inclusi in questa patch):
- Cargo.toml, Cargo.lock, package.json, package-lock.json
- webradio.rs, smtc.rs, MediaPlayerColumn.tsx, IslandExpandedPanel.tsx,
  UltraCompactPills.tsx, AppxManifest.xml
- (Inclusi invece in questa versione completa: NotesWidget.tsx senza "Note & To-Do"
  e CalendarWidget.tsx senza titolo "Calendario" nell'intestazione)

Verifica consigliata su Windows (dentro C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings

Conteggi Rust attesi (con DPAPI + v218):
  - Comandi generate_handler!: 175 univoci (165 + 10)
  - Test Rust --lib: 145 (v217) + 4 (secure_store) + 6 (local_media) = 155
  - Test frontend: +5 rispetto al totale precedente (localMedia.test.mjs)

Pulizia intestazioni UI inclusa:
- [MOD] src/components/plugins/NotesWidget.tsx (rimossa etichetta "Note & To-Do";
  riga intestazione resa condizionale quando vuota per evitare spazio inutile)
- [MOD] src/components/plugins/CalendarWidget.tsx (rimosso titolo "Calendario"
  nell'intestazione; invariati aria-label/label dei campi filtro e form evento)
  (FocusWidget.tsx non richiede modifiche: contiene solo un commento JSX)

Layout verticale pannello Media (r4):
- [MOD] MediaWidget.tsx: layout fisso Player | colonna verticale (menu sorgente,
  icone Karaoke / Coda locale / Web Radio, folder file multipli) | vista destra
- [MOD] WebRadioColumn.tsx: 2 colonne compatte, grafica tile uniforme anche
  da selezionata/attiva, rimossi equalizzatore e pallino buffering
- [MOD] LocalQueueColumn.tsx: toolbar compatta a sole icone per mezza larghezza
- [MOD] DynamicIsland.tsx: forza sempre larghezza 2 colonne sul pannello media
- NOTA: MediaPlayerColumn.tsx non allegato — inviarlo per rimuovere l'icona Karaoke interna
