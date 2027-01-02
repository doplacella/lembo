import React from "react";
import { type TranslationKey, useI18n } from "../../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../../ui/FloatingWidgetPopover";
import type { NoteTag, NotesPreferences } from "../../../../types/plugins";
import {
  NOTES_POPOVER_POS_KEY,
  type NotesCardPrefs,
} from "../utilityCardTypes";
import type { SharedPopoverBaseProps } from "./SharedPopoverTypes";

export const NotesSettingsPopover: React.FC<
  SharedPopoverBaseProps & {
    prefs: NotesPreferences;
    cardPrefs: NotesCardPrefs;
    completedCount: number;
    onUpdatePrefs: (patch: Partial<NotesPreferences>) => void;
    onChangeCardPrefs: (patch: Partial<NotesCardPrefs>) => void;
    onClearCompleted?: () => void;
  }
> = ({
  prefs,
  cardPrefs,
  completedCount,
  anchorRect,
  panelRect,
  onUpdatePrefs,
  onChangeCardPrefs,
  onClearCompleted,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const tagOpts: readonly { id: NoteTag; labelKey: TranslationKey }[] = [
    { id: "none", labelKey: "notes.tag.none" },
    { id: "lavoro", labelKey: "notes.tag.work" },
    { id: "personale", labelKey: "notes.tag.personal" },
    { id: "urgente", labelKey: "notes.tag.urgent" },
  ];

  return (
    <FloatingWidgetPopover
      title={t("notesPopover.title")}
      storageKey={NOTES_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      forceSingleColumn
      onClose={onClose}
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("settings.focus.defaultModeTitle")}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#222224] p-1">
            {(
              [
                { v: true, labelKey: "settings.focus.modeTodoLong" },
                { v: false, labelKey: "settings.focus.modeNoteLong" },
              ] as const
            ).map((opt) => {
              const active = prefs.defaultIsTodo === opt.v;
              return (
                <button
                  key={String(opt.v)}
                  type="button"
                  onClick={() => onUpdatePrefs({ defaultIsTodo: opt.v })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`truncate rounded-lg px-1.5 py-1 text-[9.5px] font-bold leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("notesPopover.defaultTagSection")}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#222224] p-1">
            {tagOpts.map((opt) => {
              const active = cardPrefs.defaultTag === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeCardPrefs({ defaultTag: opt.id })}
                  style={active ? { backgroundColor: "var(--wdi-accent)" } : undefined}
                  className={`truncate rounded-lg px-1 py-1 text-[8.5px] font-bold leading-none transition cursor-pointer ${
                    active ? "text-white" : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showCompleted: !prefs.showCompleted })}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("settings.focus.showCompletedTitle")}</span>
            <PopoverToggleSwitch checked={prefs.showCompleted} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showTagFilter: !cardPrefs.showTagFilter })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("notesPopover.showTagFilter")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showTagFilter} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({ showTimestamps: !cardPrefs.showTimestamps })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 hover:bg-white/5 cursor-pointer"
          >
            <span>{t("notesPopover.showTimestamps")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showTimestamps} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onClearCompleted && (
            <button
              type="button"
              disabled={completedCount === 0}
              onClick={onClearCompleted}
              className="flex-1 rounded-xl bg-rose-500/15 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-35 cursor-pointer"
            >
              {t("common.clear")} ({completedCount})
            </button>
          )}
          {onOpenFullSettings && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullSettings();
              }}
              className="rounded-xl bg-white/8 px-2.5 py-1.5 text-[10px] font-semibold text-zinc-300 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              {t("weatherPopover.openFullSettings")}
            </button>
          )}
        </div>
      </div>
    </FloatingWidgetPopover>
  );
};
