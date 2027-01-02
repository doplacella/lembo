import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { motion } from "motion/react";
import type { PluginConfig, PluginId } from "../../types/plugins";
import type { getContentMotionProps } from "../../utils/motionPresets";
import { translatePluginLabel, useI18n } from "../../i18n";
import { PluginIcon } from "../PluginIcon";

interface IslandOverflowDrawerProps {
  overflowBarPlugins: PluginConfig[];
  contentMotion: ReturnType<typeof getContentMotionProps>;
  setExpandedInnerEl: (el: HTMLDivElement | null) => void;
  hideTopDivider?: boolean;
  uniformHeightPx?: number | null;
  onSelectPlugin: (pluginId: PluginId) => void;
  iconData: Omit<React.ComponentProps<typeof PluginIcon>, "id" | "isHighlighted">;
}

export const IslandOverflowDrawer: React.FC<IslandOverflowDrawerProps> = ({
  overflowBarPlugins,
  contentMotion,
  setExpandedInnerEl,
  hideTopDivider = false,
  uniformHeightPx = null,
  onSelectPlugin,
  iconData,
}) => {
  const { t } = useI18n();
  const hasUniformHeight = uniformHeightPx !== null && uniformHeightPx > 0;
  return (
    <motion.div
      key="wdi-overflow-drawer"
      ref={setExpandedInnerEl}
      initial={contentMotion.initial}
      animate={contentMotion.animate}
      transition={contentMotion.transition}
      style={hasUniformHeight ? { height: `${uniformHeightPx}px` } : undefined}
      className={
        hasUniformHeight
          ? "flex w-full flex-col overflow-y-auto overflow-x-hidden px-3.5 pb-3 pt-1"
          : "px-3.5 pb-3 pt-1"
      }
    >
      <div className={hasUniformHeight ? "my-auto w-full shrink-0" : "w-full"}>
        {!hideTopDivider && <EtchedDivider className="mb-2" />}
        <div className="grid grid-cols-4 gap-1.5">
        {overflowBarPlugins.map((plugin) => (
          <button
            key={plugin.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPlugin(plugin.id);
            }}
            className="group flex flex-col items-center justify-center gap-1 rounded-xl border border-black/8 bg-black/3 px-1.5 py-2 text-center transition hover:bg-black/8 dark:border-white/10 dark:bg-white/4 dark:hover:bg-white/10 cursor-pointer"
          >
            <PluginIcon id={plugin.id} isHighlighted={false} {...iconData} />
            <span className="line-clamp-1 w-full text-[8.5px] font-semibold leading-tight opacity-85">
              {translatePluginLabel(plugin.id, plugin.label, t)}
            </span>
          </button>
        ))}
        </div>
      </div>
    </motion.div>
  );
};
