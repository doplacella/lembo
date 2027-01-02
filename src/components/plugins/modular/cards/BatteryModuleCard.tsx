import React from "react";
import { useI18n } from "../../../../i18n";
import type {
  BatteryPayload,
  BatteryPreferences,
  BluetoothBatteryDevice,
} from "../../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_BATTERY_CARD_PREFS,
  type BatteryCardPrefs,
} from "../../utility/utilityCardTypes";

function formatRemaining(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return "--";
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export const BatteryModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  battery: BatteryPayload | null;
  btDevices: BluetoothBatteryDevice[];
  batteryPrefs?: BatteryPreferences;
  cardPrefs?: BatteryCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  battery,
  btDevices,
  batteryPrefs,
  cardPrefs = DEFAULT_BATTERY_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("batteryPopover.title")}
      hoverGroupClass="group-hover/battery:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!battery) {
    return (
      <div
        ref={rootRef}
        className={`group/battery relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        --%
      </div>
    );
  }

  const lowThresh = batteryPrefs?.lowBatteryThreshold ?? 20;
  const pct = Math.max(0, Math.min(100, Math.round(battery.percent)));
  const fillColor =
    pct <= lowThresh
      ? "bg-rose-500"
      : battery.isCharging || battery.isPluggedIn
      ? "bg-emerald-500"
      : battery.batterySaverActive
      ? "bg-amber-500"
      : "wdi-accent-bg";
  const statusLabel = battery.hasBattery
    ? battery.isCharging
      ? t("battery.charging")
      : battery.isPluggedIn
      ? t("battery.pluggedIn")
      : t("battery.onBattery")
    : t("battery.acPower");

  if (colSpan === 1 && rowSpan === 1) {
    return (
      <div
        ref={rootRef}
        className={`group/battery relative flex h-full min-h-0 w-full flex-col justify-between ${padCls}`}
      >
        {gear}
        <div className="flex items-center justify-between gap-1 pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span className="truncate">{t("modGrid.batteryShort")}</span>
          {battery.isCharging && <span className="text-emerald-500">⚡</span>}
        </div>
        <div className="text-center text-[20px] font-extrabold leading-none tabular-nums">
          {battery.hasBattery ? `${pct}%` : "CA"}
        </div>
        <div className="space-y-1">
          {cardPrefs.showRemaining && battery.hasBattery && battery.remainingMinutes !== null && (
            <div className="truncate text-center text-[8px] font-semibold opacity-55 tabular-nums">
              {formatRemaining(battery.remainingMinutes)}
            </div>
          )}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
            <div
              style={{ width: `${battery.hasBattery ? pct : 100}%` }}
              className={`h-full rounded-full ${fillColor}`}
            />
          </div>
        </div>
      </div>
    );
  }

  const topBt = cardPrefs.showBtDevices
    ? btDevices.slice(0, rowSpan >= 2 ? 3 : 2)
    : [];
  return (
    <div
      ref={rootRef}
      className={`group/battery relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between gap-2 pr-4">
        <div className="min-w-0">
          <div className="truncate text-[10px] font-bold opacity-65">{statusLabel}</div>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[20px] font-extrabold leading-none">
              {battery.hasBattery ? `${pct}%` : "CA"}
            </span>
            {cardPrefs.showRemaining &&
              battery.hasBattery &&
              battery.remainingMinutes !== null && (
                <span className="text-[10px] font-semibold opacity-60">
                  {formatRemaining(battery.remainingMinutes)}
                </span>
              )}
          </div>
        </div>
        {cardPrefs.showProfileBadge && (
          <span className="shrink-0 rounded-full bg-black/6 px-2 py-0.5 text-[9px] font-bold opacity-75 dark:bg-white/10">
            {battery.powerProfileLabel}
          </span>
        )}
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
        <div
          style={{ width: `${battery.hasBattery ? pct : 100}%` }}
          className={`h-full rounded-full ${fillColor}`}
        />
      </div>

      {topBt.length > 0 && rowSpan >= 2 && (
        <div className="space-y-1">
          {topBt.map((dev) => (
            <div
              key={dev.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-black/4 px-2 py-1 text-[9.5px] dark:bg-white/5"
            >
              <span className="truncate font-semibold opacity-80">{dev.name}</span>
              <span className="shrink-0 font-bold tabular-nums">{dev.percent}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
