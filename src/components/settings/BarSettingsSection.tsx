import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

export const BarSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const {
    activeSection,
    plugins,
    activeWidgetsCount,
    resetPluginOrder,
    settings,
    selectMonitor,
    setHideInFullscreen,
    barBehaviorPrefs,
    updateBarBehaviorPrefs
  } = ctx;

  return (
    <>
        {/* 1. SEZIONE: BARRA & MONITOR */}
        {activeSection === "bar" && (
          <div className="w-full space-y-5">
            <div className="flex items-center justify-end">
              <span className="shrink-0 rounded-full wdi-accent-chip px-2.5 py-1 text-[11px] font-bold">
                {activeWidgetsCount}/{plugins.length} attivi
              </span>
            </div>

            {/* Card Ordine Icone */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                    Modifica ordine
                  </h2>
                  <p className="text-[11px] opacity-60">
                    Trascina le icone sulla barra superiore per riordinare.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetPluginOrder}
                  className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold opacity-80 transition hover:bg-zinc-100 hover:opacity-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Ripristina ordine
                </button>
              </div>
            </section>

            {/* Card Schermo & Comportamento Finestra */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              {settings.monitors.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium opacity-75">
                    Schermo di ancoraggio
                  </div>
                  <div
                    className={`grid grid-cols-1 gap-1.5 ${
                      settings.monitors.length > 1 ? "md:grid-cols-2" : ""
                    }`}
                  >
                    {settings.monitors.map((mon) => {
                      const active = mon.id === settings.activeMonitorId;
                      return (
                        <button
                          key={mon.id}
                          type="button"
                          onClick={() => selectMonitor(mon.id)}
                          title={mon.label}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                            active
                              ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text font-semibold"
                              : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className="truncate">{mon.label}</span>
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              active ? "wdi-accent-bg" : "border border-zinc-400"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    Nascondi automaticamente a schermo intero
                  </div>
                  <div className="text-[11px] opacity-60">
                    Nasconde la linguetta durante giochi o video a schermo intero sul monitor attivo.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setHideInFullscreen(!settings.hideInFullscreen)
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={settings.hideInFullscreen} />
                </button>
              </div>
            </section>

            {/* Card Overflow & Visibilità Contestuale Barra */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <p className="text-[11px] opacity-60">
                  Le icone eccedenti vengono raccolte nel cassetto ⋯.
                </p>
              </div>

              <EtchedDivider />
              <div className="space-y-2 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Icone massime visibili sulla barra
                  </span>
                  <span className="text-[11px] font-bold opacity-75">
                    {barBehaviorPrefs.maxVisibleBarIcons === 0
                      ? "Tutte"
                      : `${barBehaviorPrefs.maxVisibleBarIcons} + ⋯`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([0, 6, 7, 8, 10] as const).map((limit) => {
                    const active = barBehaviorPrefs.maxVisibleBarIcons === limit;
                    return (
                      <button
                        key={limit}
                        type="button"
                        onClick={() =>
                          updateBarBehaviorPrefs({ maxVisibleBarIcons: limit })
                        }
                        style={
                          active
                            ? { backgroundColor: "var(--wdi-accent)" }
                            : undefined
                        }
                        className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                          active
                            ? "text-white shadow-sm"
                            : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                        }`}
                      >
                        {limit === 0 ? "Tutte" : limit}
                      </button>
                    );
                  })}
                </div>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between gap-3 pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    Nascondi Riunioni quando microfono/webcam sono spenti
                  </div>
                  <div className="text-[11px] opacity-60">
                    L'icona compare automaticamente appena un'app usa microfono o fotocamera.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateBarBehaviorPrefs({
                      autoHideMeetingsWhenIdle:
                        !barBehaviorPrefs.autoHideMeetingsWhenIdle,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch
                    checked={barBehaviorPrefs.autoHideMeetingsWhenIdle}
                  />
                </button>
              </div>
            </section>

            {/* Card Rotella Mouse & Tasto Destro */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold">
                    Rotella del mouse per ridurre/espandere Ultra-compatta
                  </div>
                  <div className="text-[11px] opacity-60">
                    Scorri verso l'alto sulla riga icone (anche con pannello aperto in hover) per ridurre con transizione fluida; scorri verso il basso sulla pillola per espandere. Sull'icona Volume la rotellina continua a regolare l'audio.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateBarBehaviorPrefs({
                      wheelToggleUltraCompact: !(
                        barBehaviorPrefs.wheelToggleUltraCompact ?? true
                      ),
                    })
                  }
                  className="shrink-0 cursor-pointer"
                >
                  <ToggleSwitch
                    checked={barBehaviorPrefs.wheelToggleUltraCompact ?? true}
                  />
                </button>
              </div>

              <EtchedDivider />
              <div className="pt-3 text-[11px] opacity-70">
                <span className="font-semibold">Tasto destro:</span> azione rapida sull'icona; sullo sfondo alterna Ultra-compatta.
              </div>
            </section>

          </div>
        )}

    </>
  );
};
