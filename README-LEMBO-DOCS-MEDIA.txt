Lembo — Sito GitHub Pages aggiornato (`docs/index.html` + `docs/media/` + `crop_immersive_1920.py`)
====================================================================================================
Estrai nella radice `C:\Dev\win-dynamic-island\` (sostituisce `docs/index.html`, crea
`docs/media/` con 13 screenshot immersivi 16:9 e aggiorna `crop_immersive_1920.py`).

Operazioni consigliate in Git dopo l'estrazione (per migrare da `docs/screenshots` a `docs/media`):
  Set-Location "C:\Dev\win-dynamic-island"
  git mv docs/screenshots/Laptop.png docs/media/Laptop.png
  git rm -r docs/screenshots
  git status

Contenuto dello zip:
- docs/index.html
  * Cartella rinominata da `screenshots/` a `media/` ovunque (incluso `og:image`).
  * 6 schermate principali in evidenza + Galleria completa di 13 schermate con filtri
    (`Altri pannelli (7)`, `Tutte (13)`, `Produttività`, `Multimedia`, `Utilità`, `Sistema e Impostazioni`).
  * Lightbox potenziato a schermo intero (`‹` / `›`, didascalia bilingue, contatore `1 / 13`,
    tasti `Esc` / `←` / `→`, chiusura cliccando immagine o sfondo, blocco scroll e ripristino focus).
  * Testi IT/EN puliti e regole `display: none !important` su `html[lang="it"/"en"]` per evitare
    duplicazioni di testo; rimosso il doppio link Privacy/Privacy Policy nell'header; aggiornato `17` -> `18` widget.
- docs/media/01-dashboard.jpg ... 13-screenshots.jpg
  * 13 ritagli immersivi 16:9 ravvicinati (JPEG qualità 98, 4:4:4) generati dalle anteprime disponibili.
  * Nota: `01-dashboard`, `03-volume` (`Lembo` nel mixer), `05-feedback` (placeholder leggibile) e
    `06-settings` (foto profilo Google sfocata) usano già le versioni ritoccate.
  * `02-media` (Guns N' Roses) e `04-webradio` lasciati invariati come richiesto.
  * Nota su `09-todo.jpg`: mostra due voci personali innocue; se preferisci testi generici per lo Store,
    rifai lo scatto con esempi neutri.
- crop_immersive_1920.py
  * Aggiornato per tutti i 13 file (con alias automatici `Volume_2`, `WebRadio_2`, `Settings_2`, ecc.),
    output predefinito `docs/media`, qualità 97 4:4:4 e copia automatica di `Laptop.png` se presente.
  * Sugli originali 1920x1080 produce 1080x608 per i 12 pannelli notch e 1740x979 per Impostazioni:
      pip install pillow
      python crop_immersive_1920.py "C:\Percorso\Originali_1920x1080" "C:\Dev\win-dynamic-island\docs\media"
