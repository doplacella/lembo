import React from "react";
import { LocalMediaRepeatMode, LocalMediaTrack } from "../../../types/plugins";
import {
  formatFileSizeCompact,
  formatRepeatModeLabel,
} from "../../../utils/localMediaCore";

interface LocalQueueColumnProps {
  items: LocalMediaTrack[];
  activeTrackId: string | null;
  isPlaying: boolean;
  shuffle: boolean;
  repeatMode: LocalMediaRepeatMode;
  errorMsg: string | null;
  noticeMsg: string | null;
  unsupportedPath: string | null;
  getCoverUrl: (track: LocalMediaTrack) => string | null;
  onPlayTrack: (id: string) => void;
  onPickFiles: () => void;
  onPickFolder: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onMoveTrack: (id: string, direction: -1 | 1) => void;
  onRemoveTrack: (id: string) => void;
  onClearPlaylist: () => void;
  onOpenExternal: (filePath?: string | null) => void;
  onDismissNotice: () => void;
}

export const LocalQueueColumn: React.FC<LocalQueueColumnProps> = ({
  items,
  activeTrackId,
  isPlaying,
  shuffle,
  repeatMode,
  errorMsg,
  noticeMsg,
  unsupportedPath,
  getCoverUrl,
  onPlayTrack,
  onPickFiles,
  onPickFolder,
  onToggleShuffle,
  onCycleRepeat,
  onMoveTrack,
  onRemoveTrack,
  onClearPlaylist,
  onOpenExternal,
  onDismissNotice,
}) => {
  const bannerText = errorMsg || noticeMsg;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-1.5">
      {/* Barra azioni compatta a icone per la colonna destra */}
      <div className="flex shrink-0 items-center justify-between gap-1 px-0.5">
        <span
          title={`${items.length} brani nella coda locale`}
          className="rounded-md bg-black/6 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums opacity-75 dark:bg-white/10"
        >
          {items.length}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onPickFiles}
            aria-label="Aggiungi file audio"
            title="Aggiungi file audio (selezione multipla)"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/5 opacity-80 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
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
                d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M12 12v6M9 15h6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onPickFolder}
            aria-label="Aggiungi cartella audio"
            title="Aggiungi una cartella di file audio"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/5 opacity-80 transition hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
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
                d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11v6M9 14h6" />
            </svg>
          </button>

          {items.length > 1 && (
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-pressed={shuffle}
              aria-label={shuffle ? "Disattiva casuale" : "Attiva casuale"}
              title={shuffle ? "Casuale attivo" : "Attiva riproduzione casuale"}
              className={`flex h-6 w-6 items-center justify-center rounded-lg transition cursor-pointer ${
                shuffle
                  ? "wdi-accent-chip"
                  : "bg-black/5 opacity-75 hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14"
              }`}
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
                  d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
                />
              </svg>
            </button>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Ripetizione: ${formatRepeatModeLabel(repeatMode)}`}
              title={`Ripetizione: ${formatRepeatModeLabel(repeatMode)} (clicca per cambiare)`}
              className={`relative flex h-6 w-6 items-center justify-center rounded-lg transition cursor-pointer ${
                repeatMode !== "off"
                  ? "wdi-accent-chip"
                  : "bg-black/5 opacity-75 hover:bg-black/10 hover:opacity-100 dark:bg-white/8 dark:hover:bg-white/14"
              }`}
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
                  d="M17 1l4 4-4 4"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 11V9a4 4 0 0 1 4-4h14"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7 23l-4-4 4-4"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 13v2a4 4 0 0 1-4 4H3"
                />
              </svg>
              {repeatMode === "one" && (
                <span className="absolute right-0.5 bottom-0 text-[7px] font-black leading-none">
                  1
                </span>
              )}
            </button>
          )}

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
      </div>

      {/* Lista tracce o stato vuoto con dropzone */}
      {items.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 bg-black/2 px-3 text-center dark:border-white/15 dark:bg-white/3">
          <div className="text-[11px] font-semibold opacity-80">
            Trascina qui file o cartelle audio
          </div>
          <div className="text-[9.5px] leading-snug opacity-55">
            MP3, WAV, M4A, AAC, OGG, Opus, FLAC, WebM · salvati al riavvio
          </div>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={onPickFiles}
              className="wdi-accent-solid rounded-lg px-2.5 py-1 text-[10px] font-semibold transition hover:opacity-90 cursor-pointer"
            >
              Apri file…
            </button>
            <button
              type="button"
              onClick={onPickFolder}
              className="rounded-lg bg-black/6 px-2.5 py-1 text-[10px] font-semibold transition hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
            >
              Cartella…
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {items.map((track, idx) => {
            const isSelected = track.id === activeTrackId;
            const isTrackLive = isSelected && isPlaying;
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
                    <div className="mt-0.5 truncate text-[9px] opacity-60 leading-tight">
                      {metaParts.join(" · ")}
                    </div>
                  </div>

                  {isTrackLive && (
                    <span
                      aria-hidden="true"
                      className="flex h-2.5 shrink-0 items-end gap-[1.5px] pr-0.5"
                    >
                      {[0, 0.18, 0.36].map((d, i) => (
                        <span
                          key={i}
                          style={{ animationDelay: `${d}s` }}
                          className="wdi-eq-active wdi-accent-bg h-2 w-[2px] rounded-full"
                        />
                      ))}
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-65 transition group-hover:opacity-100">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveTrack(track.id, -1)}
                    aria-label="Sposta su"
                    title="Sposta su"
                    className="rounded px-0.5 py-0.5 text-[9.5px] hover:bg-black/8 disabled:opacity-25 dark:hover:bg-white/12 cursor-pointer disabled:cursor-default"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => onMoveTrack(track.id, 1)}
                    aria-label="Sposta giù"
                    title="Sposta giù"
                    className="rounded px-0.5 py-0.5 text-[9.5px] hover:bg-black/8 disabled:opacity-25 dark:hover:bg-white/12 cursor-pointer disabled:cursor-default"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExternal(track.filePath)}
                    aria-label="Apri con app esterna"
                    title="Apri con player predefinito di Windows"
                    className="rounded px-0.5 py-0.5 text-[9.5px] hover:bg-black/8 dark:hover:bg-white/12 cursor-pointer"
                  >
                    ↗
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track.id)}
                    aria-label="Rimuovi dalla coda"
                    title="Rimuovi dalla coda"
                    className="rounded px-0.5 py-0.5 text-[9.5px] text-rose-600 hover:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Banner errori o file non supportati */}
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
          <div className="flex shrink-0 items-center gap-1">
            {(unsupportedPath || (errorMsg && activeTrackId)) && (
              <button
                type="button"
                onClick={() => onOpenExternal(unsupportedPath)}
                className="rounded bg-black/8 px-1.5 py-0.5 text-[9px] font-semibold hover:bg-black/14 dark:bg-white/12 dark:hover:bg-white/20 cursor-pointer"
              >
                Esterno
              </button>
            )}
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Chiudi avviso"
              className="rounded px-0.5 py-0.5 text-[9.5px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
