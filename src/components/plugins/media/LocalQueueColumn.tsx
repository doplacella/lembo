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
      {/* Barra azioni compatta coda locale */}
      <div className="flex shrink-0 items-center justify-between gap-1.5 px-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[10.5px] font-bold uppercase tracking-wider opacity-70">
            Coda locale
          </span>
          <span className="rounded-md bg-black/6 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums opacity-75 dark:bg-white/10">
            {items.length}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onPickFiles}
            title="Aggiungi file audio locali"
            className="rounded-lg bg-black/5 px-2 py-0.5 text-[10px] font-semibold transition hover:bg-black/10 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
          >
            + File
          </button>
          <button
            type="button"
            onClick={onPickFolder}
            title="Aggiungi una cartella di file audio"
            className="rounded-lg bg-black/5 px-2 py-0.5 text-[10px] font-semibold transition hover:bg-black/10 dark:bg-white/8 dark:hover:bg-white/14 cursor-pointer"
          >
            + Cartella
          </button>
          {items.length > 1 && (
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-pressed={shuffle}
              title={shuffle ? "Casuale attivo" : "Attiva riproduzione casuale"}
              className={`rounded-lg px-1.5 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                shuffle
                  ? "wdi-accent-chip"
                  : "bg-black/5 opacity-70 hover:opacity-100 dark:bg-white/8"
              }`}
            >
              Shuffle
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={onCycleRepeat}
              title="Cambia modalità ripetizione (Off / Tutte / Singola)"
              className={`rounded-lg px-1.5 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                repeatMode !== "off"
                  ? "wdi-accent-chip"
                  : "bg-black/5 opacity-70 hover:opacity-100 dark:bg-white/8"
              }`}
            >
              {`Rip: ${formatRepeatModeLabel(repeatMode)}`}
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearPlaylist}
              title="Svuota la coda locale"
              className="rounded-lg bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer"
            >
              Svuota
            </button>
          )}
        </div>
      </div>

      {/* Lista tracce o stato vuoto con dropzone */}
      {items.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 bg-black/2 px-5 text-center dark:border-white/15 dark:bg-white/3">
          <div className="text-[11.5px] font-semibold opacity-80">
            Trascina qui file o cartelle audio
          </div>
          <div className="text-[10px] leading-snug opacity-55">
            MP3, WAV, M4A, AAC, OGG, Opus, FLAC, WebM · salvati tra un riavvio e
            l&apos;altro
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPickFiles}
              className="wdi-accent-solid rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition hover:opacity-90 cursor-pointer"
            >
              Apri file…
            </button>
            <button
              type="button"
              onClick={onPickFolder}
              className="rounded-lg bg-black/6 px-2.5 py-1 text-[10.5px] font-semibold transition hover:bg-black/12 dark:bg-white/10 dark:hover:bg-white/16 cursor-pointer"
            >
              Apri cartella…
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
              track.album || "",
              track.ext.toUpperCase(),
              formatFileSizeCompact(track.sizeBytes),
            ].filter(Boolean);

            return (
              <div
                key={track.id}
                className={`group flex items-center gap-2 rounded-xl px-2 py-1.5 transition ${
                  isSelected
                    ? "wdi-accent-soft wdi-accent-ring"
                    : "bg-black/3 hover:bg-black/7 dark:bg-white/4 dark:hover:bg-white/9"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlayTrack(track.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  title={`Riproduci ${track.title}`}
                >
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt=""
                      className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/15"
                    />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/8 text-[10px] font-bold uppercase opacity-75 dark:bg-white/10">
                      {track.ext.slice(0, 4)}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold leading-tight">
                      {track.title || track.fileName}
                    </div>
                    <div className="mt-0.5 truncate text-[9.5px] opacity-60 leading-tight">
                      {metaParts.join(" · ")}
                    </div>
                  </div>

                  {isTrackLive && (
                    <span
                      aria-hidden="true"
                      className="flex h-3 shrink-0 items-end gap-[1.5px] pr-1"
                    >
                      {[0, 0.18, 0.36].map((d, i) => (
                        <span
                          key={i}
                          style={{ animationDelay: `${d}s` }}
                          className="wdi-eq-active wdi-accent-bg h-2.5 w-[2px] rounded-full"
                        />
                      ))}
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition group-hover:opacity-100">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveTrack(track.id, -1)}
                    aria-label="Sposta su"
                    title="Sposta su"
                    className="rounded px-1 py-0.5 text-[10px] hover:bg-black/8 disabled:opacity-25 dark:hover:bg-white/12 cursor-pointer disabled:cursor-default"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => onMoveTrack(track.id, 1)}
                    aria-label="Sposta giù"
                    title="Sposta giù"
                    className="rounded px-1 py-0.5 text-[10px] hover:bg-black/8 disabled:opacity-25 dark:hover:bg-white/12 cursor-pointer disabled:cursor-default"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExternal(track.filePath)}
                    aria-label="Apri con app esterna"
                    title="Apri con player predefinito di Windows"
                    className="rounded px-1 py-0.5 text-[10px] hover:bg-black/8 dark:hover:bg-white/12 cursor-pointer"
                  >
                    ↗
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track.id)}
                    aria-label="Rimuovi dalla coda"
                    title="Rimuovi dalla coda"
                    className="rounded px-1 py-0.5 text-[10px] text-rose-600 hover:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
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
          className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1 text-[10px] font-medium leading-snug ${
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
                className="rounded bg-black/8 px-1.5 py-0.5 text-[9.5px] font-semibold hover:bg-black/14 dark:bg-white/12 dark:hover:bg-white/20 cursor-pointer"
              >
                Apri esterno
              </button>
            )}
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Chiudi avviso"
              className="rounded px-1 py-0.5 text-[10px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
