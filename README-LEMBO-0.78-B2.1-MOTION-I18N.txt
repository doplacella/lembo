Lembo - Patch 0.78+ Blocco B2.1 (i18n IT/EN: gli 8 preset Motion in AppearanceMotionTab)
========================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO `lembo-patch-0.78-b1-media-edge-bar-and-i18n.zip` e
`lembo-patch-0.78-b2-appearance-telemetry-google-i18n.zip` (it.ts, en.ts,
AppearanceMotionTab.tsx e HANDOFF.md partono gia' dallo stato post-Patch B2).

File inclusi (4 modificati + questa nota):
1. [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
         Aggiunte 16 chiavi (`settings.appearance.motion.preset.<id>.label/desc` per
         elastic, bouncy, smooth, snappy, gentle, crisp, silk, pop): totale 356 chiavi IT/EN.
2. [MOD] src/components/settings/appearance/AppearanceMotionTab.tsx
         Localizzati `label` e `description` degli 8 preset tramite template literal tipizzato
         su `MotionPreset`. I badge (`Spring`, `Bouncy`, `Smooth`, `Snappy`, `Ease`, `Crisp`,
         `Silk`, `Pop`) restano invariati in entrambe le lingue.
3. [MOD] HANDOFF.md

File NON toccati:
- `src/utils/motionPresets.ts` resta intatto (costanti e test unitari preservati).

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b2.1-motion-presets-i18n.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
