import React from "react";
import { invoke } from "@tauri-apps/api/core";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import type { SettingsSectionsContext } from "../context";
import {
  GITHUB_ISSUES_NEW_URL,
  STORE_PUBLIC_URL,
  STORE_REVIEW_URI,
  SUPPORT_EMAIL,
} from "../../../utils/supportCore";

export const SupportSettingsSection: React.FC<{
  ctx: SettingsSectionsContext;
}> = ({ ctx }) => {
  const { t } = useI18n();
  const { activeSection, selectedPluginObj, handleSelectSection } = ctx;
  if (activeSection !== "support" || !selectedPluginObj) return null;

  const openSupport = (uri: string, fallback?: string) => {
    invoke("open_support_uri", { uri }).catch(() => {
      if (fallback) {
        invoke("open_support_uri", { uri: fallback }).catch(() => {});
      }
    });
  };

  return (
    <div className="w-full space-y-5">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold">{t("settings.support.guideTitle")}</div>
            <div className="text-[11px] opacity-60">
              {t("settings.support.guideDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelectSection("guide")}
            className="wdi-accent-chip wdi-accent-chip-hover rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            {t("settings.about.openGuide")}
          </button>
        </div>

        <EtchedDivider />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-xs font-semibold">Microsoft Store</div>
            <div className="text-[11px] opacity-60">
              {t("settings.support.storeDesc")}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openSupport(STORE_PUBLIC_URL)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 cursor-pointer"
            >
              {t("settings.support.storePageBtn")}
            </button>
            <button
              type="button"
              onClick={() => openSupport(STORE_REVIEW_URI, STORE_PUBLIC_URL)}
              className="wdi-accent-solid rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              {t("settings.support.reviewBtn")}
            </button>
          </div>
        </div>

        <EtchedDivider />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            <div className="text-xs font-semibold">{t("settings.support.directTitle")}</div>
            <div className="text-[11px] opacity-60">{SUPPORT_EMAIL}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openSupport(`mailto:${SUPPORT_EMAIL}`)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 cursor-pointer"
            >
              {t("settings.support.emailBtn")}
            </button>
            <button
              type="button"
              onClick={() => openSupport(GITHUB_ISSUES_NEW_URL)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 cursor-pointer"
            >
              {t("settings.support.githubBtn")}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
