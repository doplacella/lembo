import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { useI18n } from "../../i18n";
import { ToggleSwitch } from "./shared";
import { UltraSidePillId, partitionUltraSidePills } from "../../utils/ultraLayout";
import type { SettingsSectionsContext } from "./context";

export const PillsSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({
  ctx,
}) => {
  const { t } = useI18n();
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
  const isDownloadsEnabled = compactPrefs.showDownloads ?? true;

  const primaryItems = [
    {
      key: "showPrivacyLeds" as const,
      checked: compactPrefs.showPrivacyLeds,
      title: t("settings.pills.privacyTitle"),
      desc: t("settings.pills.privacyDesc"),
    },
    {
      key: "showMedia" as const,
      checked: compactPrefs.showMedia,
      title: t("settings.pills.mediaTitle"),
      desc: t("settings.pills.mediaDesc"),
    },
    {
      key: "showPomodoro" as const,
      checked: compactPrefs.showPomodoro,
      title: t("settings.pills.pomodoroTitle"),
      desc: t("settings.pills.pomodoroDesc"),
    },
    {
      key: "showWeather" as const,
      checked: compactPrefs.showWeather,
      title: t("settings.pills.weatherTitle"),
      desc: t("settings.pills.weatherDesc"),
    },
    {
      key: "showUnreadMail" as const,
      checked: isMailEnabled,
      title: t("settings.pills.mailTitle"),
      desc: t("settings.pills.mailDesc"),
    },
  ];

  const optionalItems = [
    {
      key: "showWhatsApp" as const,
      checked: isWhatsAppEnabled,
      title: t("settings.pills.whatsappTitle"),
      desc: t("settings.pills.whatsappDesc"),
    },
    {
      key: "showCalendarEvent" as const,
      checked: isCalendarEnabled,
      title: t("settings.pills.calendarTitle"),
      desc: t("settings.pills.calendarDesc"),
    },
    {
      key: "showBattery" as const,
      checked: isBatteryEnabled,
      title: t("settings.pills.batteryTitle"),
      desc: t("settings.pills.batteryDesc"),
    },
    {
      key: "showDownloads" as const,
      checked: isDownloadsEnabled,
      title: t("settings.pills.downloadsTitle"),
      desc: t("settings.pills.downloadsDesc"),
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
      {t("settings.pills.connectGoogle")}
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
      {t("settings.pills.reconnectGmail")}
    </button>
  ) : (
    <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
      {t("settings.pills.gmailActive")}
    </span>
  );

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-end">
        <span className="shrink-0 rounded-full wdi-accent-chip px-2.5 py-1 text-[11px] font-bold">
          {t("settings.pills.activeCount", { count: enabledCount })}
        </span>
      </div>

      {/* Interruttore generale + anteprima visiva */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("settings.pills.enableTitle")}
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
            if (isDownloadsEnabled) activePreviewIds.push("downloads");

            const renderPreviewBadge = (id: UltraSidePillId) => {
              switch (id) {
                case "media":
                  return (
                    <span key={id} className="shrink-0 rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-emerald-200">
                      {t("settings.pills.previewMedia")}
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
                      {t("settings.pills.previewCall")}
                    </span>
                  );
                case "battery":
                  return (
                    <span key={id} className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-0.5">
                      82%
                    </span>
                  );
                case "downloads":
                  return (
                    <span key={id} className="shrink-0 rounded-full wdi-accent-chip px-1.5 py-0.5">
                      {t("settings.pills.previewDownload")}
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
                    title={t("settings.pills.previewLedTitle")}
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
          {t("settings.pills.primaryHeading")}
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
            {t("settings.pills.optionalHeading")}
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
