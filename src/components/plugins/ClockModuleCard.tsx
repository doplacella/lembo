import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import type { ModuleShape } from "../../utils/panelLayoutCore";
import {
  CLOCK_THEMES,
  type ClockFlipStyleId,
  type ClockModulePrefs,
  type ClockThemeTokens,
  TIMEZONE_PRESETS,
  ensureFlipClockStyles,
  extractClockTimeParts,
  loadClockPrefs,
  playFlipClack,
  resolveClockLayoutRule,
  resolveEffectiveOrientation,
  saveClockPrefs,
} from "./clock/clockTypes";
import { ClockSettingsOverlay } from "./clock/ClockSettingsOverlay";

interface FlipCardProps {
  value: string;
  widthPx: number;
  heightPx: number;
  fontPx: number;
  radiusPx: number;
  theme: ClockThemeTokens;
  flipStyle: ClockFlipStyleId;
  topLeftLabel?: string;
  topRightLabel?: string;
  bottomRightLabel?: string;
  metaFontPx: number;
  bottomRightFontPx: number;
  centerTopMeta?: boolean;
  onFlip?: () => void;
}

const FlipCard: React.FC<FlipCardProps> = ({
  value,
  widthPx,
  heightPx,
  fontPx,
  radiusPx,
  theme,
  flipStyle,
  topLeftLabel,
  topRightLabel,
  bottomRightLabel,
  metaFontPx,
  bottomRightFontPx,
  centerTopMeta = false,
  onFlip,
}) => {
  const [shown, setShown] = useState<string>(value);
  const [prev, setPrev] = useState<string>(value);
  const [flipSeq, setFlipSeq] = useState<number>(0);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);

  const shownRef = useRef<string>(value);
  const timerRef = useRef<number | null>(null);
  const onFlipRef = useRef(onFlip);
  onFlipRef.current = onFlip;

  useEffect(() => {
    if (value === shownRef.current) return;
    const oldVal = shownRef.current;
    shownRef.current = value;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setPrev(value);
      setShown(value);
      setIsFlipping(false);
      return;
    }

    setPrev(oldVal);
    setShown(value);
    setFlipSeq((n) => n + 1);
    setIsFlipping(true);
    onFlipRef.current?.();

    const durationMs =
      flipStyle === "simple" ? 300 : flipStyle === "standard" ? 380 : 440;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPrev(value);
      setIsFlipping(false);
    }, durationMs);
  }, [value, flipStyle]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const topAnimClass =
    flipStyle === "simple"
      ? "wdi-fc3-top-simple"
      : flipStyle === "standard"
      ? "wdi-fc3-top-standard"
      : "wdi-fc3-top-professional";
  const botAnimClass =
    flipStyle === "simple"
      ? "wdi-fc3-bot-simple"
      : flipStyle === "standard"
      ? "wdi-fc3-bot-standard"
      : "wdi-fc3-bot-professional";

  const showNotches = flipStyle !== "simple" && heightPx >= 64;
  const notchW = flipStyle === "professional" ? Math.max(3, Math.round(heightPx * 0.032)) : 3;
  const notchH = flipStyle === "professional" ? Math.max(7, Math.round(heightPx * 0.085)) : Math.max(6, Math.round(heightPx * 0.068));
  const metaPadX = Math.max(5, Math.round(Math.min(widthPx, heightPx) * 0.085));
  const metaPadY = Math.max(3, Math.round(Math.min(widthPx, heightPx) * 0.055));

  const glyphStyle: React.CSSProperties = {
    fontSize: `${fontPx}px`,
    lineHeight: 1,
    color: theme.digitColor,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "-0.03em",
  };

  const cardShadow =
    flipStyle === "simple"
      ? "none"
      : flipStyle === "standard"
      ? "0 2px 8px rgba(0, 0, 0, 0.24)"
      : "0 4px 12px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.07)";

  return (
    <div
      style={{
        width: `${Math.max(30, widthPx)}px`,
        height: `${Math.max(30, heightPx)}px`,
        borderRadius: `${radiusPx}px`,
        borderColor: theme.tileBorder,
        background: theme.tileBotBg,
        boxShadow: cardShadow,
        perspective: `${Math.max(220, Math.round(heightPx * 2.8))}px`,
      }}
      className="relative shrink-0 select-none overflow-hidden border"
    >
      {/* Metà superiore statica (valore corrente) */}
      <span
        aria-hidden="true"
        style={{ background: theme.tileTopBg }}
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 overflow-hidden"
      >
        <span
          style={glyphStyle}
          className="flex h-[200%] w-full items-center justify-center font-semibold"
        >
          {shown}
        </span>
      </span>

      {/* Metà inferiore statica (vecchio valore durante il flip) */}
      <span
        aria-hidden="true"
        style={{ background: theme.tileBotBg }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
      >
        <span
          style={glyphStyle}
          className="absolute inset-x-0 -top-full flex h-[200%] w-full items-center justify-center font-semibold"
        >
          {isFlipping ? prev : shown}
        </span>
      </span>

      {/* Pale 3D animate (solo durante il cambio valore) */}
      {isFlipping && (
        <>
          <span
            key={`${flipSeq}-t`}
            aria-hidden="true"
            style={{ background: theme.tileTopBg }}
            className={`${topAnimClass} pointer-events-none absolute inset-x-0 top-0 z-20 h-1/2 overflow-hidden`}
          >
            <span
              style={glyphStyle}
              className="flex h-[200%] w-full items-center justify-center font-semibold"
            >
              {prev}
            </span>
          </span>
          <span
            key={`${flipSeq}-b`}
            aria-hidden="true"
            style={{ background: theme.tileBotBg }}
            className={`${botAnimClass} pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1/2 overflow-hidden`}
          >
            <span
              style={glyphStyle}
              className="absolute inset-x-0 -top-full flex h-[200%] w-full items-center justify-center font-semibold"
            >
              {shown}
            </span>
          </span>
        </>
      )}

      {/* Taglio / cerniera centrale */}
      <span
        aria-hidden="true"
        style={{
          backgroundColor: theme.hingeColor,
          height: flipStyle === "professional" ? "1.5px" : "1px",
          opacity: flipStyle === "simple" ? 0.55 : 0.92,
        }}
        className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2"
      />

      {/* Intagli cerniera laterali (Standard & Professionale) */}
      {showNotches && (
        <>
          <span
            aria-hidden="true"
            style={{
              backgroundColor: theme.notchBg,
              width: `${notchW}px`,
              height: `${notchH}px`,
            }}
            className="pointer-events-none absolute -left-px top-1/2 z-30 -translate-y-1/2 rounded-r-sm"
          />
          <span
            aria-hidden="true"
            style={{
              backgroundColor: theme.notchBg,
              width: `${notchW}px`,
              height: `${notchH}px`,
            }}
            className="pointer-events-none absolute -right-px top-1/2 z-30 -translate-y-1/2 rounded-l-sm"
          />
        </>
      )}

      {/* Metadati interni discreti (stile minimal dell'immagine di riferimento) */}
      {topLeftLabel && (
        <span
          aria-hidden="true"
          style={
            centerTopMeta
              ? {
                  left: "2px",
                  right: "2px",
                  top: "4px",
                  fontSize: `${metaFontPx}px`,
                  color: theme.metaColor,
                }
              : {
                  left: `${metaPadX}px`,
                  top: `${metaPadY}px`,
                  fontSize: `${metaFontPx}px`,
                  color: theme.metaColor,
                }
          }
          className={`pointer-events-none absolute z-30 truncate font-medium leading-none ${
            centerTopMeta ? "text-center" : "max-w-[82%]"
          }`}
        >
          {topLeftLabel}
        </span>
      )}

      {topRightLabel && (
        <span
          aria-hidden="true"
          style={
            centerTopMeta
              ? {
                  left: "2px",
                  right: "2px",
                  top: "4px",
                  fontSize: `${metaFontPx}px`,
                  color: theme.metaColor,
                }
              : {
                  right: `${metaPadX}px`,
                  top: `${metaPadY}px`,
                  fontSize: `${metaFontPx}px`,
                  color: theme.metaColor,
                }
          }
          className={`pointer-events-none absolute z-30 truncate font-medium leading-none ${
            centerTopMeta ? "text-center" : "max-w-[82%]"
          }`}
        >
          {topRightLabel}
        </span>
      )}

      {bottomRightLabel && (
        <span
          aria-hidden="true"
          style={{
            right: `${metaPadX}px`,
            bottom: `${metaPadY}px`,
            fontSize: `${bottomRightFontPx}px`,
            color: theme.digitColor,
            opacity: 0.78,
          }}
          className="pointer-events-none absolute z-30 font-medium leading-none tabular-nums"
        >
          {bottomRightLabel}
        </span>
      )}

      <span className="sr-only">{shown}</span>
    </div>
  );
};

export interface ClockModuleCardProps {
  shape?: ModuleShape;
  colSpan?: number;
  rowSpan?: number;
  instanceKey: string;
  editMode?: boolean;
  prefs?: ClockModulePrefs;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}

export const ClockModuleCard: React.FC<ClockModuleCardProps> = ({
  shape: shapeProp,
  colSpan: colSpanProp,
  rowSpan: rowSpanProp,
  instanceKey,
  editMode = false,
  prefs: externalPrefs,
  onOpenSettings,
}) => {
  const { locale, t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({
    w: 96,
    h: 96,
  });
  const [now, setNow] = useState<Date>(() => new Date());
  const [localPrefs, setLocalPrefs] = useState<ClockModulePrefs>(() =>
    loadClockPrefs(instanceKey)
  );
  const [fallbackSettingsOpen, setFallbackSettingsOpen] =
    useState<boolean>(false);

  const colSpan =
    colSpanProp ??
    (shapeProp === "2x2" ? 2 : shapeProp === "2x1" ? 2 : 1);
  const rowSpan =
    rowSpanProp ??
    (shapeProp === "2x2" ? 2 : shapeProp === "1x2" ? 2 : 1);

  const prefs = externalPrefs ?? localPrefs;

  useEffect(() => {
    ensureFlipClockStyles();
  }, []);

  useEffect(() => {
    if (!externalPrefs) {
      setLocalPrefs(loadClockPrefs(instanceKey));
    }
  }, [instanceKey, externalPrefs]);

  useEffect(() => {
    if (editMode) {
      setFallbackSettingsOpen(false);
    }
  }, [editMode]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        setBoxSize((prev) =>
          Math.abs(prev.w - r.width) >= 1 || Math.abs(prev.h - r.height) >= 1
            ? { w: Math.round(r.width), h: Math.round(r.height) }
            : prev
        );
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const updateLocalPrefs = useCallback(
    (patch: Partial<ClockModulePrefs>) => {
      setLocalPrefs((prev) => {
        const next: ClockModulePrefs = { ...prev, ...patch };
        saveClockPrefs(instanceKey, next);
        return next;
      });
    },
    [instanceKey]
  );

  // Tick allineato al secondo solo se i secondi sono attivi
  useEffect(() => {
    let timerId: number | null = null;
    const scheduleNext = () => {
      const period = prefs.showSeconds ? 1000 : 60000;
      const delay = period - (Date.now() % period) + 12;
      timerId = window.setTimeout(() => {
        setNow(new Date());
        scheduleNext();
      }, delay);
    };
    setNow(new Date());
    scheduleNext();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [prefs.showSeconds]);

  const bcp47 = locale === "en" ? "en-US" : "it-IT";
  const activeTz =
    TIMEZONE_PRESETS.find((z) => z.id === prefs.tzId) ?? TIMEZONE_PRESETS[0];
  const theme = CLOCK_THEMES[prefs.theme];
  const rule = resolveClockLayoutRule(colSpan, rowSpan);
  const orientation = resolveEffectiveOrientation(
    rule,
    prefs.layout,
    boxSize.w,
    boxSize.h
  );
  const showSeparateSeconds = rule.separateSecondsTile && prefs.showSeconds;

  const parts = useMemo(
    () => extractClockTimeParts(now, bcp47, activeTz.iana, prefs.use24h),
    [now, bcp47, activeTz.iana, prefs.use24h]
  );

  const handleFlipSound = useCallback(() => {
    if (prefs.soundEnabled) {
      playFlipClack();
    }
  }, [prefs.soundEnabled]);

  const isCalibrated1x1 = colSpan === 1 && rowSpan === 1;
  // Calcolo dimensioni esatte: 1x1 calibrato simmetricamente su cella quadrata 96x96 px
  const minEdge = Math.min(boxSize.w, boxSize.h);
  const padPx = isCalibrated1x1 ? 4 : minEdge <= 95 ? 4 : minEdge <= 150 ? 6 : 9;
  const gapPx = isCalibrated1x1 ? 3 : minEdge <= 95 ? 4 : minEdge <= 150 ? 6 : 8;
  const availW = Math.max(60, boxSize.w - padPx * 2);
  const availH = Math.max(60, boxSize.h - padPx * 2);

  let mainW: number;
  let mainH: number;
  let secW = 0;
  let secH = 0;

  if (isCalibrated1x1) {
    mainW = Math.floor((availW - gapPx) / 2);
    mainH = Math.round(Math.min(availH, boxSize.h * 0.675));
  } else if (orientation === "horizontal") {
    if (showSeparateSeconds) {
      const sr = prefs.secondsScalePct / 100;
      mainW = (availW - gapPx * 2) / (2 + sr);
      mainH = availH;
      secW = mainW * sr;
      secH = availH * (0.52 + sr * 0.42);
    } else {
      mainW = (availW - gapPx) / 2;
      mainH = availH;
    }
  } else {
    mainW = availW;
    mainH = (availH - gapPx) / 2;
  }

  const sizeScale = prefs.sizePct / 100;
  const digitFontPx = isCalibrated1x1
    ? Math.max(
        16,
        Math.round(Math.min((mainW * 0.8) / 1.17, mainH * 0.56) * (sizeScale / 0.88))
      )
    : Math.max(
        18,
        Math.round(Math.min((mainW * 0.78) / 1.14, mainH * 0.74) * sizeScale)
      );
  const secFontPx = showSeparateSeconds
    ? Math.max(
        14,
        Math.round(Math.min((secW * 0.76) / 1.14, secH * 0.72) * sizeScale)
      )
    : 0;
  const metaFontPx = isCalibrated1x1
    ? 6.5
    : Math.max(
        7.5,
        Math.min(12.5, Math.round(Math.min(mainW, mainH) * 0.088 * 10) / 10)
      );
  const inlineSecFontPx = isCalibrated1x1
    ? 8
    : Math.max(
        8,
        Math.min(16, Math.round(Math.min(mainW, mainH) * 0.13))
      );
  const effRadiusPx = isCalibrated1x1
    ? Math.round(Math.min(prefs.cornerRadiusPx, 8))
    : Math.round(Math.min(prefs.cornerRadiusPx, Math.min(mainW, mainH) * 0.24));
  const secRadiusPx = showSeparateSeconds
    ? Math.round(Math.min(effRadiusPx, Math.min(secW, secH) * 0.24))
    : effRadiusPx;

  const isTinyCell = mainH < 86 && mainW < 76;
  const topLeftHour = prefs.showDateAndDay
    ? isCalibrated1x1
      ? parts.dateLabel
      : isTinyCell
      ? `${now.getDate()}`
      : parts.dateLabel
    : undefined;
  const topRightMinute = prefs.showDateAndDay
    ? isCalibrated1x1
      ? parts.weekdayLabel.slice(0, 3)
      : isTinyCell
      ? parts.weekdayLabel.slice(0, 3)
      : parts.weekdayLabel
    : undefined;
  const bottomRightMinute =
    prefs.showSeconds && !showSeparateSeconds ? parts.ss : undefined;

  return (
    <div
      ref={rootRef}
      style={{
        backgroundColor: theme.outerBg,
        borderColor:
          isCalibrated1x1 && theme.id === "dark"
            ? "transparent"
            : theme.outerBorder,
        padding: `${padPx}px`,
      }}
      className="group/clock relative flex h-full min-h-0 w-full min-w-0 items-center justify-center overflow-hidden rounded-2xl border"
    >
      {/* Card Ore / Minuti / (Secondi 3x2) senza badge LOC ne' due punti */}
      <div
        style={{ gap: `${gapPx}px` }}
        className={`flex h-full w-full items-center justify-center ${
          orientation === "horizontal"
            ? showSeparateSeconds
              ? "flex-row items-end"
              : "flex-row"
            : "flex-col"
        }`}
      >
        <FlipCard
          value={parts.hhDisplay}
          widthPx={mainW}
          heightPx={mainH}
          fontPx={digitFontPx}
          radiusPx={effRadiusPx}
          theme={theme}
          flipStyle={prefs.flipStyle}
          topLeftLabel={topLeftHour}
          bottomRightLabel={parts.meridiem ?? undefined}
          metaFontPx={metaFontPx}
          bottomRightFontPx={Math.max(7.5, Math.round(metaFontPx * 0.92))}
          centerTopMeta={isCalibrated1x1}
          onFlip={handleFlipSound}
        />

        <FlipCard
          value={parts.mm}
          widthPx={mainW}
          heightPx={mainH}
          fontPx={digitFontPx}
          radiusPx={effRadiusPx}
          theme={theme}
          flipStyle={prefs.flipStyle}
          topRightLabel={topRightMinute}
          bottomRightLabel={bottomRightMinute}
          metaFontPx={metaFontPx}
          bottomRightFontPx={inlineSecFontPx}
          centerTopMeta={isCalibrated1x1}
          onFlip={handleFlipSound}
        />

        {showSeparateSeconds && (
          <FlipCard
            value={parts.ss}
            widthPx={secW}
            heightPx={secH}
            fontPx={secFontPx}
            radiusPx={secRadiusPx}
            theme={theme}
            flipStyle={prefs.flipStyle}
            metaFontPx={metaFontPx}
            bottomRightFontPx={inlineSecFontPx}
            onFlip={handleFlipSound}
          />
        )}
      </div>

      {/* Icona ingranaggio visibile SOLO in hover/focus (zero ingombro a riposo) */}
      {!editMode && (
        <button
          type="button"
          data-widget-settings-trigger="true"
          onClick={(e) => {
            e.stopPropagation();
            const rect = rootRef.current?.getBoundingClientRect() ?? null;
            if (onOpenSettings) {
              onOpenSettings(rect);
            } else {
              setFallbackSettingsOpen((v) => !v);
            }
          }}
          title={t("clock.settingsHeader")}
          aria-label={t("clock.settingsHeader")}
          style={{
            backgroundColor: theme.gearBg,
            color: theme.gearColor,
          }}
          className={`absolute z-30 flex items-center justify-center rounded-full opacity-0 shadow-md backdrop-blur-md transition-opacity duration-150 group-hover/clock:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wdi-accent)] cursor-pointer ${
            isCalibrated1x1
              ? "right-1 top-1 h-5 w-5"
              : "right-1.5 top-1.5 h-6 w-6"
          }`}
        >
          <svg
            className={isCalibrated1x1 ? "h-3 w-3" : "h-3.5 w-3.5"}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      )}

      {/* Fallback locale se montato fuori da ModularPanelGrid */}
      {!onOpenSettings && fallbackSettingsOpen && (
        <ClockSettingsOverlay
          prefs={prefs}
          colSpan={colSpan}
          rowSpan={rowSpan}
          anchorRect={rootRef.current?.getBoundingClientRect() ?? null}
          panelRect={rootRef.current?.getBoundingClientRect() ?? null}
          onUpdatePrefs={updateLocalPrefs}
          onClose={() => setFallbackSettingsOpen(false)}
        />
      )}
    </div>
  );
};
