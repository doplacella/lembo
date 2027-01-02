import React from "react";
import { useI18n } from "../../../../i18n";
import type {
  SysMonPayload,
  SysMonPreferences,
} from "../../../../types/plugins";
import {
  CardGearButton,
  DEFAULT_SYSMON_CARD_PREFS,
  type SysMonCardPrefs,
} from "../../utility/utilityCardTypes";

export const SysMonModuleCard: React.FC<{
  colSpan: number;
  rowSpan: number;
  sysmon: SysMonPayload | null;
  sysMonPrefs?: SysMonPreferences;
  cardPrefs?: SysMonCardPrefs;
  editMode?: boolean;
  onOpenSettings?: (anchorRect: DOMRect | null) => void;
}> = ({
  colSpan,
  rowSpan,
  sysmon,
  sysMonPrefs,
  cardPrefs = DEFAULT_SYSMON_CARD_PREFS,
  editMode = false,
  onOpenSettings,
}) => {
  const { t } = useI18n();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const padCls = colSpan === 1 || rowSpan === 1 ? "p-1.5" : "p-2";
  const gear = !editMode && onOpenSettings && (
    <CardGearButton
      title={t("sysmonPopover.title")}
      hoverGroupClass="group-hover/sysmon:opacity-100"
      onClick={() => onOpenSettings(rootRef.current?.getBoundingClientRect() ?? null)}
    />
  );

  if (!sysmon) {
    return (
      <div
        ref={rootRef}
        className={`group/sysmon relative flex h-full w-full items-center justify-center ${padCls} text-[11px] font-semibold opacity-55`}
      >
        {gear}
        CPU --%
      </div>
    );
  }

  const showCpu = sysMonPrefs?.showCpuCompact ?? true;
  const showRam = sysMonPrefs?.showRamCompact ?? true;
  const showDisk = sysMonPrefs?.showDiskSection ?? true;
  const warnAt = cardPrefs.warnThresholdPct;
  const cpu = Math.round(sysmon.cpuPercent);
  const ram = Math.round(sysmon.ramPercent);
  const primaryDisk = sysmon.disks[0] ?? null;

  if (colSpan === 1 && rowSpan === 1) {
    const heroVal = showCpu ? cpu : ram;
    const heroLabel = showCpu ? "CPU" : "RAM";
    return (
      <div
        ref={rootRef}
        className={`group/sysmon relative flex h-full min-h-0 w-full flex-col justify-between ${padCls}`}
      >
        {gear}
        <div className="flex items-center justify-between pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
          <span>{heroLabel}</span>
          {showCpu && showRam && (
            <span className="tabular-nums opacity-85">RAM {ram}%</span>
          )}
        </div>
        <div className="text-center text-[20px] font-extrabold leading-none tabular-nums">
          {heroVal}%
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
          <div
            style={{ width: `${Math.min(100, heroVal)}%` }}
            className={`h-full rounded-full ${heroVal >= warnAt ? "bg-rose-500" : "wdi-accent-bg"}`}
          />
        </div>
      </div>
    );
  }

  const bars = [
    ...(showCpu ? [{ label: "CPU", value: cpu, detail: `${cpu}%` }] : []),
    ...(showRam
      ? [
          {
            label: "RAM",
            value: ram,
            detail: `${sysmon.ramUsedGb.toFixed(1)}/${sysmon.ramTotalGb.toFixed(0)} GB`,
          },
        ]
      : []),
    ...(showDisk && primaryDisk && rowSpan >= 2
      ? [
          {
            label: primaryDisk.drive,
            value: Math.round(primaryDisk.percent),
            detail: `${Math.round(primaryDisk.freeGb)} GB`,
          },
        ]
      : []),
  ];

  return (
    <div
      ref={rootRef}
      className={`group/sysmon relative flex h-full min-h-0 w-full flex-col justify-between gap-1.5 ${padCls}`}
    >
      {gear}
      <div className="flex items-center justify-between pr-4 text-[9.5px] font-bold uppercase tracking-wider opacity-60">
        <span>{t("modGrid.sysmonTitle")}</span>
        <span className="tabular-nums">
          {cpu}% · {ram}%
        </span>
      </div>

      <div className="space-y-1.5">
        {bars.map((b) => (
          <div key={b.label} className="space-y-0.5">
            <div className="flex items-center justify-between text-[9.5px] font-semibold tabular-nums">
              <span className="opacity-75">{b.label}</span>
              <span className="opacity-65">{b.detail}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
              <div
                style={{ width: `${Math.max(2, Math.min(100, b.value))}%` }}
                className={`h-full rounded-full ${
                  b.value >= warnAt ? "bg-rose-500" : "wdi-accent-bg"
                }`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
