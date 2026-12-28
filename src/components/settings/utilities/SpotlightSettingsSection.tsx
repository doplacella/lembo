import React from "react";
import { useI18n } from "../../../i18n";
import type { SettingsSectionsContext } from "../context";

{/* 13C. WIDGET: RICERCA SPOTLIGHT */}
export const SpotlightSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    settings,
  } = ctx;

  if (activeSection !== "spotlight" || !selectedPluginObj) return null;

  return (
    <div className="w-full space-y-5">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.spotlight.hotkeyTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.spotlight.hotkeyDesc")}
            </div>
          </div>
          <kbd className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 font-mono text-xs font-bold dark:border-zinc-700 dark:bg-zinc-800">
            {settings.hotkeyBindings?.spotlight ?? "Alt+Space"}
          </kbd>
        </div>
      </section>
    </div>
  );
};
