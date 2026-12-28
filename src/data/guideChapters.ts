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
