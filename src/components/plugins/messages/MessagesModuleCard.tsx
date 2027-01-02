import React, { useState } from "react";
import { useI18n } from "../../../i18n";
import type { WhatsAppPreferences, WhatsAppStatePayload } from "../../../types/plugins";

interface MessagesModuleCardProps {
  colSpan: number;
  rowSpan: number;
  whatsapp?: WhatsAppStatePayload | null;
  whatsappPrefs?: WhatsAppPreferences;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onOpenMessage?: (messageId: string | null) => void;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onSendQuickMessage?: (
    platform: "whatsapp" | "telegram",
    recipient: string | null,
    text: string
  ) => Promise<string>;
}

const isTelegramSource = (src: string) =>
  src === "telegram" || src === "telegram_web";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const MessagesModuleCard: React.FC<MessagesModuleCardProps> = ({
  colSpan,
  rowSpan,
  whatsapp,
  whatsappPrefs,
  isRefreshing = false,
  onRefresh,
  onOpenMessage,
  onMarkAsRead,
  onMarkAllAsRead,
  onSendQuickMessage,
}) => {
  const { t } = useI18n();
  const [filter, setFilter] = useState<"all" | "wa" | "tg">("all");
  const [platform, setPlatform] = useState<"whatsapp" | "telegram">("whatsapp");
  const [draft, setDraft] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);

  const items = whatsapp?.items ?? [];
  const unreadCount = whatsapp?.unreadCount ?? 0;
  const showPreview = whatsappPrefs?.showPreview ?? true;

  const filtered = items.filter((m) => {
    if (filter === "wa") return !isTelegramSource(m.source);
    if (filter === "tg") return isTelegramSource(m.source);
    return true;
  });

  const latest = filtered[0] ?? items[0] ?? null;

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    setIsSending(true);
    try {
      if (onSendQuickMessage) {
        await onSendQuickMessage(platform, null, text);
      } else {
        navigator.clipboard?.writeText(text).catch(() => {});
      }
      if (platform === "telegram") {
        navigator.clipboard?.writeText(text).catch(() => {});
        setStatusMsg(t("messages.sentTgCopied"));
      } else {
        setStatusMsg(t("messages.sentWa"));
      }
      setDraft("");
    } catch {
      setStatusMsg(t("messages.sendErrShort"));
    } finally {
      setIsSending(false);
      window.setTimeout(() => setStatusMsg(null), 2000);
    }
  };

  // 1x1: contatore + anteprima minima
  if (colSpan === 1 && rowSpan === 1) {
    const isTg = latest ? isTelegramSource(latest.source) : false;
    return (
      <button
        type="button"
        onClick={() => onOpenMessage?.(latest?.id ?? null)}
        className="flex h-full min-h-0 w-full flex-col items-start justify-between p-2 text-left transition hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
      >
        <div className="flex w-full items-center justify-between gap-1">
          <span
            className={`rounded-full px-1.5 py-px text-[8px] font-black text-white ${
              unreadCount > 0
                ? isTg
                  ? "bg-sky-500"
                  : "bg-emerald-500"
                : "bg-zinc-500/60"
            }`}
          >
            {unreadCount}
          </span>
          <span className="text-[7.5px] font-bold uppercase opacity-55">
            {isTg ? "TG" : "WA"}
          </span>
        </div>
        <div className="w-full min-w-0">
          {latest ? (
            <>
              <div className="truncate text-[9px] font-bold leading-tight">
                {latest.sender}
              </div>
              <div className="truncate text-[8px] opacity-65">
                {showPreview ? latest.message : t("contacts.hiddenPreview")}
              </div>
            </>
          ) : (
            <div className="truncate text-[8.5px] opacity-55">
              {t("messages.emptyShort")}
            </div>
          )}
        </div>
      </button>
    );
  }

  // 2x1 / 3x1: riga avatar + bolla ultimo messaggio (stile dashboard)
  if (rowSpan === 1) {
    const avatarCap = colSpan >= 3 ? 6 : 4;
    return (
      <div className="flex h-full min-h-0 w-full flex-col justify-between gap-1 overflow-hidden p-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center -space-x-1">
            {items.slice(0, avatarCap).map((m) => {
              const isTg = isTelegramSource(m.source);
              return (
                <button
                  key={m.id}
                  type="button"
                  title={`${m.sender} (${isTg ? "TG" : "WA"})`}
                  onClick={() => onOpenMessage?.(m.id)}
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[7.5px] font-bold text-white ring-1 ring-black/40 transition hover:z-10 hover:scale-110 cursor-pointer ${
                    isTg ? "bg-sky-500" : "bg-emerald-500"
                  }`}
                >
                  {getInitials(m.sender)}
                </button>
              );
            })}
            {items.length === 0 && (
              <span className="text-[8.5px] font-semibold opacity-55">
                WA · TG
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[8.5px] font-bold tabular-nums text-sky-500 dark:text-sky-400">
              {unreadCount > 0
                ? t("messages.newCount", { count: unreadCount })
                : t("dashboard.messages")}
            </span>
          </div>
        </div>

        {latest ? (
          <button
            type="button"
            onClick={() => onOpenMessage?.(latest.id)}
            className="flex w-full min-w-0 flex-col items-start rounded-xl bg-black/5 px-2 py-1 text-left transition hover:bg-black/9 dark:bg-white/8 dark:hover:bg-white/12 cursor-pointer"
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="flex min-w-0 items-center gap-1">
                <span
                  className={`shrink-0 rounded px-1 py-px text-[7px] font-extrabold ${
                    isTelegramSource(latest.source)
                      ? "bg-sky-500/25 text-sky-600 dark:text-sky-300"
                      : "bg-emerald-500/25 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {isTelegramSource(latest.source) ? "TG" : "WA"}
                </span>
                <span className="truncate text-[9px] font-bold">{latest.sender}</span>
              </span>
              <span className="shrink-0 text-[7.5px] tabular-nums opacity-55">
                {latest.timeLabel}
              </span>
            </div>
            <div className="w-full truncate text-[8.5px] opacity-80">
              {showPreview ? latest.message : t("contacts.hiddenPreview")}
            </div>
          </button>
        ) : (
          <div className="rounded-xl bg-black/4 px-2 py-2 text-center text-[8.5px] opacity-55 dark:bg-white/5">
            {t("messages.emptyTitle")}
          </div>
        )}
      </div>
    );
  }

  // 2x2 / 3x2: lista completa con filtri + invio rapido
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-1 overflow-hidden p-2">
      <div
        data-no-panel-swipe="true"
        className="flex items-center justify-between gap-1"
      >
        <div className="flex items-center gap-1 min-w-0">
          {(["all", "wa", "tg"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-1.5 py-px text-[8px] font-extrabold uppercase transition cursor-pointer ${
                filter === tab
                  ? tab === "tg"
                    ? "bg-sky-500 text-white"
                    : tab === "wa"
                    ? "bg-emerald-500 text-white"
                    : "wdi-accent-solid"
                  : "bg-black/6 opacity-70 hover:opacity-100 dark:bg-white/10"
              }`}
            >
              {tab === "all" ? t("notes.filterAll") : tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {unreadCount > 0 && onMarkAllAsRead && (
            <button
              type="button"
              onClick={onMarkAllAsRead}
              title={t("contacts.markAllReadTitle")}
              className="rounded px-1 py-px text-[8px] font-bold text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-300 cursor-pointer"
            >
              ✓
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title={t("contacts.refreshWaTitle")}
              className={`rounded-full p-0.5 opacity-65 hover:opacity-100 cursor-pointer ${
                isRefreshing ? "animate-spin" : ""
              }`}
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.64 18.36A9 9 0 0 0 19.95 13M18.36 5.64A9 9 0 0 0 4.05 11" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 space-y-1 overflow-y-auto pr-0.5">
        {filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[9px] opacity-55">
            {t("messages.emptyTitle")}
          </div>
        ) : (
          filtered.slice(0, 6).map((item) => {
            const isTg = isTelegramSource(item.source);
            return (
              <div
                key={item.id}
                onClick={() => onOpenMessage?.(item.id)}
                className={`group flex items-start justify-between gap-1.5 rounded-lg px-1.5 py-1 transition cursor-pointer ${
                  item.unread
                    ? "wdi-accent-soft"
                    : "bg-black/4 hover:bg-black/8 dark:bg-white/5 dark:hover:bg-white/10"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span
                      className={`shrink-0 rounded px-1 py-px text-[7px] font-extrabold ${
                        isTg
                          ? "bg-sky-500/22 text-sky-600 dark:text-sky-300"
                          : "bg-emerald-500/22 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {isTg ? "TG" : "WA"}
                    </span>
                    <span className="truncate text-[9px] font-bold">
                      {item.sender}
                    </span>
                  </div>
                  <div className="truncate text-[8.5px] opacity-80">
                    {showPreview ? item.message : t("contacts.hiddenPreview")}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  <span className="text-[7.5px] tabular-nums opacity-55">
                    {item.timeLabel}
                  </span>
                  {item.unread && onMarkAsRead && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkAsRead(item.id);
                      }}
                      className="rounded px-1 text-[8px] font-bold text-emerald-600 opacity-0 group-hover:opacity-100 dark:text-emerald-300 cursor-pointer"
                    >
                      ✓
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        data-no-panel-swipe="true"
        onSubmit={(e) => void handleQuickSend(e)}
        className="flex shrink-0 items-center gap-1 rounded-lg bg-black/5 p-1 dark:bg-white/6"
      >
        <button
          type="button"
          onClick={() =>
            setPlatform((p) => (p === "whatsapp" ? "telegram" : "whatsapp"))
          }
          title={t("messages.switchPlatformTitle")}
          className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-black text-white cursor-pointer ${
            platform === "telegram" ? "bg-sky-500" : "bg-emerald-500"
          }`}
        >
          {platform === "telegram" ? "TG" : "WA"}
        </button>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={statusMsg ?? t("messages.composerPlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-[9px] outline-none placeholder:opacity-55"
        />
        <button
          type="submit"
          disabled={!draft.trim() || isSending}
          className="shrink-0 rounded px-1.5 py-0.5 text-[8.5px] font-bold wdi-accent-solid disabled:opacity-40 cursor-pointer"
        >
          ↗
        </button>
      </form>
    </div>
  );
};
