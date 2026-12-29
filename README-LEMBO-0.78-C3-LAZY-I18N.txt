Lembo - Patch 0.78+ C3 (Lazy-loading dizionari i18n IT/EN per snellire l'avvio)
================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare sopra lo stato post-Patch C1/C2 (o B4b+TS2322).

Cosa cambia (4 file sorgente/doc + questa nota):
1. [MOD] src/i18n/index.ts
         - Rimossi entrambi gli import statici runtime `./messages/it` e `./messages/en`
           (mantenuto solo `import type { TranslationKey } from "./messages/it"`).
         - Caricamento dinamico on-demand tramite `import("./messages/it")` e
           `import("./messages/en")` con cache in memoria, deduplica delle promise e reset
           in `.catch()` per eventuali retry.
         - `useSyncExternalStore` (React 19) per aggiornare senza tearing tutti i componenti
           che usano `useI18n()`.
         - Preload immediato del solo dizionario attivo al caricamento del modulo.
         - Cambio lingua a runtime senza schermata vuota: finche' il nuovo chunk si carica,
           resta visibile l'ultimo dizionario gia' caricato (`lastLoadedLocale`).
         - Esposti `isReady`, `isLocaleLoaded(locale)` ed `ensureLocaleLoaded(locale)`.
2. [MOD] src/components/Lembo.tsx
         - Attesa pulita (`if (!i18nReady) return null;`) dopo tutti gli hook per evitare
           flash di chiavi grezze o lingua errata al primo frame.
3. [MOD] src/components/SettingsWindow.tsx
         - Guard `if (!i18nReady) return;` sull'aggiornamento di `document.title` e ritorno
           di `<div className="wdi-settings-root h-screen w-screen" />` fino al caricamento
           del dizionario attivo.
4. [MOD] HANDOFF.md

Impatto atteso sul bundle produzione (vs index-DpAd1VYg.js 491.24 kB / 146.24 kB gzip):
- Due nuovi chunk asincroni separati: `it-*.js` (~84 kB / ~24 kB gzip) ed `en-*.js` (~79 kB / ~23 kB gzip).
- `index-*.js` ridotto a ~328 kB raw / ~99 kB gzip; all'avvio viene scaricato solo il dizionario attivo.

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-c3-i18n-lazy-dicts.zip" -DestinationPath "C:\Dev" -Force
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\check-leftovers.ps1
  npm run typecheck
  npm test
  npm run build
