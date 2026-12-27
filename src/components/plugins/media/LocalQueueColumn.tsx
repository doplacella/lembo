import React from "react";
import { LocalMediaTrack } from "../../../types/plugins";
import { formatFileSizeCompact } from "../../../utils/localMediaCore";

interface LocalQueueColumnProps {
  items: LocalMediaTrack[];
  activeTrackId: string | null;
  isDragOver?: boolean;
  errorMsg: string | null;
  noticeMsg: string | null;
  getCoverUrl: (track: LocalMediaTrack) => string | null;
  onPlayTrack: (id: string) => void;
  onRemoveTrack: (id: string) => void;
  onClearPlaylist: () => void;
  onDismissNotice: () => void;
}

export const LocalQueueColumn: React.FC<LocalQueueColumnProps> = ({
  items,
  activeTrackId,
  isDragOver = false,
  errorMsg,
  noticeMsg,
  getCoverUrl,
  onPlayTrack,
  onRemoveTrack,
  onClearPlaylist,
  onDismissNotice,
}) => {
  const bannerText = errorMsg || noticeMsg;

  return (
    <div
      className={`flex h-full min-h-0 min-w-0 flex-col gap-1.5 rounded-xl transition ${
        isDragOver
          ? "border-2 border-dashed border-sky-500/75 bg-sky-500/8 p-1.5"
          : ""
      }`}
    >
      {/* Barra superiore minima: contatore + svuota coda */}
      <div className="flex shrink-0 items-center justify-between gap-1 px-0.5">
        <span
          title={`${items.length} brani nella coda locale`}
          className="rounded-md bg-black/6 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums opacity-75 dark:bg-white/10"
        >
          {items.length}
        </span>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearPlaylist}
            aria-label="Svuota la coda locale"
            title="Svuota la coda locale"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/10 text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"
              />
            </svg>
          </button>
        )}
      </div>

      {isDragOver && items.length > 0 && (
        <div className="shrink-0 rounded-lg bg-sky-500/15 px-2 py-1 text-center text-[10px] font-semibold text-sky-700 dark:text-sky-300">
          Rilascia qui file o cartelle audio
        </div>
      )}

      {/* Lista tracce o stato vuoto con dropzone */}
      {items.length === 0 ? (
        <div
          className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-3 text-center transition ${
            isDragOver
              ? "border-sky-500/75 bg-sky-500/10"
              : "border-black/15 bg-black/2 dark:border-white/15 dark:bg-white/3"
          }`}
        >
          <div className="text-[11px] font-semibold opacity-85">
            {isDragOver
              ? "Rilascia per aggiungere alla coda"
              : "Trascina qui file o cartelle audio"}
          </div>
          <div className="text-[9.5px] leading-snug opacity-55">
            MP3, WAV, M4A, AAC, OGG, Opus, FLAC, WebM · salvati al riavvio
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {items.map((track) => {
            const isSelected = track.id === activeTrackId;
            const coverUrl = getCoverUrl(track);
            const metaParts = [
              track.artist || "",
              track.ext.toUpperCase(),
              formatFileSizeCompact(track.sizeBytes),
            ].filter(Boolean);

            return (
              <div
                key={track.id}
                className={`group flex items-center gap-1.5 rounded-xl px-1.5 py-1 transition ${
                  isSelected
                    ? "wdi-accent-soft wdi-accent-ring"
                    : "bg-black/3 hover:bg-black/7 dark:bg-white/4 dark:hover:bg-white/9"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlayTrack(track.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                  title={`Riproduci ${track.title}`}
                >
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt=""
                      className="h-7 w-7 shrink-0 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/15"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/8 text-[8.5px] font-bold uppercase opacity-75 dark:bg-white/10">
                      {track.ext.slice(0, 4)}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10.5px] font-semibold leading-tight">
                      {track.title || track.fileName}
                    </div>
                    <div className="mt-0.5 truncate text-[9px] leading-tight opacity-60">
                      {metaParts.join(" · ")}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveTrack(track.id)}
                  aria-label="Rimuovi dalla coda"
                  title="Rimuovi dalla coda"
                  className="shrink-0 rounded px-1 py-0.5 text-[10px] text-rose-600 opacity-65 transition hover:bg-rose-500/15 hover:opacity-100 dark:text-rose-300 cursor-pointer"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Banner errori o avvisi */}
      {bannerText && (
        <div
          className={`flex shrink-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1 text-[9.5px] font-medium leading-snug ${
            errorMsg
              ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
              : "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300"
          }`}
        >
          <span className="min-w-0 flex-1 truncate" title={bannerText}>
            {bannerText}
          </span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Chiudi avviso"
            className="shrink-0 rounded px-0.5 py-0.5 text-[9.5px] opacity-70 hover:opacity-100 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};
