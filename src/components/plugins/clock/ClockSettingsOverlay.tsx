import React, { useEffect } from "react";
import { useI18n } from "../../../i18n";
import {
  CLOCK_FLIP_STYLE_OPTIONS,
  CLOCK_MAX_RADIUS_PX,
  CLOCK_MAX_SIZE_PCT,
  CLOCK_MIN_RADIUS_PX,
  CLOCK_MIN_SIZE_PCT,
  CLOCK_SECONDS_SCALES,
  CLOCK_THEMES,
  CLOCK_THEME_ORDER,
  type ClockFlipStyleId,
  type ClockLayoutPref,
  type ClockModulePrefs,
  TIMEZONE_PRESETS,
  clampClockRadiusPx,
  clampClockSizePct,
  resolveClockLayoutRule,
} from "./clockTypes";

const IosToggle: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    aria-hidden="true"
    style={checked ? { backgroundColor: "var(--wdi-accent)" } : undefined}
    className={`relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
      checked ? "" : "bg-zinc-600/80"
    }`}
  >
    <span
      className={`h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform duration-150 ${
        checked ? "translate-x-[14px]" : "translate-x-0"
      }`}
    />
  </span>
);

function renderStylePreview(styleId: ClockFlipStyleId) {
  return (
    <div
      className={`relative flex h-9 w-9 items-center justify-center rounded-lg text-[12px] font-bold tabular-nums text-zinc-100 ${
        styleId === "simple"
          ? "bg-[#111113]"
          : styleId === "standard"
          ? "border border-white/10 bg-gradient-to-b from-[#1e1e22] to-[#0e0e11] shadow-sm"
          : "border border-white/16 bg-gradient-to-b from-[#25252b] via-[#131316] to-[#09090b] shadow-md"
      }`}
    >
      <span>12</span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 ${
          styleId === "simple"
            ? "h-px bg-black/50"
            : styleId === "standard"
            ? "h-px bg-black/85"
            : "h-[1.5px] bg-black"
        }`}
      />
      {styleId === "professional" && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[1.5px] top-1/2 h-2 w-[3px] -translate-y-1/2 rounded-r bg-black"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[1.5px] top-1/2 h-2 w-[3px] -translate-y-1/2 rounded-l bg-black"
          />
        </>
      )}
    </div>
  );
}

interface ClockSettingsOverlayProps {
  prefs: ClockModulePrefs;
  colSpan: number;
  rowSpan: number;
  wideMode: boolean;
  onUpdatePrefs: (patch: Partial<ClockModulePrefs>) => void;
  onClose: () => void;
}

export const ClockSettingsOverlay: React.FC<ClockSettingsOverlayProps> = ({
  prefs,
  colSpan,
  rowSpan,
  wideMode,
  onUpdatePrefs,
  onClose,
}) => {
  const { t } = useI18n();
  const rule = resolveClockLayoutRule(colSpan, rowSpan);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const lockHintKey =
    rule.ruleKind === "wide-multi-row"
      ? "clock.lockHint3x2"
      : rule.ruleKind === "single-row"
      ? "clock.lockHintHoriz"
      : rule.ruleKind === "single-col"
      ? "clock.lockHintVert"
      : null;

  const isLayoutOptionDisabled = (opt: ClockLayoutPref): boolean => {
    if (!rule.lockedOrientation) return false;
    return opt !== rule.lockedOrientation;
  };

  const effectiveActiveLayout: ClockLayoutPref = rule.lockedOrientation ?? prefs.layout;

  const LeftColumn = (
    <div className="space-y-3">
      {/* SELEZIONE TEMA */}
      <div className="space-y-1.5">
        <div className="px-0.5 text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.themeSelection")}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {CLOCK_THEME_ORDER.map((tid) => {
            const th = CLOCK_THEMES[tid];
            const active = prefs.theme === tid;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => onUpdatePrefs({ theme: tid })}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <span
                  style={{
                    backgroundColor: th.previewBg,
                    borderColor: active
                      ? "var(--wdi-accent)"
                      : "rgba(255,255,255,0.12)",
                  }}
                  className={`flex h-12 w-full items-center justify-center rounded-xl border-2 transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: th.previewTileBg,
                      color: th.previewText,
                    }}
                    className="relative flex h-8 w-8 items-center justify-center rounded-md text-[11px] font-extrabold tabular-nums shadow-xs"
                  >
                    12
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: th.hingeColor }}
                      className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
                    />
                  </span>
                </span>
                <span
                  className={`text-[9.5px] font-semibold leading-none ${
                    active ? "text-white" : "text-zinc-400"
                  }`}
                >
                  {t(th.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STILE FLIP */}
      <div className="space-y-1.5">
        <div className="px-0.5 text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.flipStyleSection")}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CLOCK_FLIP_STYLE_OPTIONS.map((opt) => {
            const active = prefs.flipStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdatePrefs({ flipStyle: opt.id })}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <span
                  style={{
                    borderColor: active
                      ? "var(--wdi-accent)"
                      : "rgba(255,255,255,0.12)",
                  }}
                  className={`flex h-12 w-full items-center justify-center rounded-xl border-2 bg-[#08080a] transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {renderStylePreview(opt.id)}
                </span>
                <span
                  className={`text-[9.5px] font-semibold leading-none ${
                    active ? "text-white" : "text-zinc-400"
                  }`}
                >
                  {t(opt.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FUSO ORARIO (rimosso il badge LOC sul quadrante, configurabile solo qui) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.timezoneLabel")}
          </span>
          <span className="text-[9.5px] font-semibold text-zinc-300">
            {t(
              (TIMEZONE_PRESETS.find((z) => z.id === prefs.tzId) ??
                TIMEZONE_PRESETS[0]
              ).labelKey
            )}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#222224] p-1">
          {TIMEZONE_PRESETS.map((tz) => {
            const active = prefs.tzId === tz.id;
            return (
              <button
                key={tz.id}
                type="button"
                onClick={() => onUpdatePrefs({ tzId: tz.id })}
                style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                title={t(tz.labelKey)}
                className={`rounded-lg py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                  active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {tz.shortCode}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const RightColumn = (
    <div className="space-y-3">
      {/* VISUALIZZAZIONE */}
      <div className="space-y-1.5">
        <div className="px-0.5 text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ use24h: !prefs.use24h })}
            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[11px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.use24hLabel")}</span>
            <IosToggle checked={prefs.use24h} />
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showSeconds: !prefs.showSeconds })}
            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[11px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showSecondsLabel")}</span>
            <IosToggle checked={prefs.showSeconds} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ showDateAndDay: !prefs.showDateAndDay })
            }
            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[11px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showDateDayLabel")}</span>
            <IosToggle checked={prefs.showDateAndDay} />
          </button>
        </div>
      </div>

      {/* STILE OROLOGIO */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.clockStyleSection")}
          </span>
          {lockHintKey && (
            <span className="rounded bg-white/10 px-1.5 py-px text-[8.5px] font-bold text-zinc-300">
              {t(lockHintKey)}
            </span>
          )}
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          {/* Layout: Auto | Orizzontale | Verticale */}
          <div className="space-y-1.5 px-2.5 py-2">
            <div className="text-[11px] font-medium text-zinc-100">
              {t("clock.layoutLabel")}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#141416] p-0.5">
              {(
                [
                  { id: "auto", labelKey: "clock.layoutAuto" },
                  { id: "horizontal", labelKey: "clock.layoutHorizontal" },
                  { id: "vertical", labelKey: "clock.layoutVertical" },
                ] as const
              ).map((opt) => {
                const disabled = isLayoutOptionDisabled(opt.id);
                const active = effectiveActiveLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdatePrefs({ layout: opt.id })}
                    className={`rounded-md py-1 text-[9.5px] font-semibold leading-none transition ${
                      disabled
                        ? "cursor-not-allowed text-zinc-500/50"
                        : active
                        ? "bg-[#323236] text-white shadow-xs cursor-pointer"
                        : "text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimensione */}
          <div className="space-y-1 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-zinc-100">
                {t("clock.sizeLabel")}
              </span>
              <span className="font-semibold tabular-nums text-zinc-400">
                {prefs.sizePct}%
              </span>
            </div>
            <input
              type="range"
              min={CLOCK_MIN_SIZE_PCT}
              max={CLOCK_MAX_SIZE_PCT}
              value={prefs.sizePct}
              aria-label={t("clock.sizeLabel")}
              onChange={(e) =>
                onUpdatePrefs({ sizePct: clampClockSizePct(Number(e.target.value)) })
              }
              style={{ accentColor: "var(--wdi-accent)" }}
              className="h-1 w-full cursor-pointer"
            />
          </div>

          {/* Raggio angoli */}
          <div className="space-y-1 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-zinc-100">
                {t("clock.radiusLabel")}
              </span>
              <span className="font-semibold tabular-nums text-zinc-400">
                {prefs.cornerRadiusPx}px
              </span>
            </div>
            <input
              type="range"
              min={CLOCK_MIN_RADIUS_PX}
              max={CLOCK_MAX_RADIUS_PX}
              value={prefs.cornerRadiusPx}
              aria-label={t("clock.radiusLabel")}
              onChange={(e) =>
                onUpdatePrefs({
                  cornerRadiusPx: clampClockRadiusPx(Number(e.target.value)),
                })
              }
              style={{ accentColor: "var(--wdi-accent)" }}
              className="h-1 w-full cursor-pointer"
            />
          </div>

          {/* Scala secondi (3x2) */}
          {rule.separateSecondsTile && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2">
              <span className="text-[11px] font-medium text-zinc-100">
                {t("clock.secondsScaleLabel")}
              </span>
              <div className="flex items-center gap-0.5 rounded-lg bg-[#141416] p-0.5">
                {CLOCK_SECONDS_SCALES.map((sc) => {
                  const active = prefs.secondsScalePct === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onUpdatePrefs({ secondsScalePct: sc })}
                      style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                      className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums leading-none transition cursor-pointer ${
                        active ? "text-white" : "text-zinc-400 hover:text-zinc-100"
                      }`}
                    >
                      {sc}%
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Click meccanico (Web Audio) */}
          <button
            type="button"
            onClick={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })}
            className="flex w-full items-center justify-between px-2.5 py-2 text-left text-[11px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.soundLabel")}</span>
            <IosToggle checked={prefs.soundEnabled} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-black/55 p-1.5 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden rounded-[18px] border border-white/12 bg-[#141416]/98 text-zinc-100 shadow-2xl ${
          wideMode ? "max-h-[340px] max-w-[568px]" : "max-h-[410px] max-w-[292px]"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/8 px-3.5 py-2">
          <span className="text-[14px] font-bold tracking-tight text-white">
            {t("clock.settingsHeader")}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            title={t("common.close")}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/8 text-[14px] font-medium leading-none text-zinc-300 transition hover:bg-white/16 hover:text-white cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto px-3 py-2.5 ${
            wideMode ? "grid grid-cols-2 gap-3.5" : "space-y-3"
          }`}
        >
          {LeftColumn}
          {RightColumn}
        </div>
      </div>
    </div>
  );
};
