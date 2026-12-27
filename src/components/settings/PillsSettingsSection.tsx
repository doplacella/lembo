import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { ToggleSwitch } from "./shared";
import { UltraSidePillId, partitionUltraSidePills } from "../../utils/ultraLayout";
import type { SettingsSectionsContext } from "./context";

export const PillsSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({
  ctx,
}) => {
  const {
    activeSection,
    compactPrefs,
    updateCompactPrefs,
    google,
    setShowGoogleModal,
    setEditingOauth,
    connectGoogle,
  } = ctx;

  if (activeSection !== "pills") return null;

  const isMailEnabled = compactPrefs.showUnreadMail ?? true;
  const isWhatsAppEnabled = Boolean(compactPrefs.showWhatsApp);
  const isCalendarEnabled = Boolean(compactPrefs.showCalendarEvent);
  const isBatteryEnabled = Boolean(compactPrefs.showBattery);

  const primaryItems = [
    {
      key: "showPrivacyLeds" as const,
      checked: compactPrefs.showPrivacyLeds,
      title: "LED privacy Microfono / Fotocamera",
      desc: "LED mic/webcam (Shift+Clic silenzia mic).",
    },
    {
      key: "showMedia" as const,
      checked: compactPrefs.showMedia,
      title: "Media / Web Radio",
      desc: "Brano, file locale o radio in riproduzione.",
    },
    {
      key: "showPomodoro" as const,
      checked: compactPrefs.showPomodoro,
      title: "Countdown Timer Pomodoro",
      desc: "Timer Focus attivo.",
    },
    {
      key: "showWeather" as const,
      checked: compactPrefs.showWeather,
      title: "Meteo locale (icona e temperatura)",
      desc: "Icona e temperatura attuale.",
    },
    {
      key: "showUnreadMail" as const,
      checked: isMailEnabled,
      title: "Mail non lette (Gmail)",
      desc: "Contatore email non lette (Google OAuth2).",
    },
  ];

  const optionalItems = [
    {
      key: "showWhatsApp" as const,
      checked: isWhatsAppEnabled,
      title: "WhatsApp non letti",
      desc: "Contatore notifiche non lette.",
    },
    {
      key: "showCalendarEvent" as const,
      checked: isCalendarEnabled,
      title: "Prossimo evento Calendar",
      desc: "Prossimo appuntamento di oggi (Google).",
    },
    {
      key: "showBattery" as const,
      checked: isBatteryEnabled,
      title: "Batteria",
      desc: "Percentuale e stato ricarica.",
    },
  ];

  const enabledCount =
    primaryItems.filter((i) => i.checked).length +
    optionalItems.filter((i) => i.checked).length;

  const gmailStatusBadge = !google.authenticated ? (
    <button
      type="button"
      onClick={() => {
        if (!google.hasClientCredentials) {
          setEditingOauth(true);
          setShowGoogleModal(true);
        } else {
          connectGoogle();
        }
      }}
      className="rounded-lg bg-black/6 px-2 py-0.5 text-[10px] font-bold text-zinc-800 hover:bg-black/10 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15 cursor-pointer"
    >
      Connetti Google
    </button>
  ) : !google.hasGmailAccess ? (
    <button
      type="button"
      onClick={() => {
        setEditingOauth(false);
        setShowGoogleModal(true);
      }}
      className="rounded-lg bg-black/6 px-2 py-0.5 text-[10px] font-bold text-zinc-800 hover:bg-black/10 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15 cursor-pointer"
    >
      Ricollega per Gmail
    </button>
  ) : (
    <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
      Attivo
    </span>
  );

  return (
    <div className="w-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">Pillole - Modalità Ultra-Compatta</h1>
        </div>
        <span className="shrink-0 rounded-full wdi-accent-chip px-2.5 py-1 text-[11px] font-bold">
          {enabledCount}/8 attive
        </span>
      </div>

      {/* Interruttore generale + anteprima visiva */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              Abilita pillole in modalità Ultra-compatta
            </h2>
          </div>
          <button
            type="button"
            onClick={() => updateCompactPrefs({ enabled: !compactPrefs.enabled })}
            className="cursor-pointer"
          >
            <ToggleSwitch checked={compactPrefs.enabled} />
          </button>
        </div>

        <div className="flex items-center justify-center rounded-xl border border-dashed border-zinc-300/80 bg-zinc-100/70 px-3 py-3 dark:border-zinc-700/80 dark:bg-zinc-950/60">
          {(() => {
            const activePreviewIds: UltraSidePillId[] = [];
            if (compactPrefs.showMedia) activePreviewIds.push("media");
            if (compactPrefs.showPomodoro) activePreviewIds.push("pomodoro");
            if (compactPrefs.showWeather) activePreviewIds.push("weather");
            if (isMailEnabled) activePreviewIds.push("mail");
            if (isCalendarEnabled) activePreviewIds.push("calendar");
            if (isWhatsAppEnabled) activePreviewIds.push("whatsapp");
            if (isBatteryEnabled) activePreviewIds.push("battery");

            const renderPreviewBadge = (id: UltraSidePillId) => {
              switch (id) {
                case "media":
                  return (
                    <span key={id} className="shrink-0 rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-emerald-200">
                      ♪ Brano
                    </span>
                  );
                case "pomodoro":
                  return (
                    <span key={id} className="shrink-0 rounded-full bg-rose-500/25 px-1.5 py-0.5 text-rose-200">
                      24:10
                    </span>
                  );
                case "weather":
                  return (
                    <span key={id} className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-0.5">
                      18°
                    </span>
                  );
                case "mail":
                  return (
                    <span key={id} className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-zinc-100">
                      ✉ 3
                    </span>
                  );
                case "whatsapp":
                  return (
                    <span key={id} className="shrink-0 rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-emerald-200">
                      WA 2
                    </span>
                  );
                case "calendar":
                  return (
                    <span key={id} className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-0.5">
                      15:00 Call
                    </span>
                  );
                case "battery":
                  return (
                    <span key={id} className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-0.5">
                      82%
                    </span>
                  );
              }
            };

            if (!compactPrefs.enabled || enabledCount === 0) {
              return (
                <div className="flex items-center justify-center rounded-b-[14px] rounded-t-xs bg-zinc-900 px-3 py-1.5 text-[10px] font-bold text-white shadow-sm dark:bg-zinc-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                </div>
              );
            }

            if (compactPrefs.showPrivacyLeds) {
              const { left, right } = partitionUltraSidePills(activePreviewIds, false);
              return (
                <div className="wdi-surface-dark grid max-w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5 rounded-b-[14px] rounded-t-xs bg-zinc-900 px-3 py-1.5 text-[10px] font-bold text-white shadow-sm dark:bg-zinc-800">
                  <div className="flex items-center justify-end gap-1.5">
                    {left.map(renderPreviewBadge)}
                  </div>
                  <span
                    title="LED privacy sempre al centro"
                    className="flex shrink-0 items-center gap-1 rounded-full bg-white/12 px-1.5 py-0.5"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </span>
                  <div className="flex items-center justify-start gap-1.5">
                    {right.map(renderPreviewBadge)}
                  </div>
                </div>
              );
            }

            return (
              <div className="wdi-surface-dark flex flex-wrap items-center justify-center gap-1.5 rounded-b-[14px] rounded-t-xs bg-zinc-900 px-3 py-1.5 text-[10px] font-bold text-white shadow-sm dark:bg-zinc-800">
                {activePreviewIds.map(renderPreviewBadge)}
              </div>
            );
          })()}
        </div>
      </section>

      {/* Pillole principali */}
      <section
        className={`rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 transition-opacity dark:border-zinc-800 dark:bg-zinc-900 ${
          compactPrefs.enabled ? "opacity-100" : "opacity-45 pointer-events-none"
        }`}
      >
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          Pillole principali
        </h2>

        <EtchedDivider />
        <div className="space-y-3 pt-3">
          {primaryItems.map((item) => (
            <div key={item.key} className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold">{item.title}</span>
                    {item.key === "showUnreadMail" && gmailStatusBadge}
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-60">{item.desc}</p>
                  {item.key === "showUnreadMail" && google.authenticated && google.gmailError && (
                    <p className="mt-1 text-[10.5px] font-medium text-rose-600 dark:text-rose-300">
                      {google.gmailError}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => updateCompactPrefs({ [item.key]: !item.checked })}
                  className="shrink-0 cursor-pointer"
                >
                  <ToggleSwitch checked={item.checked} />
                </button>
              </div>

            </div>
          ))}
        </div>
      </section>

      {/* Pillole opzionali aggiuntive */}
      <section
        className={`rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 transition-opacity dark:border-zinc-800 dark:bg-zinc-900 ${
          compactPrefs.enabled ? "opacity-100" : "opacity-45 pointer-events-none"
        }`}
      >
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
            Pillole opzionali aggiuntive
          </h2>
        </div>

        <EtchedDivider />
        <div className="space-y-3 pt-3">
          {optionalItems.map((item) => (
            <div key={item.key} className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">{item.title}</div>
                <p className="mt-0.5 text-[11px] opacity-60">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => updateCompactPrefs({ [item.key]: !item.checked })}
                className="shrink-0 cursor-pointer"
              >
                <ToggleSwitch checked={item.checked} />
              </button>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};
