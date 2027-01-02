Lembo — Patch 1.24b (Split lazy di UtilitySettingsPopovers.tsx in 9 popover indipendenti)
Data: 2 gennaio 2027
Base: applicare DOPO lembo-patch-1.24a.zip (include ModularPanelGrid.tsx aggiornato su 1.24a).

Obiettivi (profilo 1D + 2C/2D + 3B + 4C):
- [NEW] src/components/plugins/utility/popovers/SharedPopoverTypes.ts
- [NEW] src/components/plugins/utility/popovers/BatterySettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/SysMonSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/VolumeSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/QuickTogglesSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/NotesSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/PomodoroSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/ColorPickerSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/KaraokeSettingsPopover.tsx
- [NEW] src/components/plugins/utility/popovers/LauncherSettingsPopover.tsx
  * Split 1:1 di UtilitySettingsPopovers.tsx (1.388 L / 52.216 B) in 9 chunk indipendenti,
    cosi aprire il popover di una card carica solo quel popover invece di tutti e 9.
    Le costanti locali POWER_PROFILE_OPTIONS e QUICK_ACTION_LABELS restano incapsulate
    nei rispettivi file (Battery e QuickToggles).
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
  * Aggiornati i 9 lazy(() => import(...)) verso ../utility/popovers/*SettingsPopover.
  * Preserva integralmente lembo-patch-1.24a (ModularPanelIcon + 5 ./cards/*ModuleCard).

Pulizia file obsoleto dopo l'estrazione:
  git rm src/components/plugins/utility/UtilitySettingsPopovers.tsx

Esito audit allegati-audit-124b.zip (nessuna modifica richiesta in questa patch):
- useWebRadio.ts (2.421 L): gia migrato a `import type Hls from "hls.js"` (zero import statico);
  timer 30s (metadati) e 100ms (karaoke) gia protetti da `enableAudio && isPlaying && metadataPanelActive`.
  Segnalazioni aperte per pass successivo: doppio invoke `get_radiobrowser_catalog_cache` (avvio + 4s)
  e verifica di `src/hooks/radio/hlsStreamRunner.ts` + `dist/index.html` per confermare il lazy-load
  di `vendor-hls` (599.988 B).
- vite.config.ts (1.609 B): pulito, `manualChunks` separa correttamente vendor-hls / vendor-motion /
  vendor-tauri / vendor-react. `index.css` compilato a 230 KB richiede controllo di `src/index.css`
  e `.gitignore` (es. scansione automatica Tailwind v4 di HTML/asset extra fuori da `src/`).
- tray.rs (275 L): etichette IT/EN hardcoded in `resolve_tray_labels()` -> le 5 chiavi `tray.*` in
  `it.ts`/`en.ts` risultano candidate sicure alla rimozione dopo lo scan completo su Windows.

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Zero modifiche Rust, zero nuove dipendenze, zero chiavi i18n toccate (invariate a 1.869 IT/EN).
