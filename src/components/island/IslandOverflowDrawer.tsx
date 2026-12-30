import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { motion } from "motion/react";
import type { PluginConfig, PluginId, PluginPlacement } from "../../types/plugins";
import type { getContentMotionProps } from "../../utils/motionPresets";
import { translatePluginLabel, useI18n } from "../../i18n";
import { PluginIcon } from "../PluginIcon";

interface IslandOverflowDrawerProps {
  overflowBarPlugins: PluginConfig[];
  contentMotion: ReturnType<typeof getContentMotionProps>;
  setExpandedInnerEl: (el: HTMLDivElement | null) => void;
  onSelectPlugin: (pluginId: PluginId) => void;
  iconData: Omit<React.ComponentProps<typeof PluginIcon>, "id" | "isHighlighted">;
  draggingPluginId?: PluginId | null;
  dragSource?: PluginPlacement | null;
  menuDropTargetId?: PluginId | null;
  isDropZoneActive?: boolean;
  registerDrawerEl?: (el: HTMLDivElement | null) => void;
  registerMenuTile?: (id: PluginId, el: HTMLButtonElement | null) => void;
  onBeginTilePointerDown?: (id: PluginId, clientX: number, clientY: number) => void;
  consumeSuppressedClick?: () => boolean;
}

export const IslandOverflowDrawer: React.FC<IslandOverflowDrawerProps> = ({
  overflowBarPlugins,
  contentMotion,
  setExpandedInnerEl,
  onSelectPlugin,
  iconData,
  draggingPluginId = null,
  dragSource = null,
  menuDropTargetId = null,
  isDropZoneActive = false,
  registerDrawerEl,
  registerMenuTile,
  onBeginTilePointerDown,
  consumeSuppressedClick,
}) => {
  const { t } = useI18n();
  const showEmptyDropTarget = overflowBarPlugins.length === 0;

  return (
    <motion.div
      key="wdi-overflow-drawer"
      ref={(el) => {
        setExpandedInnerEl(el);
        registerDrawerEl?.(el);
      }}
      initial={contentMotion.initial}
      animate={contentMotion.animate}
      transition={contentMotion.transition}
      className="px-3.5 pb-3 pt-1"
    >
      <EtchedDivider className="mb-2" />

      {showEmptyDropTarget ? (
        <div
          className={`flex h-16 items-center justify-center rounded-xl border border-dashed px-3 text-center text-[10.5px] font-semibold transition ${
            isDropZoneActive
              ? "wdi-accent-border-strong wdi-accent-soft wdi-accent-text"
              : "border-black/15 bg-black/3 opacity-70 dark:border-white/15 dark:bg-white/4"
          }`}
        >
          {t("bar.dropHereToMenu")}
        </div>
      ) : (
        <div className="space-y-1.5">
          <div
            className={`grid grid-cols-4 gap-1.5 rounded-xl transition ${
              isDropZoneActive && dragSource === "bar"
                ? "bg-black/4 p-1 ring-1 ring-dashed ring-[var(--wdi-accent)] dark:bg-white/5"
                : ""
            }`}
          >
            {overflowBarPlugins.map((plugin) => {
              const isDragged = draggingPluginId === plugin.id;
              const isDropTarget = menuDropTargetId === plugin.id;
              const label = translatePluginLabel(plugin.id, plugin.label, t);
              return (
                <button
                  key={plugin.id}
                  ref={(el) => registerMenuTile?.(plugin.id, el)}
                  type="button"
                  title={t("bar.drawerTileTitle", { label })}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || !onBeginTilePointerDown) return;
                    onBeginTilePointerDown(plugin.id, e.clientX, e.clientY);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (consumeSuppressedClick?.()) {
                      return;
                    }
                    onSelectPlugin(plugin.id);
                  }}
                  className={`group flex touch-none select-none flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center transition cursor-pointer ${
                    isDragged
                      ? "scale-95 border-dashed border-[var(--wdi-accent)] opacity-45"
                      : isDropTarget
                      ? "wdi-accent-border-strong wdi-accent-soft scale-[1.03] ring-1 ring-[var(--wdi-accent)]"
                      : "border-black/8 bg-black/3 hover:bg-black/8 dark:border-white/10 dark:bg-white/4 dark:hover:bg-white/10"
                  }`}
                >
                  <PluginIcon id={plugin.id} isHighlighted={false} {...iconData} />
                  <span className="line-clamp-1 w-full text-[8.5px] font-semibold leading-tight opacity-85">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="text-center text-[9.5px] font-medium opacity-50">
            {t("bar.drawerDragHint")}
          </div>
        </div>
      )}
    </motion.div>
  );
};
