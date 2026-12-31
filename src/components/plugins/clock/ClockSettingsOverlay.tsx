import React from "react";
import { useI18n } from "../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../ui/FloatingWidgetPopover";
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

function renderStylePreview(styleId: ClockFlipStyleId) {
  return (
    <div
      className={`relative flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums text-zinc-100 ${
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
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onUpdatePrefs: (patch: Partial<ClockModulePrefs>) => void;
  onClose: () => void;
}

export const ClockSettingsOverlay: React.FC<ClockSettingsOverlayProps> = ({
  prefs,
  colSpan,
  rowSpan,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onClose,
}) => {
  const { t } = useI18n();
  const rule = resolveClockLayoutRule(colSpan, rowSpan);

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

  const effectiveActiveLayout: ClockLayoutPref =
    rule.lockedOrientation ?? prefs.layout;

  const LeftColumn = (
    <div className="space-y-2.5">
      {/* SELEZIONE TEMA */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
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
                  className={`flex h-11 w-full items-center justify-center rounded-xl border-2 transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: th.previewTileBg,
                      color: th.previewText,
                    }}
                    className="relative flex h-7 w-7 items-center justify-center rounded-md text-[10.5px] font-extrabold tabular-nums shadow-xs"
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
                  className={`text-[9px] font-semibold leading-none ${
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
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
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
                  className={`flex h-11 w-full items-center justify-center rounded-xl border-2 bg-[#08080a] transition ${
                    active ? "scale-[1.02]" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {renderStylePreview(opt.id)}
                </span>
                <span
                  className={`text-[9px] font-semibold leading-none ${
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

      {/* FUSO ORARIO (configurabile solo qui, badge LOC rimosso dal quadrante) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.timezoneLabel")}
          </span>
          <span className="text-[9px] font-semibold text-zinc-300">
            {t(
              (
                TIMEZONE_PRESETS.find((z) => z.id === prefs.tzId) ??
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
                style={
                  active ? { backgroundColor: "var(--wdi-accent)" } : undefined
                }
                title={t(tz.labelKey)}
                className={`rounded-lg py-1 text-[9px] font-bold leading-none transition cursor-pointer ${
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
    <div className="space-y-2.5">
      {/* VISUALIZZAZIONE */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ use24h: !prefs.use24h })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.use24hLabel")}</span>
            <PopoverToggleSwitch checked={prefs.use24h} />
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showSeconds: !prefs.showSeconds })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showSecondsLabel")}</span>
            <PopoverToggleSwitch checked={prefs.showSeconds} />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ showDateAndDay: !prefs.showDateAndDay })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.showDateDayLabel")}</span>
            <PopoverToggleSwitch checked={prefs.showDateAndDay} />
          </button>
        </div>
      </div>

      {/* STILE OROLOGIO */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("clock.clockStyleSection")}
          </span>
          {lockHintKey && (
            <span className="rounded bg-white/10 px-1.5 py-px text-[8px] font-bold text-zinc-300">
              {t(lockHintKey)}
            </span>
          )}
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          {/* Layout: Auto | Orizzontale | Verticale */}
          <div className="space-y-1 px-2.5 py-1.5">
            <div className="text-[10.5px] font-medium text-zinc-100">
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
                    className={`rounded-md py-1 text-[9px] font-semibold leading-none transition ${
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
          <div className="space-y-0.5 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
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
                onUpdatePrefs({
                  sizePct: clampClockSizePct(Number(e.target.value)),
                })
              }
              style={{ accentColor: "var(--wdi-accent)" }}
              className="h-1 w-full cursor-pointer"
            />
          </div>

          {/* Raggio angoli */}
          <div className="space-y-0.5 px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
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
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[10.5px] font-medium text-zinc-100">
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
                      style={
                        active
                          ? { backgroundColor: "var(--wdi-accent)" }
                          : undefined
                      }
                      className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold tabular-nums leading-none transition cursor-pointer ${
                        active
                          ? "text-white"
                          : "text-zinc-400 hover:text-zinc-100"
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
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("clock.soundLabel")}</span>
            <PopoverToggleSwitch checked={prefs.soundEnabled} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <FloatingWidgetPopover
      title={t("clock.settingsHeader")}
      storageKey="wdi_clock_popover_pos_v1"
      anchorRect={anchorRect}
      panelRect={panelRect}
      contentVersion={rule.separateSecondsTile}
      onClose={onClose}
    >
      {LeftColumn}
      {RightColumn}
    </FloatingWidgetPopover>
  );
};
