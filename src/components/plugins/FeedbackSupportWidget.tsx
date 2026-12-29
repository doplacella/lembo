import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { EtchedDivider } from "../ui/EtchedDivider";
import { type TranslationKey, useI18n } from "../../i18n";
import { getGuideChapters } from "../../data/guideChapters";
import type { BarSurfaceTheme } from "../../types/plugins";
import {
  MAX_SUPPORT_MESSAGE_LEN,
  MAX_SUPPORT_SUBJECT_LEN,
  STORE_PUBLIC_URL,
  STORE_REVIEW_URI,
  SupportDiagnostics,
  SupportFormTabId,
  SupportTabId,
  StoreReviewsPayload,
  buildGithubIssueUrl,
  buildSupportMailtoUrl,
  buildSupportMessageBody,
  buildSupportSubject,
  formatStoreRatingLabel,
  formatStoreReviewDate,
  formatSupportDiagnostics,
} from "../../utils/supportCore";

interface FeedbackSupportExpandedCardProps {
  effectiveTheme: "light" | "dark";
  surfaceTheme: BarSurfaceTheme;
  accentColor: string;
  onOpenSettings: (section?: string) => void;
}

interface DraftState {
  subject: string;
  message: string;
}

const NAV_ITEMS: { id: SupportTabId; label: string }[] = [
  { id: "help", label: "Help" },
  { id: "reviews", label: "Recensioni" },
  { id: "feedback", label: "Feedback" },
  { id: "feature", label: "Richieste" },
  { id: "bug", label: "Bug" },
];

const FORM_COPY: Record<
  SupportFormTabId,
  { subjectPlaceholder: string; bodyPlaceholder: string }
> = {
  feedback: {
    subjectPlaceholder: "Oggetto (opzionale)",
    bodyPlaceholder: "Grazie per il feedback! Scrivi qui il tuo messaggio…",
  },
  feature: {
    subjectPlaceholder: "Titolo della richiesta (opzionale)",
    bodyPlaceholder:
      "Descrivi la funzione o modifica che vorresti vedere in Lembo…",
  },
  bug: {
    subjectPlaceholder: "Breve riepilogo del problema (opzionale)",
    bodyPlaceholder:
      "Descrivi cosa è successo e come riprodurre l'anomalia…",
  },
};

const HELP_CATEGORIES = ["Tutte", "Basi", "Widget", "Workspace & Cloud", "Sistema"] as const;
const HELP_CAT_KEYS: Record<string, TranslationKey> = { Tutte: "guide.category.all", Basi: "guide.category.basics", Widget: "guide.category.widgets", "Workspace & Cloud": "guide.category.workspace", Sistema: "guide.category.system" };
const NAV_KEYS: Record<SupportTabId, TranslationKey> = { help: "support.tab.help", reviews: "support.tab.reviews", feedback: "support.tab.feedback", feature: "support.tab.feature", bug: "support.tab.bug" };
const FORM_SUBJECT_KEYS: Record<SupportFormTabId, TranslationKey> = { feedback: "support.form.feedback.subjectPh", feature: "support.form.feature.subjectPh", bug: "support.form.bug.subjectPh" };
const FORM_BODY_KEYS: Record<SupportFormTabId, TranslationKey> = { feedback: "support.form.feedback.bodyPh", feature: "support.form.feature.bodyPh", bug: "support.form.bug.bodyPh" };

const NavIcon: React.FC<{ id: SupportTabId }> = ({ id }) => {
  const cls = "h-4 w-4 shrink-0";
  switch (id) {
    case "help":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          <path d="M9 7h7M9 11h5" />
        </svg>
      );
    case "reviews":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case "feedback":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      );
    case "feature":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z" />
        </svg>
      );
    case "bug":
      return (
        <svg className={cls} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
          <rect x="8" y="6" width="8" height="14" rx="4" />
          <path d="m19 7-3 2M5 7l3 2M19 19l-3-2M5 19l3-2M20 13h-4M8 13H4M10 6V4a2 2 0 1 1 4 0v2" />
        </svg>
      );
  }
};

const StarsRow: React.FC<{ rating: number; sizeClass?: string }> = ({
  rating,
  sizeClass = "h-3 w-3",
}) => {
  const filledCount = Math.round(Math.min(5, Math.max(0, rating)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((idx) => (
        <svg
          key={idx}
          aria-hidden="true"
          className={`${sizeClass} ${
            idx <= filledCount
              ? "text-amber-400"
              : "text-zinc-400/35 dark:text-zinc-500/40"
          }`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
};

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export const FeedbackSupportExpandedCard: React.FC<
  FeedbackSupportExpandedCardProps
> = ({ effectiveTheme, surfaceTheme, accentColor, onOpenSettings }) => {
  const { locale, t } = useI18n();
  const guideChapters = useMemo(() => getGuideChapters(locale), [locale]);
  const [activeTab, setActiveTab] = useState<SupportTabId>("feedback");

  const [helpQuery, setHelpQuery] = useState("");
  const [helpCategory, setHelpCategory] = useState<string>("Tutte");
  const [openChapterId, setOpenChapterId] = useState<string>("bar-gestures");

  const [reviewsData, setReviewsData] = useState<StoreReviewsPayload | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState<boolean>(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Record<SupportFormTabId, DraftState>>({
    feedback: { subject: "", message: "" },
    feature: { subject: "", message: "" },
    bug: { subject: "", message: "" },
  });
  const [includeDiagnostics, setIncludeDiagnostics] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<SupportDiagnostics | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const showStatus = useCallback((kind: "ok" | "err", text: string) => {
    setStatusMsg({ kind, text });
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMsg(null);
      statusTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const loadReviews = useCallback(async (force: boolean) => {
    setReviewsLoading(true);
    setReviewsError(null);
    try {
      const payload = await invoke<StoreReviewsPayload>("fetch_store_reviews", {
        force,
      });
      setReviewsData(payload);
      if (payload.error && payload.status === "unavailable") {
        setReviewsError(payload.error);
      }
    } catch (err) {
      setReviewsError(String(err));
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "reviews" && !reviewsData && !reviewsLoading) {
      void loadReviews(false);
    }
  }, [activeTab, reviewsData, reviewsLoading, loadReviews]);

  useEffect(() => {
    if (activeTab === "bug" && includeDiagnostics && !diagnostics) {
      invoke<SupportDiagnostics>("get_support_diagnostics")
        .then((res) => setDiagnostics(res))
        .catch(() => {});
    }
  }, [activeTab, includeDiagnostics, diagnostics]);

  const filteredChapters = useMemo(() => {
    const q = helpQuery.trim().toLowerCase();
    return guideChapters.filter((ch) => {
      if (helpCategory !== "Tutte" && ch.category !== helpCategory) {
        return false;
      }
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q) ||
        ch.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [guideChapters, helpQuery, helpCategory]);

  const openUri = useCallback(
    async (uri: string, fallbackUri?: string) => {
      try {
        await invoke("open_support_uri", { uri });
        return true;
      } catch {
        if (fallbackUri) {
          try {
            await invoke("open_support_uri", { uri: fallbackUri });
            return true;
          } catch (err2) {
            showStatus("err", String(err2));
            return false;
          }
        }
        showStatus("err", t("support.errOpenLink"));
        return false;
      }
    },
    [showStatus]
  );

  const isFormTab =
    activeTab === "feedback" || activeTab === "feature" || activeTab === "bug";
  const formTab: SupportFormTabId = isFormTab ? activeTab : "feedback";
  const currentDraft = drafts[formTab];

  const getDiagnosticsBlock = useCallback((): string | null => {
    if (formTab !== "bug" || !includeDiagnostics) return null;
    return formatSupportDiagnostics(diagnostics, {
      effectiveTheme,
      surfaceTheme,
      accentColor,
      dpr: typeof window !== "undefined" ? window.devicePixelRatio : undefined,
      viewport:
        typeof window !== "undefined"
          ? `${window.innerWidth}x${window.innerHeight}`
          : undefined,
    });
  }, [formTab, includeDiagnostics, diagnostics, effectiveTheme, surfaceTheme, accentColor]);

  const handleCopyForm = async () => {
    if (!currentDraft.message.trim()) {
      showStatus("err", t("support.errEmptyMsg"));
      textareaRef.current?.focus();
      return;
    }
    const subject = buildSupportSubject(formTab, currentDraft.subject);
    const body = buildSupportMessageBody(
      formTab,
      currentDraft.message,
      getDiagnosticsBlock()
    );
    const ok = await copyTextToClipboard(`${subject}\n\n${body}`);
    showStatus(ok ? "ok" : "err", ok ? t("support.copiedOk") : t("support.copyFailed"));
  };

  const handleSendEmail = async () => {
    if (!currentDraft.message.trim()) {
      showStatus("err", t("support.errEmptyMsg"));
      textareaRef.current?.focus();
      return;
    }
    const url = buildSupportMailtoUrl(
      formTab,
      currentDraft.subject,
      currentDraft.message,
      getDiagnosticsBlock()
    );
    const ok = await openUri(url);
    if (ok) {
      showStatus("ok", t("support.mailOpened"));
    }
  };

  const handleOpenIssue = async () => {
    if (formTab !== "feature" && formTab !== "bug") return;
    if (!currentDraft.message.trim()) {
      showStatus("err", t("support.errEmptyDesc"));
      textareaRef.current?.focus();
      return;
    }
    const url = buildGithubIssueUrl(
      formTab,
      currentDraft.subject,
      currentDraft.message,
      getDiagnosticsBlock()
    );
    const ok = await openUri(url);
    if (ok) {
      showStatus("ok", t("support.ghOpened"));
    }
  };

  const handleVoiceDictation = async () => {
    textareaRef.current?.focus();
    try {
      await invoke("trigger_voice_dictation");
    } catch (err) {
      showStatus("err", String(err));
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="grid h-64 min-h-0 w-full grid-cols-[144px_2px_minmax(0,1fr)] items-stretch gap-3"
    >
      {/* Colonna sinistra: navigazione verticale */}
      <nav
        aria-label={t("support.navAria")}
        className="flex min-h-0 flex-col justify-between py-1"
      >
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setStatusMsg(null);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[11.5px] transition cursor-pointer ${
                  isActive
                    ? "wdi-accent-soft wdi-accent-text font-bold"
                    : "font-medium opacity-75 hover:bg-black/6 hover:opacity-100 dark:hover:bg-white/10"
                }`}
              >
                <NavIcon id={item.id} />
                <span className="min-w-0 flex-1 truncate">{t(NAV_KEYS[item.id])}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="wdi-accent-bg h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onOpenSettings("guide")}
          title={t("support.openFullGuideTitle")}
          className="flex items-center justify-between rounded-lg px-2.5 py-1 text-[10px] font-medium opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/8 cursor-pointer"
        >
          <span>{t("support.fullGuide")}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </nav>

      <EtchedDivider orientation="vertical" className="my-1.5" />

      {/* Colonna destra: contenuto dinamico */}
      <div className="flex min-h-0 min-w-0 flex-col py-1">
        {activeTab === "help" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={helpQuery}
                onChange={(e) => setHelpQuery(e.target.value)}
                placeholder={t("support.searchHelpPh")}
                aria-label={t("support.searchHelpAria")}
                className="min-w-0 flex-1 rounded-xl border border-black/10 bg-black/4 px-2.5 py-1.5 text-[11px] outline-none transition placeholder:opacity-80 wdi-accent-border-focus dark:border-white/12 dark:bg-white/6"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {HELP_CATEGORIES.map((cat) => {
                const selected = helpCategory === cat;
                const shortLabel = cat === "Workspace & Cloud" ? "Cloud" : t(HELP_CAT_KEYS[cat]);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHelpCategory(cat)}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                      selected
                        ? "wdi-accent-solid shadow-2xs"
                        : "bg-black/5 opacity-75 hover:opacity-100 dark:bg-white/8"
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {filteredChapters.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-black/15 p-3 text-center text-[10.5px] opacity-65 dark:border-white/15">
                  {t("support.noHelpFound")}
                </div>
              ) : (
                filteredChapters.map((ch) => {
                  const isOpen =
                    openChapterId === ch.id || helpQuery.trim().length > 0;
                  return (
                    <div
                      key={ch.id}
                      className="overflow-hidden rounded-xl border border-black/8 bg-black/3 dark:border-white/10 dark:bg-white/4"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenChapterId((prev) => (prev === ch.id ? "" : ch.id))
                        }
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="wdi-accent-chip shrink-0 rounded px-1 py-0.2 text-[8.5px] font-bold uppercase">
                              {ch.category === "Workspace & Cloud" ? "Cloud" : (HELP_CAT_KEYS[ch.category] ? t(HELP_CAT_KEYS[ch.category]) : ch.category)}
                            </span>
                            <span className="truncate text-[10.5px] font-bold">
                              {ch.title}
                            </span>
                          </div>
                          {!isOpen && (
                            <div className="mt-0.5 truncate text-[9.5px] opacity-65">
                              {ch.summary}
                            </div>
                          )}
                        </div>
                        <span
                          aria-hidden="true"
                          className={`text-[10px] opacity-55 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        >
                          ▾
                        </span>
                      </button>
                      {isOpen && (
                        <>
                          <EtchedDivider />
                          <div className="space-y-1.5 px-2.5 py-2 text-[10px] leading-relaxed opacity-85">
                            <ol className="list-decimal space-y-1 pl-3.5">
                              {ch.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                            {ch.targetSection && (
                              <button
                                type="button"
                                onClick={() => onOpenSettings(ch.targetSection)}
                                className="wdi-accent-text text-[10px] font-bold hover:underline cursor-pointer"
                              >
                                {ch.targetLabel ?? t("support.openInSettings")} →
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === "reviews" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {/* Hero Rating Store */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-black/8 bg-black/4 px-3 py-2.5 dark:border-white/10 dark:bg-white/5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-2xl font-extrabold leading-none tabular-nums">
                  {formatStoreRatingLabel(reviewsData?.averageRating ?? null)}
                </span>
                <div className="min-w-0">
                  <StarsRow rating={reviewsData?.averageRating ?? 0} />
                  <div className="mt-0.5 truncate text-[9.5px] opacity-65">
                    {reviewsLoading
                      ? t("support.reviewsRefreshing")
                      : reviewsData?.ratingCount != null
                      ? t("support.ratingsCount", { count: reviewsData.ratingCount })
                      : "Microsoft Store"}
                    {reviewsData?.fromCache ? " · cache" : ""}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={reviewsLoading}
                  onClick={() => void loadReviews(true)}
                  title={t("support.refreshReviews")}
                  aria-label={t("support.refreshReviewsAria")}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/6 opacity-80 transition hover:opacity-100 disabled:opacity-40 dark:bg-white/10 cursor-pointer"
                >
                  <svg
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 ${reviewsLoading ? "animate-spin" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.6 15a7 7 0 0 0 12.1 2.2M18.4 9A7 7 0 0 0 6.3 6.8" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => void openUri(STORE_REVIEW_URI, STORE_PUBLIC_URL)}
                  className="wdi-accent-solid rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-2xs transition cursor-pointer"
                >
                  {t("settings.support.reviewBtn")}
                </button>
              </div>
            </div>

            {/* Elenco recensioni o stato fallback */}
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {reviewsLoading && !reviewsData ? (
                <div className="flex h-full items-center justify-center text-[10.5px] opacity-65">
                  {t("support.loadingReviews")}
                </div>
              ) : reviewsData && reviewsData.reviews.length > 0 ? (
                reviewsData.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-black/8 bg-black/3 px-2.5 py-2 dark:border-white/10 dark:bg-white/4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[10.5px] font-bold">
                          {rev.author}
                        </span>
                        {rev.rating > 0 && (
                          <StarsRow rating={rev.rating} sizeClass="h-2.5 w-2.5" />
                        )}
                      </div>
                      {rev.datePublished && (
                        <span className="shrink-0 text-[9px] tabular-nums opacity-55">
                          {formatStoreReviewDate(rev.datePublished)}
                        </span>
                      )}
                    </div>
                    {rev.title && (
                      <div className="mt-0.5 truncate text-[10px] font-semibold opacity-90">
                        {rev.title}
                      </div>
                    )}
                    <p className="mt-0.5 text-[9.5px] leading-snug opacity-80">
                      {rev.body}
                    </p>
                  </div>
                ))
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-black/15 px-3 text-center dark:border-white/15">
                  <span className="text-[10.5px] font-semibold opacity-85">
                    {reviewsError
                      ? t("support.reviewsReadErr")
                      : t("support.noPublicReviews")}
                  </span>
                  <span className="text-[9.5px] opacity-60">
                    {reviewsError
                      ? reviewsError
                      : t("support.openStoreHint")}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5 text-[9.5px]">
              <span className="truncate opacity-55">
                {statusMsg ? statusMsg.text : t("support.cacheNote")}
              </span>
              <button
                type="button"
                onClick={() => void openUri(STORE_PUBLIC_URL)}
                className="wdi-accent-text shrink-0 font-semibold hover:underline cursor-pointer"
              >
                {t("support.viewOnStore")}
              </button>
            </div>
          </div>
        )}

        {isFormTab && (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <input
              type="text"
              value={currentDraft.subject}
              maxLength={MAX_SUPPORT_SUBJECT_LEN}
              onChange={(e) =>
                setDrafts((prev) => ({
                  ...prev,
                  [formTab]: { ...prev[formTab], subject: e.target.value },
                }))
              }
              placeholder={t(FORM_SUBJECT_KEYS[formTab])}
              aria-label={t(FORM_SUBJECT_KEYS[formTab])}
              className="w-full rounded-xl border border-black/10 bg-black/4 px-2.5 py-1.5 text-[11px] outline-none transition placeholder:opacity-80 wdi-accent-border-focus dark:border-white/12 dark:bg-white/6"
            />

            {/* Textarea arrotondata con icona dettatura Win+H e contatore interni */}
            <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-black/10 bg-black/4 px-2.5 pt-2 pb-1.5 transition focus-within:border-(--wdi-accent) dark:border-white/12 dark:bg-white/6">
              <textarea
                ref={textareaRef}
                value={currentDraft.message}
                maxLength={MAX_SUPPORT_MESSAGE_LEN}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [formTab]: { ...prev[formTab], message: e.target.value },
                  }))
                }
                placeholder={t(FORM_BODY_KEYS[formTab])}
                aria-label={t("support.messageAria")}
                className="min-h-0 w-full flex-1 resize-none bg-transparent text-[11.5px] leading-relaxed outline-none placeholder:opacity-80"
              />

              <div className="mt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleVoiceDictation()}
                  title={t("translator.voiceTitle")}
                  aria-label={t("translator.voiceAria")}
                  className="flex h-6 items-center gap-1 rounded-lg bg-black/6 px-1.5 text-[9.5px] font-semibold opacity-75 transition hover:bg-black/12 hover:opacity-100 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                  >
                    <rect x="9" y="2" width="6" height="11" rx="3" />
                    <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
                  </svg>
                  <span>Win+H</span>
                </button>

                <span className="text-[9.5px] tabular-nums opacity-50">
                  {currentDraft.message.length} / {MAX_SUPPORT_MESSAGE_LEN}
                </span>
              </div>
            </div>

            {/* Riga azioni inferiore */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="min-w-0 flex-1">
                {statusMsg ? (
                  <span
                    className={`truncate text-[10px] font-semibold ${
                      statusMsg.kind === "err"
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {statusMsg.text}
                  </span>
                ) : formTab === "bug" ? (
                  <label className="inline-flex items-center gap-1.5 text-[10px] font-medium opacity-80 hover:opacity-100 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeDiagnostics}
                      onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                      style={{ accentColor: "var(--wdi-accent)" }}
                      className="h-3 w-3 rounded cursor-pointer"
                    />
                    <span className="truncate">{t("support.attachSysInfo")}</span>
                  </label>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyForm()}
                  title={t("support.copyMsgTitle")}
                  className="rounded-lg bg-black/6 px-2.5 py-1.5 text-[10px] font-semibold transition hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
                >
                  {t("notes.copy")}
                </button>

                {(formTab === "feature" || formTab === "bug") && (
                  <button
                    type="button"
                    onClick={() => void handleOpenIssue()}
                    title={t("support.openGhTitle")}
                    className="wdi-accent-chip wdi-accent-chip-hover rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer"
                  >
                    GitHub ↗
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleSendEmail()}
                  title={t("support.openMailTitle")}
                  className="wdi-accent-solid rounded-lg px-3 py-1.5 text-[10px] font-bold shadow-2xs transition cursor-pointer"
                >
                  {t("settings.support.emailBtn")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
