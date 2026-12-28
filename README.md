# Lembo (Tauri v2 + Rust + Win32)

Barra superiore fluttuante (**ex Win Dynamic Island**) stile *Notch* integrata nella cornice alta del monitor per Windows 10/11, realizzata con backend **Rust / Win32 / WinRT** e frontend **React 19 + TypeScript + Tailwind CSS**.

Disponibile su [**Microsoft Store**](https://apps.microsoft.com/detail/9PGLG0VFZ2R1) (pacchetto MSIX `x64`).

## Caratteristiche principali

- **Linguetta fluida a larghezza adattiva e overflow `⋯`:** da chiusa occupa solo lo spazio reale delle icone e si espande orizzontalmente/verticalmente solo all'apertura del pannello; supporta cassetto overflow `⋯` e visibilità contestuale per *Riunioni*.
- **Ultra-compatta con rotella mouse, tasto destro rapido e sezione Pillole dedicata:** scorri la rotellina verso l'alto sulla riga icone per ridurre e verso il basso sulla pillola per riaprire; il tasto destro esegue azioni rapide contestuali sulle icone (senza aprire le Impostazioni); in *Impostazioni → Pillole* configuri i **LED Privacy centrati** (con le altre pillole attive bilanciate simmetricamente a sinistra e a destra), Media (file locali, radio o SMTC; senza karaoke in pillola), Pomodoro, Meteo, **Mail non lette Gmail** (richiede *Gmail API* nel progetto Google Cloud), più i toggle opzionali per **WhatsApp**, **Prossimo evento Calendar** e **Batteria**.
- **Riordinamento rapido nella barra:** trascina le icone orizzontalmente lungo la barra superiore per personalizzarne l'ordine e salva automaticamente la disposizione; in *Impostazioni → Barra e Monitor* è presente il pulsante *Ripristina ordine*.
- **Divisori incisi `2px` (`EtchedDivider`) e Tooltip a tema (`GlobalTooltip`):** divisori incisi (`1px` solco scuro + `1px` luce chiara sfumati `15%` su `var(--wdi-accent)`) applicati in tutti i pannelli (incluso *Meteo* con `.wdi-weather-etched`) e nella finestra Impostazioni; tutti i tooltip `title=` vengono intercettati e disegnati come pillole flottanti nello stile della notifica *Volume*, coerenti col tema della superficie e l'accento attivo.
- **Acrylic reale dietro la notch curva, GPU Step 3 & Vibrancy nativa:** sfocatura desktop in tempo reale tramite **DirectComposition (`HostBackdropBrush` + `GaussianBlur` GPU via `CompositionEffectBrush` + `CompositionGeometricClip` antialiasata) su finestra adattata esattamente alla notch con `WS_EX_NOREDIRECTIONBITMAP` e frame DWM disabilitato** (con fallback automatico SVG/CSS), sfondi **Meteo WebGL2 + particelle Canvas 2D**, **spettro audio `SpectrumCanvas` (Canvas 2D)** con *peak-hold* e riflesso (0% CPU in silenzio), **morphing liquido SVG** con onde caustiche, accento uniforme `--wdi-accent` con contrasto adattivo `--wdi-accent-on-solid` esteso a tutti i pannelli, widget, 5 tile *Strumenti File*, icone barra in hover, divisori e `SpectrumCanvas` (mantenendo distinti i colori semantici di stato e lo sfondo neutro delle Impostazioni), profilo **S-Curve continua (`Bézier cubica`, `src/utils/notchGeometry.ts`)** condiviso tra barra extra-compatta (`26px`), barra normale (`36px`) e pannelli espansi (angoli inferiori squircle G2 da `28px`), 7 finiture di superficie (incluso **Vetro Liquido / `liquid-glass`**), controllo **Ombra Barra** (`0%–100%`, morbidezza `2–36 px` e 4 preset), **Zoom nativo della barra** (`75%–150%` o modalità **`Auto`** via WebView2 `set_zoom`, con Impostazioni sempre al `100%`), icone duotone `1.75px` e controlli *Glass*.
- **HUD di sistema & resilienza:** pillola flottante esterna centrata a **`10 px` sotto il bordo inferiore** della barra e dei pannelli espansi (**escluso Volume**), attiva anche in **modalità Ultra-compatta** (polling leggero master/mute/dispositivo senza cattura spettro FFT) su variazioni di **volume, mute, luminosità, uscita audio/cuffie, batteria Bluetooth (connessione / `<= 20%`), alimentatore e Bloc Maiusc (`system:caps-lock`)**, isolamento errori React per singolo pannello con **`PanelErrorBoundary`** (`src/components/ui/PanelErrorBoundary.tsx`), anelli `:focus-visible` e rispetto di `prefers-reduced-motion`.
- **Finestra Impostazioni, accesso Google unificato e About (`⚙`):** pannello nativo con un unico pulsante globale per l'accesso Google sotto il nome dell'app (con foto profilo quando connesso, diagnostica di progetto e sorgente Client ID e reset automatico del token al cambio progetto), gruppi sidebar essenziali (*Sistema*, *Panoramica*, *Multimedia*, *Produttività*, *Utilità*, *Sistema*), gestione monitor, scorciatoie globali personalizzabili, backup JSON, configurazione dei 18 moduli e sezioni **Guida** e **About**.

## Widget inclusi (18 moduli)

1. **Dashboard (Panoramica Bento):** header compatto con selettore profilo contesto (**Lavoro / Personale**), meteo e Spotlight; riga superiore con prossime riunioni, To-Do spuntabili e meteo + **Day Progress**; riga inferiore con anteprima messaggi (`1/3`), **Launcher a ventaglio con icone sovrapposte** (fino a **16 collegamenti personali** su **una sola riga** — oltre 8 scorrevole come **carosello con rotella del mouse** e frecce `‹`/`›` — con **icone reali Windows** estratte via `SHGetFileInfoW` e rilevamento automatico in *Impostazioni → Dashboard*) e colonna verticale destra da **4 toggle rapidi** (`32 px`: *Non disturbare*, *Mic*, *Wi-Fi*, *Bluetooth*).
2. **Spotlight (`Alt + Space`):** ricerca unificata con prefissi (`note:`, `appunti:`, `file:`, `cal:`, `calc:`), calcolatrice sicura e convertitore unità inline.
3. **Media Player:** architettura modulare (`plugins/media/` + `local_media.rs`) su pannello omogeneo `620px` (`592px` interni × `256px` / `h-64`) diviso da due **`EtchedDivider` verticali** (`2px`): a sinistra il lettore verticale (copertina `100×100px`, badge radio in overlay, **barra sinusoidale stile *Material 3 Expressive*** `WavyProgressBar.tsx` con thumb a pillola, drag/*seek* e onda **LIVE** / **GR ±10s**, e **6 comandi** distribuiti uniformemente: *Shuffle*, *Prev*, *Play/Pausa*, *Next*, *Stop* e *Ripetizione*); al centro la rail verticale (`w-10`) con menu rapido (*Apri file…* / *Apri cartella…*), 3 viste commutabili con clic o rotellina (**Karaoke / Coda locale / Web Radio**, zero pallini sulle icone) e svuota/contatore coda; a destra:
   - **Karaoke `Spotlight Focus`:** 3 versi centrati (`-1 / 0 / +1`), verso attivo in evidenza (`18.5/21/23px`) con aura radiale accento, barra avanzamento del verso, controlli sincronia/ricerca in hover/focus e onda animata `.wdi-karaoke-wave` (*Strumentale*);
   - **Coda locale (audio locale integrato):** riproduzione in WebView2 di `MP3`, `WAV`, `M4A`, `AAC`, `OGG`, `Opus`, `FLAC` e `WebM` tramite server loopback autenticato (`127.0.0.1` con token di sessione e Range `206`/`416`), playlist persistente (`local_media_playlist.json`, avvio silenzioso in pausa), tag ID3/copertine, drag & drop file/cartelle e riordino tracce tramite Pointer Events (con reset pulito `<audio>` via `removeAttribute("src"); load()` per evitare falsi errori a coda vuota);
   - **Web Radio:** griglia persistente su **4 colonne** (accensione/spegnimento diretto cliccando la tile), failover waterfall `proxy-first` (loopback `127.0.0.1` chunked + `TCP_NODELAY`, pipeline **MSE → Web Audio → `<audio>`**, `curl.exe` Schannel/`--http0.9`, sniffing MIME, riscrittura HLS `.m3u8`, cache Radio-Browser TTL `48h` e icone `TVITALIA`), gestione completa in **Impostazioni → Web Radio**.
   - **Esclusività audio a 3 vie:** l'avvio di una nuova sorgente (file locale, Web Radio/GR o app esterna SMTC) interrompe automaticamente la precedente tramite `media_pause` (`TryPauseAsync()`) e coordinamento globale nella radice `DynamicIsland.tsx` (guard anti-rimbalzo `1200ms`).
4. **Volume:** layout minimale a **due colonne** con spettro audio WASAPI loopback on-demand e slider master a sinistra, tendina dispositivo di uscita e mixer per singola app a destra (regolazione fine con rotella mouse).
5. **Riunioni:** indicatori hardware live di microfono e fotocamera, **Specchio webcam rapido pre-call** (on-demand, altezza adattiva al sensore `4:3`–`16:9` fino a `248–268 px` con richiesta `1280×720` ideale), mute universale del microfono e avvio rapido di Zoom, Google Meet e Microsoft Teams.
6. **Google Calendar & Icona Gmail:** pannello borderless minimale con header compatto (`Oggi`, mese/anno e icone `+`, `↻`, vista Mese/Settimana, ricerca `🔍`), cambio mese/settimana con **rotella del mouse e transizione morbida**, rail verticale 3 mesi, giorno selezionato in cerchio pieno con pallino eventi sottostante, agenda pulita con orari impilati a sinistra e campo **`location` (luogo/sala)** integrato, supporto ai **calendari secondari (`calendarList`)** con colori, spostamento tra calendari in modifica e promemoria (`2/5/10/15 min`). Le email Gmail non lette sono nell'**icona busta accanto all'ingranaggio Impostazioni** e nella pillola neutra in modalità Ultra-compatta.
7. **File Recenti e Google Drive:** filtro di ricerca unificato locali + Drive con **singolo pulsante di aggiornamento combinato**, invio rapido `+` alla mensola *Clipboard* e Drive condivisi selezionabili.
8. **Clipboard (`Ctrl + Shift + V`):** pannello borderless minimale con divisore inciso verticale tra *Cronologia Appunti* via listener nativo Win32 `AddClipboardFormatListener` (barra ricerca con cestino *Svuota*, **mascheramento automatico di OTP, chiavi API, token, password e carte Luhn** con sblocco occhio e **auto-rimozione opzionale `2/5/15 min`**, testi + immagini `CF_DIB` con miniature JPEG, file PNG originali su disco, `→Note` e `→Mensola`) a sinistra e *Area di Appoggio File* (icone reali Windows `28×28 px` e miniature vere per foto, barra azioni `Copia`, `.zip`, trascinatore, **QR**, **`+`** e cestino *Svuota*, **condivisione Wi-Fi / QR locale Telefono ↔ PC** con token temporaneo e scadenza `5/10/30 min`, svuotamento alla chiusura opzionale) a destra.
9. **Strumenti File:** griglia simmetrica **3×2** con *Ridimensiona & Comprimi*, *Converti Formato* (`JPG`/`PNG`/`WebP`/`BMP`), *Immagini → PDF*, *PDF Rapido*, *Rinomina in blocco* e **Archivi ZIP** (comprimi ed estrai in sottocartella dedicata con `tar.exe` nativo), **barra di avanzamento live** (`filetools:progress`), **drag-out nativo OLE Win32 (`SHDoDragDrop`)** verso Esplora Risorse/Desktop (anche da *Area di Appoggio*) e invio rapido **`→ Mensola`**.
10. **Contatti (Google Contacts + WhatsApp):** pannello borderless minimale con divisore inciso verticale e griglia (fino a **10.000 contatti**) a icone dei preferiti Google Contacts (tile sempre ***Cognome Nome*** su due righe, rubrica/ricerca commutabile tra *Cognome Nome* e *Nome Cognome*, aggiunta/rimozione, riordino tramite trascinamento e azioni rapide WhatsApp/Email/Tel) a sinistra e notifiche Windows di WhatsApp Desktop/Web a destra.
11. **Screenshot (`Alt + Shift + S`):** pannello borderless minimale con watcher nativo Win32 `ReadDirectoryChangesW` (0% CPU in attesa), galleria Cover-Flow 3D (miniature **640×400 `Lanczos3` JPEG 90**, `←`/`→`/`Canc`), Copia/Apri/**`OCR` offline (`Windows.Media.Ocr`)**/Elimina (`X` con conferma) a sinistra e tile rapidi a destra.
12. **Focus (Note e Timer) (`Alt + N`):** pannello borderless minimale con divisore inciso verticale tra *Note Rapide / To-Do* (tag `Lavoro`/`Personale`/`Urgente`, filtro e copia lista) a sinistra e *Timer Pomodoro* circolare persistente giornalmente (ghiera analogica `60 min` con pomello trascinabile `5–60 min` e scatti `Shift` da `5m`, **selettore *Target Focus*** tra Automatico / To-Do attivi / eventi Calendar di oggi / Focus libero e **promemoria opzionale *Eye Break* `20-20-20`**) a destra.
13. **Meteo:** pannello **full-bleed** (`WeatherShaderCanvas`) con pulsanti **7 giorni** e **Aggiorna** a sinistra, **Alba/Tramonto** con icone orizzonte e **arco solare ampliato**, probabilità precipitazioni e **striscia oraria a 12 ore** da Open-Meteo (`hourly`), divisori incisi `.wdi-weather-etched` ad alto contrasto, vista estesa a 7 giorni con barra termica relativa, fino a 3 città preferite e *Set Icone Condizioni Meteo* (**5 stili**); aggiornamento ogni **60 min** con priorità ai **Servizi di localizzazione Windows** (`Geolocator`) e fallback IP multi-provider con consenso (`ipwho.is`, `ipapi.co`, `get.geojs.io`).
14. **Azioni rapide:** toggle nativi **Bluetooth, Wi-Fi e Modalità Aereo (radio WinRT con memoria persistente dello stato radio)**, svuotamento Cestino, blocco sessione, spegnimento schermo, sospensione, riavvio, **Terminale** (`wt.exe` con fallback `powershell.exe`) e collegamenti rapidi a Audio/Focus (`ms-settings:quiethours`).
15. **Sistema e Batteria:** pannello unificato borderless a 3 schede con griglia panoramica 3×2 live in *Salute PC* (*CPU*, *Memoria*, *Disco*, *Rete*, *Latenza*, *Batteria*), *Rete* e *Batteria* (con gamma software multi-monitor via `CreateDCW` + persistenza e **batteria periferiche Bluetooth via PnP**) con sparkline e polling adattivo.
16. **Traduttore:** pannello a due riquadri simmetrici con pulsante traduci (`→`) e scambio (`↔`), **MyMemory** predefinito senza chiave + **DeepL API** opzionale (cifrata a riposo via Windows DPAPI in `translator_config.json`), rilevamento lingua offline in Rust + locale utente Windows (`GetUserDefaultLocaleName`) con *auto-flip* sulla lingua secondaria, **dettatura vocale `Win+H`** (`SendInput`), **OCR da immagine** collegato a `ocr_from_picked_image` e **cronologia rapida** locale delle ultime 10 traduzioni.
17. **News:** pannello a due colonne stile Android Auto con **elenco notizie RSS** (**ANSA**, **Sky TG24**, **Rai News**, filtri per testata, ricerca e cache TTL `10 min` in Rust) a sinistra e **tile audio dei soli giornali radio `GR` on-demand** con **copertine ufficiali `<itunes:image>` e loghi `TVITALIA`** (**Sky TG24**, **ANSA Daily**, **RAI GR1/GR2/GR3**) instradate sul **Media Player** integrato con **pausa/ripresa, barra di avanzamento/*seek* ±10s e Stop**.
18. **Feedback e Supporto** *(disattivato per impostazione predefinita)*: pannello a 2 colonne con **Help** (guida ricercabile condivisa con Impostazioni tramite `src/data/guideChapters.ts`), **Recensioni** (lettura su richiesta della pagina pubblica Microsoft Store con cache locale `24h` in `store_reviews_cache.json` e link diretto per lasciare una recensione), **Feedback** (`mailto:` + `Copia`), **Richieste** e **Bug** (`mailto:` + Issue GitHub precompilata + dettatura vocale `Win+H` + diagnostica sistema opt-in su Bug).

## Compilazione

### Requisiti
- Node.js 22+
- Rust toolchain (`stable`) + Visual Studio C++ Build Tools (Windows)

### Comandi locali
```bash
npm install
npm run typecheck     # Controllo tipi TypeScript (tsc --noEmit)
npm test              # Test unitari frontend (node:test, zero dipendenze)
npm run tauri dev     # Sviluppo
npm run tauri build   # Build eseguibile Windows
```

### Controlli backend Rust & CI
```bash
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo test --manifest-path src-tauri/Cargo.toml --lib
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
```

Il workflow `.github/workflows/build-lembo.yml` esegue `typecheck`, test unitari frontend (`tests/`, 136 test) e Rust (`#[cfg(test)]`, 177 test; `177` comandi univoci in `generate_handler!`), controllo di formattazione `cargo fmt --check` (bloccante), analisi `clippy --all-targets -- -D warnings` (bloccante) e build release Windows su push e pull request verso `main`.

### Lockfile e build riproducibili (`npm ci` + `cargo --locked`)
Quando `package-lock.json` e `src-tauri/Cargo.lock` sono committati nel repository, il workflow abilita automaticamente `npm ci`, `cargo fetch --locked`, `cargo test --locked` e `cargo clippy --locked`. Se mancano, emette un avviso, esegue il fallback e carica l'artifact **`lembo-lockfiles`** con i file generati su `windows-latest`.

Per generarli subito in locale su Windows (PowerShell; lo script gestisce in automatico anche `allow-remote = "none"` di npm 12+ usando `--allow-remote=all` solo per quel comando e verifica che tutti gli URL risolti puntino a `https://registry.npmjs.org/`):
```powershell
pwsh -ExecutionPolicy Bypass -File scripts/generate-lockfiles.ps1
git add package-lock.json src-tauri/Cargo.lock
git commit -m "chore(ci): commit lockfiles for reproducible builds"
```

### Architettura modulare principale
- **`src/utils/notchGeometry.ts`:** generatore puro della silhouette **S-Curve continua** condiviso tra barra principale, pillola extra-compatta, anteprima Impostazioni e specchiato in `src-tauri/src/acrylic.rs`.
- **`src/hooks/useBarDragReorder.ts`:** trascinamento orizzontale e riordino persistente delle icone nella barra principale.
- **`src/App.tsx`:** code-splitting tramite `React.lazy` + `Suspense` (protetto da `PanelErrorBoundary`) per `SettingsWindow`, così la barra principale non carica il bundle delle Impostazioni all'avvio.
- **`src/components/ui/`:** componenti UI riutilizzabili (`EtchedDivider.tsx`, `GlobalTooltip.tsx`, `PanelErrorBoundary.tsx`, `GlassSelect.tsx`, `GlassSlider.tsx`).
- **`src/data/guideChapters.ts`:** capitoli guida condivisi tra *Impostazioni → Guida* (`GuideSection.tsx`) e il widget *Feedback e Supporto*.
- **`src/components/island/`:** sotto-componenti estratti da `DynamicIsland.tsx` (`constants.ts`, `NotchBackdropSvg.tsx`, `IslandOverflowDrawer.tsx`, `IslandExpandedPanel.tsx`, `SystemHudStrip.tsx`, `UltraCompactPills.tsx`, `UltraCompactPill.tsx`).
- **`src-tauri/src/plugins/local_media.rs` + `src/hooks/useLocalMedia.ts` + `src/utils/localMediaCore.ts`:** player audio locale, playlist persistente, tag ID3/copertine e server loopback autenticato (`tests/localMedia.test.mjs`).
- **`src-tauri/src/plugins/support.rs` + `src/utils/supportCore.ts`:** URI di supporto validati, diagnostica opt-in e parser/cache `24h` delle recensioni Store (`tests/supportCore.test.mjs`).
- **`src-tauri/src/plugins/google/`:** modulo Google Workspace suddiviso per dominio (`mod.rs`, `models.rs`, `auth.rs`, `calendar.rs`, `contacts.rs`, `drive.rs`, `gmail.rs`).
- **`src-tauri/src/plugins/filetools/`:** modulo *Strumenti File* suddiviso per dominio (`mod.rs`, `models.rs`, `helpers.rs`, `images.rs`, `rename.rs`, `pdf.rs`, `archive.rs`).
- **`src/components/settings/appearance/`:** sotto-componenti estratti da `AppearanceSettingsSection.tsx` (`constants.ts`, `AppearanceLivePreview`, `AppearanceThemeTab`, `AppearanceSurfaceTab`, `AppearanceEffectsTab`, `AppearanceMotionTab`).
- **`src/components/settings/RadioSettingsSection.tsx`:** linguetta dedicata *Web Radio* nella barra laterale delle Impostazioni (`WebRadioSettingsCard`).
- **`src/components/settings/utilities/`:** sezioni estratte da `UtilitiesSystemSettings.tsx` (`Dashboard`, `Screenshot`, `ClipboardDropShelf`, `Focus`, `Weather`, `Contacts`, `Spotlight`, `Translator`, `News`, `QuickActions`, `Support`).
- **`src-tauri/src/plugins/news.rs` + `src/utils/newsCore.ts`:** aggregatore RSS/Atom e parser `<enclosure>` podcast con cache TTL `10 min`, guardia SSRF e tile audio *News* (`tests/newsCore.test.mjs`).
- **`src-tauri/src/plugins/translator.rs` + `src/utils/translatorCore.ts`:** modulo Traduttore (MyMemory/DeepL, rilevamento lingua offline, locale Windows, dettatura `Win+H` e cache; `tests/translator.test.mjs`).
- **`src/utils/qrCodeCore.ts`:** generatore puro QR Code Model 2 (ISO/IEC 18004, ECC M, Versioni 1–6) e path SVG singolo a zero dipendenze (`tests/qrCode.test.mjs`).
- **`src-tauri/src/plugins/lan_share.rs`:** server HTTP LAN temporaneo su porta effimera per trasferimento file Telefono ↔ PC via QR con token random nel percorso, auto-scadenza, limite 250 MB e sanitizzazione nomi Windows.
- **`src/utils/clipboardCore.ts`:** rilevamento/mascheramento elementi sensibili negli Appunti (OTP, chiavi API, token JWT/Bearer, password, carte Luhn) e filtri rapidi (`tests/clipboard.test.mjs`).
- **`src/components/plugins/media/WavyProgressBar.tsx`:** barra di avanzamento sinusoidale *Material 3 Expressive* in SVG con `ResizeObserver`, loop `requestAnimationFrame` diretto su `<path>` (0% CPU a riposo), appiattimento in pausa/`prefers-reduced-motion` e *scrubbing* a trascinamento/tastiera.
- **`src/utils/mediaAccentCore.ts`:** estrazione del colore dominante della copertina e adattamento di contrasto chiaro/scuro (`tests/mediaAccent.test.mjs`).
- **`src/utils/calendarCore.ts`:** logica pura di date, griglie mese/settimana, intervalli multi-giorno e filtri eventi (`tests/calendarCore.test.mjs`).
- **`src/utils/pomodoroCore.ts`:** logica pura del *Target Focus* e del promemoria *Eye Break* `20-20-20` (`tests/pomodoroCore.test.mjs`).
- **`src/utils/dashboardCore.ts`:** logica pura della Dashboard bento (`tests/dashboard.test.mjs`).
- **`src/utils/preferencesCore.ts` + `src/utils/preferences.ts`:** costanti predefinite, chiavi di storage, migrazione ID legacy e merge sicuro JSON (`tests/preferences.test.mjs`).
- **`src/utils/mp3FrameCore.ts`:** parser puro dei frame MPEG/ID3v2, buffering allineato e classificazione errori audio (`tests/mp3FrameCore.test.mjs`).
- **`src/utils/webRadioCore.ts` + `src/utils/webRadio.ts`:** logica pura Web Radio (preset, merge preferenze, normalizzazione e matching icone TVITALIA; `tests/webRadio.test.mjs`).

### Distribuzione (solo Microsoft Store · MSIX)
- **Canale unico di distribuzione:** **Lembo** è distribuito esclusivamente tramite [**Microsoft Store**](https://apps.microsoft.com/detail/9PGLG0VFZ2R1) come pacchetto **MSIX (`x64`)**, firmato gratuitamente da Microsoft durante la certificazione (nessun installer `.exe`/`.msi` pubblico, nessuna release GitHub pubblica e nessun pacchetto `winget`).
- **Aggiornamenti:** gestiti e verificati automaticamente dal **Microsoft Store** (la scheda *About* non interroga endpoint esterni).
- **Sicurezza credenziali (`src-tauri/src/secure_store.rs`):** token Google OAuth (`google_oauth.json`), credenziali client opzionali (`google_client_config.json`) e configurazione Traduttore/DeepL (`translator_config.json`) sono cifrati a riposo con **Windows DPAPI** (`CryptProtectData` / `CryptUnprotectData`, envelope `__wdiDpapiV1`), con migrazione automatica dai vecchi file JSON in chiaro.
- **Packaging MSIX:** script e manifest in `packaging/msix/` (`AppxManifest.xml`, `priconfig.xml`, `build-msix.ps1` e `40` PNG in `Assets/`). In CI il workflow privato `.github/workflows/build-msix.yml` (`workflow_dispatch`) genera `Lembo_<A.B.C.0>_x64.msix` solo come artifact interno GitHub Actions da caricare su Partner Center.
- **Informativa privacy:** `PRIVACY.md` e `docs/PRIVACY.md` (`https://doplacella.github.io/lembo/PRIVACY`).

## Autore

- **Autore:** Domenico Placella
- **Contatto:** domenico.placella@outlook.com
