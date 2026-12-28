Lembo — Patch v218: Adattamento Impostazioni alla larghezza minima 660px (Punto 5)
===================================================================================
Estrai in C:\Dev (sovrascrive i 7 file dentro C:\Dev\win-dynamic-island\).

Motivo:
Alla larghezza minima finestra (660px) il breakpoint Tailwind `sm:` (>= 640px) è
già attivo anche se la sidebar (`w-56` = 224px + divisore 2px) e il padding
(`p-4` = 32px, card `p-4` = 32px) lasciano circa 370px utili dentro le card.
Spostare questi 7 layout a `md:` (>= 768px) elimina affollamento, wrapping e
tagli sui pulsanti mantenendo il layout multi-colonna invariato a finestre più ampie.

File modificati (7 + questa nota):
- src/components/settings/MediaProductivitySettings.tsx
  * Riga Karaoke (`sm:grid-cols-2` -> `md:grid-cols-2`) per lasciare spazio ai bottoni
    Compatto / Normale / Grande.
  * Pulsanti avvio rapido Riunioni (`grid-cols-3` -> `grid-cols-1 md:grid-cols-3`) +
    rimossa classe `border` duplicata sui 3 pulsanti Zoom / Meet / Teams.
- src/components/settings/utilities/ContactsSettingsSection.tsx (`sm:grid-cols-2` -> `md:grid-cols-2`)
- src/components/settings/utilities/ScreenshotSettingsSection.tsx (`sm:grid-cols-2` -> `md:grid-cols-2`)
- src/components/settings/utilities/QuickActionsSettingsSection.tsx (`sm:grid-cols-4` -> `md:grid-cols-4`)
- src/components/settings/utilities/FocusSettingsSection.tsx (`sm:grid-cols-[...]` / `hidden sm:block` -> `md:...`)
- src/components/settings/utilities/DashboardSettingsSection.tsx (`sm:grid-cols-2` -> `md:grid-cols-2` sui selettori orari)
- src/components/AboutSection.tsx (`sm:grid-cols-3` -> `md:grid-cols-3` sulle 3 mini-card tecniche)

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
