Lembo - Patch 0.78+ Blocco B0 (Core i18n IT/EN + selettore lingua in SettingsSidebar)
======================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare sopra lo stato post-Patch A1 + A2 + fix TS2304.

File inclusi (7 sorgenti + questa nota):
1. [NEW] src/i18n/types.ts             (LocalePreference, ResolvedLocale, TranslationParams)
2. [NEW] src/i18n/i18nCore.ts          (logica pura zero-dep, chiave wdi_locale_v1 inclusa nel backup JSON)
3. [NEW] src/i18n/messages/it.ts       (dizionario italiano: 75 chiavi tipizzate incl. Media edge bar & tray)
4. [NEW] src/i18n/messages/en.ts       (dizionario inglese: parita' 1:1 verificata da Record<TranslationKey, string>)
5. [NEW] src/i18n/index.ts             (hook useI18n(), sync cross-finestra via storage/custom event/Tauri event)
6. [MOD] src/components/settings/SettingsSidebar.tsx
         (sidebar localizzata IT/EN + selettore compatto Auto / IT / EN sopra il pulsante Chiudi)
7. [MOD] src/components/SettingsWindow.tsx
         (document.title localizzato, card widget disattivato, messaggi backup, sync lingua su import backup)

Nota:
- La voce media.settings.edgeProgressBarTitle/Desc e' gia' pronta nei dizionari per la patch successiva
  del toggle ON/OFF (off default) della barra avanzamento media sul bordo.
- tests/i18n.test.mjs verra' aggiunto appena sara' presente tsconfig.test.json insieme ai file mancanti.

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b0-i18n-core.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
