import React from "react";
import { useI18n } from "../../../../i18n";
import type {
  QuickActionTileId,
  QuickActionsPayload,
  QuickActionsPreferences,
} from "../../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_QUICKTOGGLES_CARD_PREFS,
  type QuickTogglesCardPrefs,
} from "../../utility/utilityCardTypes";

function renderQuickToggleIcon(
  id: string,
  isDarkTheme: boolean,
  sizeCls: string
): React.ReactNode {
  const common = {
    className: `${sizeCls} shrink-0`,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    viewBox: "0 0 24 24",
  };
  switch (id) {
    case "wifi":
      return (
        <svg {...common}>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "bluetooth":
      return (
        <svg {...common}>
          <path d="m7 7 10 10-5 5V2l5 5L7 17" />
        </svg>
      );
    case "airplane":
      return (
        <svg {...common}>
          <path d="M17.8 19.2 16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2 3 8l6 3-3 3H4l-1 1 3 2 2 3 1-1v-2l3-3 3 6z" />
        </svg>
      );
    case "display_off":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case "recycle":
      return (
        <svg {...common}>
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
        </svg>
      );
    case "sleep":
      return (
        <svg {...common}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case "restart":
      return (
        <svg {...common}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      );
    case "settings_sound":
      return (
        <svg {...common}>
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        </svg>
      );
    case "settings_focus":
      return (
        <svg {...common}>
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          <path d="M6.3 6.3A6 6 0 0 1 18 8c0 7 3 9 3 9H3s3-2 3-9" />
          <line x1="2" x2="22" y1="2" y2="22" />
        </svg>
      );
    case "reading_mode":
      return (
        <svg {...common}>
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22Z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2Z" />
        </svg>
      );
    case "theme_toggle":
      return isDarkTheme ? (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg {...common}>
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      );
    case "terminal":
    default:
      return (
        <svg {...common}>
          <path d="m4 17 6-6-6-6M12 19h8" />
        </svg>
      );
  }
}

export const QuickTogglesModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  quickActions: QuickActionsPayload | null;
  quickActionsPrefs?: QuickActionsPreferences;
  cardPrefs?: QuickTogglesCardPrefs;
  effectiveTheme?: "light" | "dark";
  readingMode?: boolean;
  actionError?: string | null;
  busyAction?: string | null;
  onRefreshQuickActions?: () => void;
  editMode?: boolean;
  onToggleWifi: () => void;
  onToggleBluetooth: () => void;
  onToggleAirplaneMode: () => void;
  onToggleReadingMode?: () => void;
  onToggleTheme?: () => void;
  onEmptyRecycleBin?: () => void;
  onRunSystemAction: (action: string) => void;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  quickActions,
  quickActionsPrefs,
  cardPrefs = DEFAULT_QUICKTOGGLES_CARD_PREFS,
  effectiveTheme = "dark",
  readingMode = false,
  actionError = null,
  busyAction = null,
  onRefreshQuickActions,
  editMode = false,
  onToggleWifi,
  onToggleBluetooth,
  onToggleAirplaneMode,
  onToggleReadingMode,
  onToggleTheme,
  onEmptyRecycleBin,
  onRunSystemAction,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const refreshRef = React.useRef(onRefreshQuickActions);
  refreshRef.current = onRefreshQuickActions;
  const [confirmBin, setConfirmBin] = React.useState<boolean>(false);
  const isDarkTheme = effectiveTheme === "dark";

  // Aggiorna sempre lo stato radio reale al mount del widget nel pannello modulare
  React.useEffect(() => {
    refreshRef.current?.();
  }, []);

  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("quickTogglesPopover.title")}
      hoverGroupClass="group-hover/qtoggles:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  const enabledIds: readonly QuickActionTileId[] =
    quickActionsPrefs?.enabledActions ?? ["wifi", "bluetooth", "airplane"];

  type SwitchSpec = {
    id: string;
    label: string;
    active: boolean;
    disabled: boolean;
    onClick: () => void;
  };

  const buildTile = (id: QuickActionTileId): SwitchSpec => {
    switch (id) {
      case "wifi": {
        const unavailable = quickActions?.wifiAvailable === false;
        const baseLabel = t("quickTogglesPopover.tileWifi");
        return {
          id,
          label:
            actionError && busyAction === null && unavailable
              ? `${baseLabel} · ${actionError}`
              : unavailable
              ? `${baseLabel} · ${t("quickactions.missing")}`
              : baseLabel,
          active: Boolean(quickActions?.wifiEnabled),
          disabled: busyAction === "wifi",
          onClick: () => {
            if (unavailable) refreshRef.current?.();
            onToggleWifi();
          },
        };
      }
      case "bluetooth": {
        const unavailable = quickActions?.bluetoothAvailable === false;
        const baseLabel = t("quickTogglesPopover.tileBt");
        return {
          id,
          label:
            actionError && busyAction === null && unavailable
              ? `${baseLabel} · ${actionError}`
              : unavailable
              ? `${baseLabel} · ${t("quickactions.missing")}`
              : baseLabel,
          active: Boolean(quickActions?.bluetoothEnabled),
          disabled: busyAction === "bluetooth",
          onClick: () => {
            if (unavailable) refreshRef.current?.();
            onToggleBluetooth();
          },
        };
      }
      case "airplane":
        return {
          id,
          label: t("modGrid.airplaneShort"),
          active: Boolean(quickActions?.airplaneModeActive),
          disabled: busyAction === "airplane",
          onClick: onToggleAirplaneMode,
        };
      case "display_off":
        return {
          id,
          label: t("quickTogglesPopover.tileDisplayOff"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("display_off"),
        };
      case "lock":
        return {
          id,
          label: t("quickTogglesPopover.tileLock"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("lock"),
        };
      case "recycle":
        return {
          id,
          label: confirmBin
            ? t("quickactions.confirmBtn")
            : `${t("quickTogglesPopover.tileRecycle")} (${quickActions?.recycleBinItems ?? 0})`,
          active: confirmBin,
          disabled: !onEmptyRecycleBin || (quickActions?.recycleBinItems ?? 0) === 0,
          onClick: () => {
            if (!confirmBin) {
              setConfirmBin(true);
              return;
            }
            setConfirmBin(false);
            onEmptyRecycleBin?.();
          },
        };
      case "sleep":
        return {
          id,
          label: t("quickTogglesPopover.tileSleep"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("sleep"),
        };
      case "restart":
        return {
          id,
          label: t("quickTogglesPopover.tileRestart"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("restart"),
        };
      case "settings_sound":
        return {
          id,
          label: t("quickTogglesPopover.tileSound"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_sound"),
        };
      case "settings_focus":
        return {
          id,
          label: t("quickTogglesPopover.tileFocus"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("settings_focus"),
        };
      case "terminal":
        return {
          id,
          label: t("modGrid.terminalShort"),
          active: false,
          disabled: false,
          onClick: () => onRunSystemAction("terminal"),
        };
    }
  };

  const pinnedExtras: SwitchSpec[] = [];
  if (cardPrefs.showReadingModeToggle) {
    pinnedExtras.push({
      id: "reading_mode",
      label: t("quickTogglesPopover.tileReadingMode"),
      active: readingMode,
      disabled: !onToggleReadingMode,
      onClick: () => onToggleReadingMode?.(),
    });
  }
  if (cardPrefs.showThemeToggle) {
    pinnedExtras.push({
      id: "theme_toggle",
      label: isDarkTheme
        ? t("quickTogglesPopover.themeToLight")
        : t("quickTogglesPopover.themeToDark"),
      active: !isDarkTheme,
      disabled: !onToggleTheme,
      onClick: () => onToggleTheme?.(),
    });
  }
  const trailingExtras: SwitchSpec[] = [];
  if (cardPrefs.showTerminalShortcut && !enabledIds.includes("terminal")) {
    trailingExtras.push({
      id: "terminal",
      label: t("modGrid.terminalShort"),
      active: false,
      disabled: false,
      onClick: () => onRunSystemAction("terminal"),
    });
  }

  // Su 1x1 (4 slot) Terminale resta in coda così Wi-Fi e Bluetooth non vengono scalzati
  const maxSwitches = colSpan === 1 ? 4 : 6;
  const baseLimit = Math.max(0, maxSwitches - pinnedExtras.length);
  const switches = [
    ...enabledIds.slice(0, baseLimit).map(buildTile),
    ...pinnedExtras,
    ...trailingExtras,
  ].slice(0, maxSwitches);

  const isCompact = colSpan === 1;
  const trackWCls = isCompact ? "w-[18px]" : "w-[26px]";
  const knobCls = isCompact ? "h-[14px] w-[14px]" : "h-[20px] w-[20px]";
  const knobOffY = isCompact ? "bottom-[2px]" : "bottom-[3px]";
  const knobOnY = isCompact ? "top-[2px]" : "top-[3px]";
  const iconCls = isCompact ? "h-2.5 w-2.5" : "h-3 w-3";
  const gapCls = isCompact ? "gap-1" : "gap-1.5";

  return (
    <div
      ref={rootRef}
      title={actionError ?? undefined}
      className={`group/qtoggles relative flex h-full min-h-0 w-full items-center justify-center p-1.5 ${
        actionError ? "ring-1 ring-inset ring-rose-500/45 rounded-2xl" : ""
      }`}
    >
      {gear}
      <div className={`flex h-full w-full items-center justify-center ${gapCls}`}>
        {switches.map((sw) => (
          <button
            key={sw.id}
            type="button"
            disabled={sw.disabled}
            aria-pressed={sw.active}
            title={sw.label}
            aria-label={sw.label}
            onClick={sw.onClick}
            className={`relative flex h-full ${trackWCls} shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--wdi-accent)] ${
              sw.active
                ? "bg-zinc-900 shadow-sm dark:bg-[#f1f5f9]"
                : "bg-black/10 hover:bg-black/16 dark:bg-[#2b2e33] dark:hover:bg-[#34383e]"
            }`}
          >
            <span
              className={`absolute left-1/2 flex ${knobCls} -translate-x-1/2 items-center justify-center rounded-full transition-all duration-200 ${
                sw.active
                  ? `${knobOnY} bg-white text-zinc-950 dark:bg-zinc-950 dark:text-white`
                  : `${knobOffY} bg-zinc-700/85 text-white dark:bg-white/22 dark:text-white`
              }`}
            >
              {renderQuickToggleIcon(sw.id, isDarkTheme, iconCls)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
