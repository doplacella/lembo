import React from "react";
import { useI18n } from "../../i18n";
import { WebRadioSettingsCard } from "../WebRadioSettingsCard";
import type { SettingsSectionsContext } from "./context";

export const RadioSettingsSection: React.FC<{
  ctx: SettingsSectionsContext;
}> = ({ ctx }) => {
  const { t } = useI18n();
  if (ctx.activeSection !== "radio") return null;

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-xs opacity-65">
          {t("settings.radio.subtitle")}
        </p>
      </div>

      <WebRadioSettingsCard />
    </div>
  );
};
