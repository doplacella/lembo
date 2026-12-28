import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { SettingsSectionsContext } from "../context";

{/* 8. WIDGET UNIFICATO: APPUNTI & AREA DI APPOGGIO FILE */}
export const ClipboardDropShelfSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    clipboard,
    clipboardPrefs,
    updateClipboardPrefs,
    setClipboardTracking,
    setClipboardSaveImages,
    setClipboardMaxItems,
    dropShelf,
    dropShelfPrefs,
    updateDropShelfPrefs,
    clearDropShelf,
  } = ctx;

  if (activeSection !== "clipboard" || !selectedPluginObj) return null;

  return (
    <div className="w-full space-y-5">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          {t("settings.clipboard.historyHeading")}
        </h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.trackTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.clipboard.trackDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setClipboardTracking(!clipboard.trackingEnabled)
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={clipboard.trackingEnabled} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.imagesTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.clipboard.imagesDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setClipboardSaveImages(!(clipboard.saveImages ?? true))
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={clipboard.saveImages ?? true} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.autoPasteTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.clipboard.autoPasteDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateClipboardPrefs({
                autoPasteOnClick: !clipboardPrefs.autoPasteOnClick,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={clipboardPrefs.autoPasteOnClick} />
          </button>
        </div>

        <EtchedDivider />
        <div className="pt-3">
          <div className="mb-2 text-xs font-semibold">
            {t("settings.clipboard.maxItemsTitle")}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[10, 20, 30, 50].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setClipboardMaxItems(count)}
                className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                  clipboard.maxItems === count
                    ? "wdi-accent-solid shadow-sm"
                    : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                }`}
              >
                {t("settings.clipboard.itemsCount", { count })}
              </button>
            ))}
          </div>
        </div>

        <EtchedDivider />
        <div className="pt-3">
          <div className="text-xs font-semibold">
            {t("settings.clipboard.sensitiveTitle")}
          </div>
          <div className="mb-2 text-[11px] opacity-60">
            {t("settings.clipboard.sensitiveDesc")}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { value: 0, label: "Off" },
                { value: 2, label: "2 min" },
                { value: 5, label: "5 min" },
                { value: 15, label: "15 min" },
              ] as const
            ).map((opt) => {
              const active = (clipboardPrefs.autoClearSensitiveMinutes ?? 0) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    updateClipboardPrefs({ autoClearSensitiveMinutes: opt.value })
                  }
                  className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "wdi-accent-solid shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
          {t("settings.clipboard.shelfHeading")}
        </h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.autoOpenTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.clipboard.autoOpenDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateDropShelfPrefs({
                autoOpenOnDrag: !dropShelfPrefs.autoOpenOnDrag,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={dropShelfPrefs.autoOpenOnDrag} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.clearExitTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.clipboard.clearExitDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateDropShelfPrefs({
                clearOnExit: !dropShelfPrefs.clearOnExit,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={Boolean(dropShelfPrefs.clearOnExit)} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.clipboard.stagedTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {dropShelf.items.length === 0
                ? t("settings.clipboard.shelfEmpty")
                : t("settings.clipboard.shelfStats", { count: dropShelf.items.length, size: dropShelf.totalSizeLabel })}
            </div>
          </div>
          {dropShelf.items.length > 0 && (
            <button
              type="button"
              onClick={clearDropShelf}
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400 cursor-pointer"
            >
              {t("settings.clipboard.emptyShelfBtn")}
            </button>
          )}
        </div>
      </section>

    </div>
  );
};
