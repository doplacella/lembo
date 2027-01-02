Patch Lembo 1.20 — Fase E: Nuovo widget Calendario + WhatsApp/Telegram in Contatti e widget Messaggi
====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.19 (`lembo-patch-1.19.zip` + `allegato-fase-e.zip`).
Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json` o capability MSIX.

Nota tecnica WhatsApp / Telegram:
- Per mantenere l'app leggera, locale e senza dipendenze esterne pesanti (es. TDLib/API key), la
  lettura messaggi usa lo scanner locale esistente del database notifiche Windows
  (`wpndatabase.db` / `-wal`) esteso a **Telegram Desktop e Telegram Web**.
- L'invio/risposta rapida usa deep link ufficiali locali (`whatsapp://send` / `https://wa.me/` e
  `tg://resolve` / `tg://msg` / `https://t.me/`), con copia automatica negli appunti come fallback
  quando Telegram non dispone di `@username` (es. invio per numero o destinatario generico).

Novita' incluse:
1. **Backend Rust WhatsApp + Telegram (`src-tauri/src/plugins/whatsapp.rs`, `src-tauri/src/lib.rs`):**
   - `WhatsAppMessageItem.source` esteso a `"desktop" | "web" | "telegram" | "telegram_web"`;
     nuovi campi `telegramInstalled` / `telegramRunning` in `WhatsAppStatePayload`.
   - `parse_message_toast_xml` riconosce notifiche WhatsApp Desktop/Web e Telegram Desktop/Web
     (namespace ID `tg_*` per non interferire con gli ID storici WhatsApp).
   - `open_whatsapp_app` instrada il clic alla finestra/URI corretta (Telegram o WhatsApp).
   - `open_contact_action` supporta lo scheme `"telegram"` (sia `@username` sia numero di telefono).
   - Nuovo comando IPC **`send_quick_message(platform, recipient, text)`** (`213` comandi univoci).
   - Aggiunti `2` test unitari (`parses_telegram_desktop_and_web_toast_xml`,
     `percent_encodes_query_and_normalizes_phone_digits`) -> **`233` test `--lib` attesi**.

2. **Pannello Contatti (`src/components/plugins/WhatsAppWidget.tsx`, `useWhatsApp.ts`, `useGoogleContacts.ts`):**
   - Colonna sinistra (contatto selezionato): affiancati pulsanti rapidi **WA** e **TG** (oltre a
     Email, Tel e Copia).
   - Colonna destra (Messaggi): filtri rapidi `Tutte / WA / TG`, badge piattaforma colorato su ogni
     messaggio (`WA` verde, `TG` azzurro), pulsante risposta rapida `↩` che preimposta piattaforma e
     numero del contatto se presente in rubrica, e composer compatto inline per invio rapido.

3. **Nuovo widget modulare Calendario (`src/components/plugins/calendar/CalendarModuleCard.tsx`):**
   - Taglie ammesse: `1x1`, `2x1`, `2x2`, `3x1`, `3x2`, `4x2` (default `2x1`, singleton).
   - `1x1`: giorno + contatore + prossimo evento compatto.
   - `2x1` / `3x1`: **timeline oraria orizzontale** con countdown, linea rossa ora corrente e blocchi
     evento colorati secondo `calendarColor`.
   - `2x2` / `3x2` / `4x2`: agenda scorrevole con barra colore, orario, badge `Meet` e refresh manuale.
   - Stato non connesso con pulsante rapido `Connetti Google`.

4. **Nuovo widget modulare Messaggi (`src/components/plugins/messages/MessagesModuleCard.tsx`):**
   - Taglie ammesse: `1x1`, `2x1`, `2x2`, `3x1`, `3x2` (default `2x1`, singleton).
   - `1x1`: contatore non letti + anteprima minima WA/TG.
   - `2x1` / `3x1`: riga avatar colorati con conteggio nuovi + bolla ultimo messaggio.
   - `2x2` / `3x2`: lista messaggi con filtri `Tutte / WA / TG`, segna come letto e composer rapido.

5. **Integrazione Griglia Modulare, Galleria, Test e Traduzioni:**
   - `panelLayoutCore.ts`: registrati `calendar` (`["google"]`) e `messages` (`["whatsapp"]`) in
     `MODULAR_TO_CAPABILITY_IDS` e `DEFAULT_MODULE_REGISTRY` (`15` widget modulari totali).
   - `WidgetGalleryPreviews.tsx`, `ModularPanelGrid.tsx` e `LemboActiveWorkspace.tsx`: icone,
     anteprime statiche Galleria e wiring completo props Google/WhatsApp/Telegram.
   - `tests/panelLayoutCore.test.mjs`: aggiunti assert su singleton, `allowedSpans` e capability ID.
   - `it.ts` / `en.ts`: `+25` chiavi -> **`1.860` chiavi** in parita' 1:1.

File inclusi (15 sorgenti RS/TS/TSX/MJS + questa nota = 16 voci):
- [MOD] src-tauri/src/plugins/whatsapp.rs (6 #[test])
- [MOD] src-tauri/src/lib.rs (213 comandi univoci)
- [MOD] src/types/plugins.ts
- [MOD] src/hooks/useWhatsApp.ts
- [MOD] src/hooks/useGoogleContacts.ts
- [MOD] src/components/plugins/WhatsAppWidget.tsx
- [NEW] src/components/plugins/calendar/CalendarModuleCard.tsx
- [NEW] src/components/plugins/messages/MessagesModuleCard.tsx
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] src/components/plugins/modular/WidgetGalleryPreviews.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.860 chiavi)
- [MOD] src/i18n/messages/en.ts (1.860 chiavi)
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] patch-notes/README-LEMBO-1.20.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 213 (212 + 1)
- Test Rust --lib: 233 (231 + 2)
- Chiavi i18n IT/EN: 1.860 (1.835 + 25)
- Widget modulari: 15 (13 + 2: calendar, messages)
