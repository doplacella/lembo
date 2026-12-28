export interface GuideChapter {
  id: string;
  category: "Basi" | "Widget" | "Workspace & Cloud" | "Sistema";
  title: string;
  summary: string;
  steps: string[];
  targetSection?: string;
  targetLabel?: string;
}

export const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: "bar-gestures",
    category: "Basi",
    title: "Interazione con la barra superiore",
    summary:
      "Come aprire, bloccare e riordinare i widget direttamente da Lembo.",
    steps: [
      "La barra si adatta dinamicamente al solo ingombro delle icone da chiusa; passa il cursore su un'icona per espandere il pannello (o apri ⋯ se attivi il limite icone).",
      "Fai clic sinistro su un'icona per bloccare aperta la scheda; fai di nuovo clic (oppure clicca fuori dalla barra) per chiuderla.",
      "Fai clic destro su un'icona per eseguire un'azione rapida contestuale (Volume → Muto, Media → Play/Pausa, Riunioni → Mute Mic, Focus → Avvia/Pausa timer, Screenshot → Cattura); fai clic destro sulla barra o sulla pillola per alternare la modalità Ultra-compatta. Le Impostazioni si aprono dall'icona ingranaggio ⚙.",
      "Trascina un'icona in orizzontale lungo la barra per cambiarne l'ordine; l'allineamento viene salvato automaticamente.",
      "Sulla icona Volume, usa la rotellina del mouse per alzare o abbassare subito il volume master di Windows.",
    ],
    targetSection: "bar",
    targetLabel: "Vai a Barra e Monitor",
  },
  {
    id: "ultra-compact",
    category: "Basi",
    title: "Modalità Ultra-compatta e risparmio risorse",
    summary:
      "Riduci la barra a una pillola minimale mettendo in pausa il rilevamento in background.",
    steps: [
      "Premi l'icona di riduzione nella parte destra della barra (oppure usa la scorciatoia globale o il menu della System Tray).",
      "Scorri la rotellina verso l'alto sulla riga icone (anche con un pannello aperto) per ridurre a Ultra-compatta con morph fluido, e verso il basso sulla pillola per riaprire la barra. Dalla sezione dedicata Pillole puoi scegliere quali indicatori mostrare (Privacy, Media/Karaoke, Pomodoro, Meteo, Mail non lette Gmail e opzionalmente WhatsApp, Prossimo evento Calendar e Batteria).",
      "Fai clic sulla pillola superiore per riattivare istantaneamente la barra completa.",
    ],
    targetSection: "system",
    targetLabel: "Configura Avvio, Risparmio e Backup",
  },
  {
    id: "spotlight-guide",
    category: "Widget",
    title: "Spotlight",
    summary:
      "Cerca file, appunti, note, eventi, messaggi e comandi rapidi da un'unica barra.",
    steps: [
      "Apri Spotlight con la scorciatoia globale (predefinita Alt + Space) oppure cliccando sulla lente nella barra.",
      "Digita per filtrare simultaneamente Appunti, Note, File, Drive, Calendar, WhatsApp e azioni di sistema. Supporta anche i prefissi note:, appunti:, file:, cal: e calc: (calcolatrice e convertitore unità inline).",
      "Usa le frecce Su/Giù e premi Invio per eseguire subito il risultato selezionato.",
    ],
    targetSection: "spotlight",
    targetLabel: "Apri scheda Spotlight",
  },
  {
    id: "media-volume",
    category: "Widget",
    title: "Media Player, Testi e Mixer Volume per App",
    summary:
      "Controlla la riproduzione multimediale, visualizza i testi sincronizzati e regola l'audio per singola applicazione.",
    steps: [
      "Media Player usa un pannello da 620px diviso da sottili linee incise: a sinistra il lettore verticale (copertina 100×100px, barra sinusoidale e 6 comandi: Shuffle, Precedente, Play/Pausa, Successivo, Stop e Ripetizione); al centro la colonna di controllo con menu rapido (Apri file / Apri cartella), 3 viste commutabili con clic o rotellina (Karaoke / Coda locale / Web Radio) e svuota/contatore coda; a destra il Karaoke Spotlight Focus (3 versi centrati con onda strumentale e controlli sincronia/ricerca in hover), la Coda locale (audio locale con drag & drop file/cartelle e riordino tramite trascinamento) o la griglia Web Radio su 4 colonne (MP3/AAC/OGG/HLS con failover waterfall proxy-first). L'avvio di una nuova sorgente interrompe automaticamente quella precedente.",
      "In Impostazioni → Media Player scegli i lettori SMTC e le opzioni Karaoke; nella sezione dedicata Impostazioni → Web Radio gestisci stazioni, URL manuali protetti, esplorazione catalogo Radio-Browser (cache locale 48h con pre-caricamento silenzioso degli URL vuoti), ordine delle tile e icone TVITALIA.",
      "Volume offre lo spettro audio in tempo reale, il cambio rapido del dispositivo di uscita e lo slider indipendente per ogni applicazione con audio attivo.",
    ],
    targetSection: "volume",
    targetLabel: "Configura Volume",
  },
  {
    id: "meetings-privacy",
    category: "Widget",
    title: "Riunioni (Microfono / Fotocamera)",
    summary:
      "Monitora l'uso hardware di microfono e webcam, silenzia il microfono al volo e avvia le call.",
    steps: [
      "Quando un'app attiva microfono o fotocamera, si accendono i LED di stato (arancione per microfono, verde per fotocamera) sull'icona nella barra principale e, se sei in modalità Ultra-compatta, nella pillola privacy mantenuta sempre al centro con le altre pillole attive divise simmetricamente a sinistra e a destra.",
      "Fai clic su qualsiasi pillola attiva in modalità Ultra-compatta per aprire subito il relativo pannello nella barra estesa (Shift+Clic sulla pillola Privacy silenzia il microfono al volo).",
      "Avvia con un clic Zoom, Microsoft Teams o una nuova riunione Google Meet, oppure entra direttamente nella prossima call in agenda.",
    ],
    targetSection: "meetings",
    targetLabel: "Apri Riunioni",
  },
  {
    id: "google-workspace",
    category: "Workspace & Cloud",
    title: "Google Calendar & Drive Condivisi",
    summary:
      "Sincronizza appuntamenti, crea nuovi eventi con link Meet e consulta i file modificati su Drive.",
    steps: [
      "L'accesso a Google è centralizzato in un unico pulsante sotto il nome dell'app nelle Impostazioni ('Accedi a' + icona Google / 'Accesso eseguito' + foto profilo): il modale mostra sempre il numero di progetto e la sorgente del Client ID, e azzera automaticamente il token se cambia il progetto.",
      "In Google Calendar trovi un pannello borderless con rail verticale dei 3 mesi, navigazione fluida con rotella del mouse (cambia mese o settimana con transizione morbida), griglia mensile con cerchio pieno sul giorno selezionato e pallini sotto le date con eventi, agenda laterale con orari impilati a sinistra e visualizzazione/modifica del luogo o sala, pulsanti rapidi in alto (+ Nuovo, aggiorna, vista Mese/Settimana e ricerca 🔍), supporto ai calendari secondari (calendarList) con spostamento tra calendari in modifica (✎) e avviso Live Activity (2/5/10/15 min).",
      "Configurazione Gmail: per leggere il numero di email non lette (icona busta accanto alle Impostazioni nella barra standard e pillola neutra Ultra-compatta) abilita la Gmail API nel progetto Google Cloud già usato per Calendar, Drive e Contatti, quindi premi Ricollega dal pulsante Google in alto a sinistra spuntando il permesso di lettura Gmail.",
      "In File Recenti e Google Drive visualizzi sia i file locali di Windows sia i file recenti su Il mio Drive e nei Drive condivisi, con il nome dell'ultimo autore.",
      "In Impostazioni → File Recenti e Google Drive → Google Drive puoi scegliere puntualmente quali singoli Drive condivisi monitorare (richiede lo scope OAuth in sola lettura https://www.googleapis.com/auth/drive.readonly: dopo un aggiornamento premi Ricollega dal pulsante Google).",
    ],
    targetSection: "calendar",
    targetLabel: "Configura Google Workspace",
  },
  {
    id: "contacts-whatsapp",
    category: "Workspace & Cloud",
    title: "Widget Contatti (Google Contacts + WhatsApp)",
    summary:
      "Griglia a icone dei contatti preferiti Google con ricerca e ordinamento drag-and-drop a sinistra, notifiche WhatsApp a destra.",
    steps: [
      "Usa il pulsante globale Google in alto a sinistra nelle Impostazioni per accedere con il permesso Contatti (verifica che la 'Google People API' sia attiva nel progetto Google Cloud).",
      "Nella sezione sinistra trovi i contatti preferiti di Google in griglia (fino a 10.000 contatti con avviso se il limite viene raggiunto; i tile mostrano sempre Cognome Nome, mentre rubrica e ordinamento sono configurabili nelle Impostazioni): trascinali per cambiare ordine, cercane altri dalla barra superiore e premi ☆ per fissarli nella griglia.",
      "Fai clic su un contatto per aprire azioni rapide (WhatsApp, Email o Tel); la sezione destra mostra in tempo reale le notifiche WhatsApp ricevute su Windows.",
    ],
    targetSection: "whatsapp",
    targetLabel: "Configura Contatti",
  },
  {
    id: "dropshelf-capture",
    category: "Workspace & Cloud",
    title: "Clipboard e Screenshot",
    summary:
      "Incolla testi copiati a sinistra, parcheggia file trascinati a destra e gestisci gli screenshot in un colpo d'occhio.",
    steps: [
      "Clipboard unisce due sezioni simmetriche in un'unica icona (Ctrl + Shift + V): Cronologia Appunti a sinistra (listener nativo AddClipboardFormatListener, filtri Tutti/Testo/Link/Img/OTP-Key, mascheramento automatico di OTP/token/chiavi/password/carte con tasto mostra/nascondi, miniature CF_DIB, fissaggio, incolla rapido e →Mensola) e Area di Appoggio File a destra.",
      "Trascina file o cartelle verso il bordo superiore dello schermo per parcheggiarli automaticamente: poi copiali insieme ('Copia (N)'), comprimili in .zip sul Desktop, inviali a Strumenti File o condividili/ricevi dal telefono sulla stessa Wi-Fi tramite il pulsante QR (sessione locale temporanea con token).",
      "Screenshot divide il pannello in due sezioni simmetriche (tasti ←/→/Canc): Cover-Flow 3D con Copia, Apri, Testo OCR offline (Windows.Media.Ocr), → Mensola, → Strumenti ed Elimina a sinistra e tile rapidi a destra.",
    ],
    targetSection: "clipboard",
    targetLabel: "Apri Clipboard",
  },
  {
    id: "file-tools",
    category: "Workspace & Cloud",
    title: "Strumenti File",
    summary:
      "Griglia 3×2 con ridimensionamento/compressione immagini, conversione formato, immagini→PDF, PDF rapido (unisci/estrai), rinomina in blocco e Archivi ZIP (comprimi/estrai con tar.exe nativo).",
    steps: [
      "Apri il pannello Strumenti File dalla barra: scegli uno strumento tramite le tessere grandi oppure trascina direttamente i file sulla linguetta.",
      "Ogni file elaborato viene salvato nella cartella di origine (con suffisso automatico anti-sovrascrittura); se la cartella non è scrivibile o non è disponibile, l'app chiede dove salvare.",
      "Durante le elaborazioni è visibile la barra di avanzamento live; puoi trascinare fuori i file risultanti o quelli nell'Area di Appoggio direttamente verso Esplora Risorse e il Desktop (drag nativo OLE Win32), oppure usare '→ Mensola' e 'Strumenti →'.",
    ],
    targetSection: "filetools",
    targetLabel: "Configura Strumenti File",
  },
  {
    id: "translator-guide",
    category: "Widget",
    title: "Traduttore istantaneo",
    summary:
      "Traduzione rapida con riconoscimento automatico della lingua offline, MyMemory predefinito, DeepL opzionale, dettatura Win+H e OCR da immagine.",
    steps: [
      "Inserisci o incolla del testo nel riquadro sinistro: la lingua viene riconosciuta offline mentre scrivi (pillola AUTO · XX) e tradotta automaticamente nel locale di Windows; se scrivi già nella tua lingua, l'auto-scambio passa alla lingua secondaria (es. Inglese).",
      "Premi il pulsante centrale → (o Ctrl+Invio) per forzare la traduzione, ↔ per scambiare lingue e testi, il microfono per avviare la dettatura vocale nativa di Windows (Win+H) e l'icona scansione per estrarre e tradurre testo da un'immagine via OCR offline.",
      "In Impostazioni → Traduttore puoi inserire una chiave personale DeepL (Free :fx o Pro, salvata solo in locale e non inclusa nel backup JSON) oppure un'email facoltativa per aumentare il limite giornaliero di MyMemory.",
    ],
    targetSection: "translator",
    targetLabel: "Configura Traduttore",
  },
  {
    id: "news-guide",
    category: "Widget",
    title: "News",
    summary:
      "Elenco notizie RSS (ANSA, Sky TG24, Rai News) affiancato alle sole tile audio dei giornali radio GR on-demand.",
    steps: [
      "A sinistra trovi le ultime notizie aggregate dai feed RSS attivi con filtro per testata, ricerca rapida e apertura dell'articolo nel browser.",
      "A destra le tile stile Android Auto avviano i giornali radio on-demand (Sky TG24, ANSA Daily, RAI GR1/GR2/GR3) in modalità finita sul Media Player integrato (con barra di avanzamento, seek ±10s, pausa/ripresa in posizione e Stop); le radio in diretta restano nel widget Web Radio.",
      "In Impostazioni → News puoi attivare altri feed (es. ANSA Cronaca, ANSA Tech, Rai News Tutti), modificare l'estratto o aggiungere URL RSS/podcast GR personalizzati.",
    ],
    targetSection: "news",
    targetLabel: "Configura News",
  },
  {
    id: "quick-actions",
    category: "Sistema",
    title: "Azioni rapide",
    summary:
      "Toggle diretti per Wi-Fi, Bluetooth e Modalità Aereo con memoria persistente dello stato radio, Cestino ed energia.",
    steps: [
      "I tile Wi-Fi e Bluetooth controllano direttamente le radio di sistema Windows tramite WinRT, con stato sincronizzato in tempo reale anche nelle Impostazioni.",
      "La Modalità Aereo disattiva le radio wireless attive ricordando quali erano accese (salvate localmente in quickactions_radio_state.json), così disattivandola ripristina esattamente la configurazione precedente.",
      "Include inoltre svuotamento rapido del Cestino, spegnimento display, blocco PC, sospensione, riavvio, avvio rapido del Terminale (Windows Terminal con fallback PowerShell) e apertura diretta delle impostazioni Focus (Non disturbare).",
    ],
    targetSection: "quickactions",
    targetLabel: "Configura Azioni rapide",
  },
  {
    id: "themes-backup",
    category: "Sistema",
    title: "Temi Visivi, Trasparenza Barra e Backup",
    summary:
      "Personalizza estetica, colore d'accento, fisica delle animazioni ed esporta le tue impostazioni.",
    steps: [
      "In Aspetto e Motion (organizzata in 4 sotto-linguette: Tema e Stile, Trasparenza e Ombra, Effetti e Animazione, con anteprima live sempre visibile) puoi attivare la sfocatura Acrylic reale dietro la barra curva (DirectComposition HostBackdropBrush + GaussianBlur GPU + clip geometrica antialiasata), regolare intensità e morbidezza dell'ombra e lo Zoom nativo della barra (75%–150%, applicato solo alla barra con adattamento automatico a monitor e Acrylic), gestire gli effetti GPU di Step 3 (sfondi meteo WebGL2/Canvas 2D, spettro audio con peak-hold, copertina sfocata dinamica nel Player/Karaoke e morphing liquido SVG), scegliere un colore d'accento uniforme applicato a tutti i pannelli, widget, icone in hover e spettro audio (lasciando distinti gli indicatori semantici di stato, i LED privacy, il badge mail e i colori dei calendari Google), silhouette S-Curve continua con bordo sfumato verso l'alto su barra normale ed extra-compatta, 7 stili di superficie (incluso il tema opzionale Vetro Liquido con bordi prismatici Fresnel, riflesso menisco e capsule di vetro spesso sulle card) e trasparenza 0%–100% (con interruttore dedicato per il rinforzo automatico di tratto, alone e micro-capsule delle icone ad alta trasparenza). La finestra Impostazioni mantiene lo sfondo solido chiaro/scuro del dispositivo e applica lo stesso colore d'accento ai divisori incisi e ai controlli attivi; anche i tooltip seguono automaticamente il tema e l'accento della superficie.",
      "Nel widget Meteo trovi lo sfondo atmosferico full-bleed con alba/tramonto nell'intestazione, mini arco solare, striscia oraria delle prossime 12 ore (con probabilità pioggia) e il pulsante '7 giorni' per le previsioni settimanali con barra termica; nelle impostazioni puoi scegliere tra le Icone Lineari Attuali e il set colorato Meteocons.",
      "In Avvio, Risparmio e Backup puoi attivare l'avvio automatico con Windows, nascondere la barra nelle app a schermo intero ed esportare/importare l'intera configurazione in JSON.",
    ],
    targetSection: "appearance",
    targetLabel: "Personalizza Aspetto",
  },
];

export const GUIDE_CHAPTERS_EN: Record<
  string,
  Pick<GuideChapter, "title" | "summary" | "steps" | "targetLabel">
> = {
  "bar-gestures": {
    title: "Using the top bar",
    summary:
      "How to open, pin, and reorder widgets directly from Lembo.",
    steps: [
      "When collapsed, the bar shrinks to fit only its icons; hover over an icon to expand its panel (or open ⋯ if you set an icon limit).",
      "Left-click an icon to pin its panel open; click again (or click outside the bar) to close it.",
      "Right-click an icon for a quick action (Volume → Mute, Media → Play/Pause, Meetings → Mute Mic, Focus → Start/Pause timer, Screenshots → Capture); right-click the bar background or pill to toggle Ultra-compact mode. Open Settings from the gear icon ⚙.",
      "Drag an icon horizontally along the bar to reorder it; the new order is saved automatically.",
      "Scroll the mouse wheel over the Volume icon to adjust Windows master volume immediately.",
    ],
    targetLabel: "Go to Bar & Display",
  },
  "ultra-compact": {
    title: "Ultra-compact mode & resource saving",
    summary:
      "Collapse the bar to a minimal pill while pausing background detection.",
    steps: [
      "Click the collapse icon on the right side of the bar (or use the global shortcut or System Tray menu).",
      "Scroll up over the icon row (even with a panel open) to collapse into Ultra-compact mode with a smooth morph, and scroll down over the pill to reopen the full bar. Under Pills you can choose which indicators appear (Privacy, Media/Karaoke, Pomodoro, Weather, unread Gmail, and optionally WhatsApp, next Calendar event, and Battery).",
      "Click the top pill to restore the full bar immediately.",
    ],
    targetLabel: "Configure Startup, Power & Backup",
  },
  "spotlight-guide": {
    title: "Spotlight",
    summary:
      "Search files, clipboard items, notes, events, messages, and quick commands from one bar.",
    steps: [
      "Open Spotlight with the global shortcut (default Alt + Space) or by clicking the magnifying glass icon.",
      "Type to filter Clipboard, Notes, Files, Drive, Calendar, WhatsApp, and system actions simultaneously. Prefixes note:, appunti:, file:, cal:, and calc: (inline calculator and unit converter) are also supported.",
      "Use Up/Down arrows and press Enter to run the selected result immediately.",
    ],
    targetLabel: "Open Spotlight settings",
  },
  "media-volume": {
    title: "Media Player, Lyrics & Per-App Volume Mixer",
    summary:
      "Control media playback, view synced lyrics, and adjust audio volume for each app.",
    steps: [
      "Media Player uses a 620px panel split by thin etched dividers: vertical player on the left (100×100px cover, wavy progress bar, and 6 controls: Shuffle, Previous, Play/Pause, Next, Stop, and Repeat); control rail in the center with quick add menu (Open files / Open folder), 3 switchable views by click or wheel (Karaoke / Local queue / Web Radio), and clear/queue count; right column showing Spotlight Focus Karaoke (3 centered lines with instrumental wave and hover sync/search controls), Local queue (drag & drop files/folders and drag reordering), or the 4-column Web Radio grid (MP3/AAC/OGG/HLS with proxy-first waterfall failover). Starting a new source automatically pauses the previous one.",
      "Under Settings → Media Player, pick SMTC players, Karaoke options, and the optional bottom-edge progress bar (off by default); under Settings → Web Radio, manage stations, protected manual URLs, Radio-Browser catalog explorer (48h local cache with silent background prefetch for empty URLs), tile order, and TVITALIA icons.",
      "Volume provides a real-time audio spectrum, quick output device switching, and an independent slider for every active audio app.",
    ],
    targetLabel: "Configure Volume",
  },
  "meetings-privacy": {
    title: "Meetings (Microphone / Camera)",
    summary:
      "Monitor hardware microphone and webcam usage, mute your mic on the fly, and launch calls.",
    steps: [
      "Whenever an app uses the mic or camera, status LEDs light up (orange for mic, green for camera) on the bar icon and, in Ultra-compact mode, inside the centered privacy pill with other active pills balanced on either side.",
      "Click any active pill in Ultra-compact mode to open its panel in the expanded bar (Shift+Click the Privacy pill to mute/unmute the mic immediately).",
      "Launch Zoom, Microsoft Teams, or a new Google Meet call with one click, or join the next scheduled meeting directly.",
    ],
    targetLabel: "Open Meetings",
  },
  "google-workspace": {
    title: "Google Calendar & Shared Drives",
    summary:
      "Sync appointments, create events with Meet links, and browse recently modified Drive files.",
    steps: [
      "Google sign-in is centralized in a single button below the app name in Settings ('Sign in' + Google icon / 'Signed in' + profile photo): the modal always displays the Google Cloud project number and Client ID source, and automatically clears the token if the project changes.",
      "Google Calendar features a borderless layout with a 3-month vertical rail, smooth mouse-wheel navigation (month or week), monthly grid with filled circle on the selected day and event dots, side agenda with stacked times and location view/edit, quick top buttons (+ New, refresh, Month/Week toggle, and search 🔍), secondary calendars support (calendarList) with moving events across calendars in edit mode (✎), and Live Activity alerts (2/5/10/15 min).",
      "Gmail setup: to show the unread email count (envelope icon next to Settings on the standard bar and neutral pill in Ultra-compact mode), enable the Gmail API in the same Google Cloud project used for Calendar, Drive, and Contacts, then click Reconnect from the top-left Google button and grant Gmail read permission.",
      "Recent Files & Google Drive shows both local Windows files and recent files from My Drive and Shared Drives, including the last editor name.",
      "Under Settings → Recent Files & Drive → Google Drive you can pick exactly which Shared Drives to monitor (requires read-only scope https://www.googleapis.com/auth/drive.readonly: click Reconnect after updating).",
    ],
    targetLabel: "Configure Google Workspace",
  },
  "contacts-whatsapp": {
    title: "Contacts Widget (Google Contacts + WhatsApp)",
    summary:
      "Favorite Google Contacts icon grid with search and drag-and-drop ordering on the left, WhatsApp notifications on the right.",
    steps: [
      "Use the global Google button at top-left in Settings to sign in with Contacts permission (make sure 'Google People API' is enabled in your Google Cloud project).",
      "The left side shows your favorite Google Contacts in a grid (up to 10,000 contacts with a warning if the cap is reached; tiles display Last First while directory format and sorting can be changed in Settings): drag to reorder, search more from the top bar, and click ☆ to pin them.",
      "Click a contact to open quick actions (WhatsApp, Email, or Phone); the right side shows Windows WhatsApp notifications in real time.",
    ],
    targetLabel: "Configure Contacts",
  },
  "dropshelf-capture": {
    title: "Clipboard & Screenshots",
    summary:
      "Paste copied text on the left, stage dragged files on the right, and manage screenshots at a glance.",
    steps: [
      "Clipboard combines two balanced sections under one icon (Ctrl + Shift + V): Clipboard History on the left (native AddClipboardFormatListener, All/Text/Link/Img/OTP-Key filters, automatic masking of OTPs/tokens/API keys/passwords/cards with show/hide toggle, CF_DIB thumbnails, pinning, quick paste, and →Shelf) and File Drop Shelf on the right.",
      "Drag files or folders toward the top edge of the screen to park them automatically: copy them together ('Copy (N)'), compress them into a .zip on the Desktop, send them to File Tools, or share/receive with your phone on the same Wi-Fi via the QR button (temporary token-protected local session).",
      "Screenshots splits the panel into two sections (←/→/Delete keys): 3D Cover-Flow with Copy, Open, offline OCR text (Windows.Media.Ocr), → Shelf, → Tools, and Delete on the left, plus quick tiles on the right.",
    ],
    targetLabel: "Open Clipboard",
  },
  "file-tools": {
    title: "File Tools",
    summary:
      "3×2 grid with image resize/compress, format conversion, images→PDF, quick PDF (merge/extract), batch rename, and ZIP archives (compress/extract via native tar.exe).",
    steps: [
      "Open File Tools from the bar: choose a tool from the large tiles or drag files directly onto the notch.",
      "Each processed file is saved in its source folder (with automatic anti-overwrite suffix); if the folder is read-only or unavailable, the app prompts where to save.",
      "A live progress bar tracks processing; drag output files or Drop Shelf items straight out to File Explorer or the Desktop (native OLE Win32 drag), or use '→ Shelf' and 'Tools →'.",
    ],
    targetLabel: "Configure File Tools",
  },
  "translator-guide": {
    title: "Instant Translator",
    summary:
      "Fast translation with offline language detection, default MyMemory, optional DeepL, Win+H dictation, and image OCR.",
    steps: [
      "Type or paste text in the left box: the language is detected offline as you type (AUTO · XX pill) and translated into your Windows locale; if you write in your target language, auto-flip switches to the secondary language (e.g. English).",
      "Press the center → button (or Ctrl+Enter) to force translation, ↔ to swap languages and text, the microphone for native Windows voice typing (Win+H), and the scan icon to extract and translate text from an image via offline OCR.",
      "Under Settings → Translator you can enter a personal DeepL API key (Free :fx or Pro, stored locally only and excluded from JSON backups) or an optional MyMemory contact email to raise the daily anonymous limit.",
    ],
    targetLabel: "Configure Translator",
  },
  "news-guide": {
    title: "News",
    summary:
      "RSS headline feed (ANSA, Sky TG24, Rai News) paired with on-demand audio radio news bulletins.",
    steps: [
      "On the left, browse latest headlines from active RSS feeds with source filtering, quick search, and browser open.",
      "On the right, Android Auto–style tiles launch on-demand radio news bulletins (Sky TG24, ANSA Daily, RAI GR1/GR2/GR3) in finite playback mode inside the integrated Media Player (progress bar, ±10s seek, resume in place, and Stop); live stations stay inside Web Radio.",
      "Under Settings → News you can toggle additional feeds (e.g. ANSA News, ANSA Tech, Rai News All), toggle article excerpts, or add custom RSS/podcast bulletin URLs.",
    ],
    targetLabel: "Configure News",
  },
  "quick-actions": {
    title: "Quick Actions",
    summary:
      "Direct toggles for Wi-Fi, Bluetooth, and Airplane Mode with persistent radio state memory, Recycle Bin, and power actions.",
    steps: [
      "Wi-Fi and Bluetooth tiles control Windows system radios directly via WinRT, keeping state synchronized in real time with Settings.",
      "Airplane Mode disables active wireless radios while remembering which ones were on (saved locally in quickactions_radio_state.json), restoring your exact previous setup when turned off.",
      "Also includes quick Recycle Bin empty, display off, lock PC, sleep, restart, Terminal launcher (Windows Terminal with PowerShell fallback), and direct Focus (Do Not Disturb) settings shortcut.",
    ],
    targetLabel: "Configure Quick Actions",
  },
  "themes-backup": {
    title: "Visual Themes, Bar Transparency & Backup",
    summary:
      "Customize styling, accent color, motion physics, and export your settings.",
    steps: [
      "Under Appearance & Motion (4 subtabs: Theme & Style, Transparency & Shadow, Effects, and Animation, with an always-visible live preview) you can enable real Acrylic blur behind the curved bar (DirectComposition HostBackdropBrush + GPU GaussianBlur + antialiased geometric clip), tune shadow intensity/softness and native bar Zoom (75%–150%, applied to the bar only with auto monitor and Acrylic scaling), toggle GPU effects (WebGL2/Canvas 2D weather skies, peak-hold audio spectrum, dynamic cover art backdrop in Media/Karaoke, and SVG liquid morph), pick a unified accent color across panels, widgets, hover icons, and audio spectrum (keeping semantic status colors, privacy LEDs, mail badge, and Google Calendar colors distinct), use the continuous S-Curve silhouette with top-faded rim on normal and ultra-compact bars, choose from 7 surface styles (including optional Liquid Glass with Fresnel prismatic rim, meniscus highlight, and thick glass capsules), and adjust transparency 0%–100% (with adaptive icon stroke/halo/capsule boost). The Settings window keeps the solid light/dark device background with the same accent color on etched dividers and active controls; tooltips also adapt automatically to surface theme and accent.",
      "The Weather widget features a full-bleed atmospheric backdrop with sunrise/sunset in the header, mini sun arc, 12-hour forecast strip (with rain chance), and a '7 days' button for weekly forecasts with thermal bars; in Settings you can choose between linear icons and the colored Meteocons set.",
      "Under Startup, Power & Backup you can enable launch at Windows startup, hide the bar in fullscreen apps, and export/import the entire configuration as JSON.",
    ],
    targetLabel: "Customize Appearance",
  },
};

export function getGuideChapters(locale: "it" | "en"): GuideChapter[] {
  if (locale !== "en") return GUIDE_CHAPTERS;
  return GUIDE_CHAPTERS.map((ch) => {
    const en = GUIDE_CHAPTERS_EN[ch.id];
    return en ? { ...ch, ...en } : ch;
  });
}
