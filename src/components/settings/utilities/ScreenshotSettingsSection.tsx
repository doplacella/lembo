import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import type { SettingsSectionsContext } from "../context";

{/* 7. WIDGET: SCREENSHOT */}
export const ScreenshotSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    screenshots,
    screenshotPrefs,
    updateScreenshotPrefs,
    folderError,
    folderDraft,
    setFolderDraft,
    setCustomFolder,
    captureNow,
    openScreenshotsFolder,
  } = ctx;

  if (activeSection !== "screenshot" || !selectedPluginObj) return null;

  return (
    <div className="w-full space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">{t("plugins.screenshot")}</h1>
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("settings.screenshot.folderHeading")}
            </h2>
            <p className="truncate text-[11px] font-mono opacity-65 mt-0.5">
              {screenshots.folderPath || t("settings.screenshot.detecting")}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={captureNow}
              className="rounded-xl wdi-accent-solid px-3 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              {t("settings.screenshot.captureNow")}
            </button>
            <button
              type="button"
              onClick={openScreenshotsFolder}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
            >
              {t("settings.drive.openFolder")}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setCustomFolder(folderDraft.trim() || null);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={folderDraft}
            onChange={(e) => setFolderDraft(e.target.value)}
            placeholder={t("settings.screenshot.customPlaceholder")}
            className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs outline-none wdi-accent-border-focus dark:border-zinc-700 dark:bg-zinc-950"
          />
          <button
            type="submit"
            className="shrink-0 rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            {t("settings.screenshot.applyBtn")}
          </button>
          <button
            type="button"
            onClick={() => {
              setFolderDraft("");
              setCustomFolder(null);
            }}
            className="shrink-0 rounded-xl border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
          >
            Auto
          </button>
        </form>

        {folderError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-600 dark:text-rose-300">
            {folderError}
          </div>
        )}

        <EtchedDivider />
        <div className="grid grid-cols-1 gap-4 pt-3 md:grid-cols-2">
          <div>
            <div className="mb-1.5 text-xs font-semibold">
              {t("settings.screenshot.maxItemsTitle")}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[5, 8, 12].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() =>
                    updateScreenshotPrefs({ maxItems: count })
                  }
                  className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                    screenshotPrefs.maxItems === count
                      ? "wdi-accent-solid shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {t("settings.screenshot.lastCount", { count })}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold">
              {t("settings.screenshot.coverActionTitle")}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "copy", label: t("settings.screenshot.actionCopy") },
                  { id: "open", label: t("settings.screenshot.actionOpen") },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    updateScreenshotPrefs({ defaultCoverAction: opt.id })
                  }
                  className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                    screenshotPrefs.defaultCoverAction === opt.id
                      ? "wdi-accent-solid shadow-sm"
                      : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};
