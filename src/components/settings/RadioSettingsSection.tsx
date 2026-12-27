import React from "react";
import { WebRadioSettingsCard } from "../WebRadioSettingsCard";
import type { SettingsSectionsContext } from "./context";

export const RadioSettingsSection: React.FC<{
  ctx: SettingsSectionsContext;
}> = ({ ctx }) => {
  if (ctx.activeSection !== "radio") return null;

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-lg font-bold">Web Radio</h1>
        <p className="text-xs opacity-65">
          Stazioni, stream (MP3/AAC/OGG/HLS) e icone TVITALIA.
        </p>
      </div>

      <WebRadioSettingsCard />
    </div>
  );
};
