import { useEffect, useRef, type RefObject } from "react";
import { useI18n } from "../../../i18n";
import type {
  BatteryPayload,
  BluetoothBatteryDevice,
  PluginId,
} from "../../../types/plugins";
import type { TelemetryTab } from "../../plugins/SystemTelemetryWidget";
import type { ActiveWorkspaceProps } from "../lemboTypes";

interface UseIslandSystemHudsParams {
  handleLanFileReceivedRef: RefObject<(fileName: string) => void>;
  volumeHudSuppressedRef: ActiveWorkspaceProps["volumeHudSuppressedRef"];
  collapsingHudSuppressedRef: ActiveWorkspaceProps["collapsingHudSuppressedRef"];
  battery: BatteryPayload | null | undefined;
  btDevices: BluetoothBatteryDevice[];
  btLoaded: boolean;
  activePlugin: PluginId | null;
  telemetryTab: TelemetryTab;
  triggerSystemHud: ActiveWorkspaceProps["triggerSystemHud"];
}

export function useIslandSystemHuds({
  handleLanFileReceivedRef,
  volumeHudSuppressedRef,
  collapsingHudSuppressedRef,
  battery,
  btDevices,
  btLoaded,
  activePlugin,
  telemetryTab,
  triggerSystemHud,
}: UseIslandSystemHudsParams): void {
  const { t } = useI18n();

  handleLanFileReceivedRef.current = (fileName: string) => {
    triggerSystemHud({ kind: "lanShare", label: t("hud.lanReceived", { file: fileName }) }, 2600);
  };

  // Mantiene sincronizzati i flag di soppressione HUD letti dal componente radice
  useEffect(() => {
    return () => {
      volumeHudSuppressedRef.current = false;
      collapsingHudSuppressedRef.current = false;
    };
  }, [volumeHudSuppressedRef, collapsingHudSuppressedRef]);

  // HUD luminosità e collegamento/scollegamento alimentazione elettrica
  const prevBatteryHudRef = useRef<{
    brightness: number | null;
    plugged: boolean;
  } | null>(null);
  useEffect(() => {
    if (!battery) return;
    const plugged = Boolean(battery.isPluggedIn || battery.isCharging);
    const bright =
      typeof battery.brightnessPercent === "number" &&
      Number.isFinite(battery.brightnessPercent)
        ? Math.round(battery.brightnessPercent)
        : null;
    const prev = prevBatteryHudRef.current;
    prevBatteryHudRef.current = { brightness: bright, plugged };
    if (!prev) return;
    if (activePlugin === "sysmon" && telemetryTab === "battery") return;

    if (battery.hasBattery && prev.plugged !== plugged) {
      triggerSystemHud(
        {
          kind: "power",
          label: plugged ? t("hud.powerAc") : t("hud.powerBattery"),
          valuePercent: battery.percent,
          active: plugged,
        },
        2200
      );
    } else if (bright !== null && prev.brightness !== null && prev.brightness !== bright) {
      triggerSystemHud(
        { kind: "brightness", label: t("hud.brightness"), valuePercent: bright },
        1550
      );
    }
  }, [battery, activePlugin, telemetryTab, triggerSystemHud, t]);

  // HUD batteria periferiche Bluetooth (nuova connessione o soglia <= 20%, solo dopo il primo load)
  const prevBtMapRef = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (!btLoaded) return;
    const nextMap = new Map(btDevices.map((d) => [d.id, d.percent]));
    const prevMap = prevBtMapRef.current;
    prevBtMapRef.current = nextMap;
    if (!prevMap) return;
    if (activePlugin === "sysmon" && telemetryTab === "battery") return;

    for (const dev of btDevices) {
      const prevPct = prevMap.get(dev.id);
      if (prevPct === undefined) {
        triggerSystemHud(
          { kind: "btBattery", label: dev.name, valuePercent: dev.percent },
          2200
        );
        break;
      }
      if (prevPct > 20 && dev.percent <= 20) {
        triggerSystemHud(
          { kind: "btBattery", label: t("hud.btLow", { name: dev.name }), valuePercent: dev.percent },
          2600
        );
        break;
      }
    }
  }, [btDevices, btLoaded, activePlugin, telemetryTab, triggerSystemHud, t]);
}
