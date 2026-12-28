import React, { useMemo, useState } from "react";
import { EtchedDivider } from "./ui/EtchedDivider";
import { HotkeyBindings } from "../types/plugins";
import { type TranslationKey, useI18n } from "../i18n";
import { getGuideChapters } from "../data/guideChapters";

const GUIDE_CATEGORY_KEYS: Record<string, TranslationKey> = {
  Tutte: "guide.category.all",
  Basi: "guide.category.basics",
  Widget: "guide.category.widgets",
  "Workspace & Cloud": "guide.category.workspace",
  Sistema: "guide.category.system",
};

interface GuideSectionProps {
  hotkeyBindings: HotkeyBindings;
  onNavigateSection: (section: string) => void;
}

export const GuideSection: React.FC<GuideSectionProps> = ({
  hotkeyBindings,
  onNavigateSection,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("Tutte");
  const [expandedGuideId, setExpandedGuideId] =
    useState<string>("bar-gestures");
  const { locale, t } = useI18n();
  const chapters = useMemo(() => getGuideChapters(locale), [locale]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapters.filter((ch) => {
      if (selectedCategory !== "Tutte" && ch.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q) ||
        ch.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [chapters, searchQuery, selectedCategory]);

  return (
    <div className="w-full space-y-5 pb-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold">{t("guide.title")}</h1>
        </div>
        <span className="shrink-0 rounded-full wdi-accent-chip px-2.5 py-1 text-[11px] font-bold">
          {t("guide.chaptersCount", { count: chapters.length })}
        </span>
      </div>

      {/* Card Riepilogo Scorciatoie Globali */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-2.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("guide.activeShortcuts")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection("automation")}
            style={{ color: "var(--wdi-accent)" }}
            className="text-[11px] font-semibold hover:underline cursor-pointer"
          >
            {t("guide.editKeys")}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {[
            {
              label: t("guide.shortcutSpotlight"),
              combo: hotkeyBindings.spotlight,
            },
            {
              label: t("guide.shortcutClipboard"),
              combo: hotkeyBindings.clipboard,
            },
            { label: t("guide.shortcutNotes"), combo: hotkeyBindings.notes },
            { label: t("guide.shortcutScreenshot"), combo: hotkeyBindings.screenshot },
            {
              label: t("guide.shortcutUltra"),
              combo: hotkeyBindings.ultraCompact,
            },
          ].map((hk) => (
            <div
              key={hk.label}
              className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <span className="truncate font-medium opacity-80">
                {hk.label}
              </span>
              <kbd className="shrink-0 rounded-md border border-zinc-300 bg-white px-2 py-0.5 font-mono text-[10.5px] font-bold shadow-2xs dark:border-zinc-700 dark:bg-zinc-900">
                {hk.combo}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Card Guida Interattiva all'utilizzo */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("guide.appGuideHeading")}
            </h2>
          </div>
          <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[10.5px] font-semibold dark:bg-white/10">
            {t("guide.topicsCount", { count: filteredChapters.length })}
          </span>
        </div>

        {/* Barra di ricerca e filtro categorie */}
        <div className="space-y-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("guide.searchPlaceholder")}
            className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs outline-none transition wdi-accent-border-focus focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 dark:focus:bg-zinc-900"
          />

          <div className="flex flex-wrap gap-1.5">
            {["Tutte", "Basi", "Widget", "Workspace & Cloud", "Sistema"].map(
              (cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={
                      active
                        ? { backgroundColor: "var(--wdi-accent)" }
                        : undefined
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "text-white shadow-2xs"
                        : "border border-zinc-200 bg-zinc-50 opacity-80 hover:opacity-100 dark:border-zinc-800 dark:bg-zinc-950"
                    }`}
                  >
                    {GUIDE_CATEGORY_KEYS[cat] ? t(GUIDE_CATEGORY_KEYS[cat]) : cat}
                  </button>
                );
              },
            )}
          </div>
        </div>

        {/* Elenco capitoli guida */}
        {filteredChapters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs opacity-65 dark:border-zinc-700">
            {t("guide.noResults", { query: searchQuery })}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredChapters.map((chapter) => {
              const isOpen =
                expandedGuideId === chapter.id || searchQuery.trim().length > 0;
              return (
                <div
                  key={chapter.id}
                  className="overflow-hidden rounded-xl border border-zinc-200/90 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGuideId((prev) =>
                        prev === chapter.id ? "" : chapter.id,
                      )
                    }
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-black/3 dark:hover:bg-white/3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          style={{
                            backgroundColor: "var(--wdi-accent-soft)",
                            color: "var(--wdi-accent)",
                          }}
                          className="shrink-0 rounded px-1.5 py-0.2 text-[9px] font-bold uppercase"
                        >
                          {GUIDE_CATEGORY_KEYS[chapter.category] ? t(GUIDE_CATEGORY_KEYS[chapter.category]) : chapter.category}
                        </span>
                        <span className="truncate text-xs font-bold">
                          {chapter.title}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] opacity-65">
                        {chapter.summary}
                      </div>
                    </div>

                    <svg
                      className={`h-4 w-4 shrink-0 opacity-60 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 9l6 6 6-6"
                      />
                    </svg>
                  </button>

                  {isOpen && (
                    <>
                    <EtchedDivider />
                    <div className="space-y-2.5 bg-white/70 px-3.5 py-3 dark:bg-zinc-900/60">
                      <ol className="list-decimal space-y-1.5 pl-4 text-[11.5px] leading-relaxed opacity-85">
                        {chapter.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>

                      {chapter.targetSection && (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (chapter.targetSection) {
                                onNavigateSection(chapter.targetSection);
                              }
                            }}
                            style={{
                              backgroundColor: "var(--wdi-accent-soft)",
                              color: "var(--wdi-accent)",
                            }}
                            className="rounded-lg px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85 cursor-pointer"
                          >
                            {chapter.targetLabel ?? t("guide.openSectionFallback")} →
                          </button>
                        </div>
                      )}
                    </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
