Lembo — Patch 1.24c (Chiusura Pass 1A: rimozione 5 chiavi i18n tray.* orfane)
Data: 2 gennaio 2027
Base: applicabile sopra lembo-patch-1.24a.zip + lembo-patch-1.24b.zip (dizionari fermi alla 1.21).

Modifiche incluse:
- [MOD] src/i18n/messages/it.ts (1.936 -> 1.930 L, 1.869 -> 1.864 chiavi)
- [MOD] src/i18n/messages/en.ts (1.936 -> 1.930 L, 1.869 -> 1.864 chiavi)
  * Rimosse le 5 chiavi morte `tray.spotlight`, `tray.toggleCompact`, `tray.settings`,
    `tray.about` e `tray.quit` (verificate 0 hit in src/; `src-tauri/src/tray.rs` usa
    etichette localizzate direttamente in `resolve_tray_labels()`).
  * `settings.appearance.tab.*` e `settings.appearance.motion.preset.*` lasciate intatte
    (2 hit ciascuna in src/, risolte dinamicamente).

Nota su index.css (230.147 B raw / 26.951 B gzip):
- Nessuna modifica applicata a `src/index.css` in questa patch. Il rapporto di compressione
  ~8,5:1 conferma che il peso raw deriva dalla ripetizione del selettore
  `@custom-variant dark (&:where(.dark, .dark *):not(:where(.wdi-surface-light, .wdi-surface-light *)))`
  su tutte le classi `dark:*`, non da uno scan sporco evidente (`prose` = 0).

Verifica su Windows (in C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-1.24c.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build

Se `tests/i18n.test.mjs` segnalasse una qualsiasi dipendenza esatta su `tray.*` o sul conteggio
1869, segnalamelo prima del commit. Zero modifiche Rust, zero nuove dipendenze.
