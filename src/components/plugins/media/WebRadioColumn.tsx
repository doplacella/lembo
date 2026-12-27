import React from "react";
import { RadioNowPlayingPayload, WebRadioStation } from "../../../types/plugins";
import { StationIcon } from "../../StationIcon";
import { isHlsStreamUrl, isLegacyPlaylistUrl } from "./mediaUtils";

interface WebRadioColumnProps {
  radioStations: WebRadioStation[];
  radioActiveStation: WebRadioStation | null;
  radioIsPlaying: boolean;
  radioIsBuffering: boolean;
  radioError: string | null;
  radioNowPlaying?: RadioNowPlayingPayload | null;
  onSelectRadioStation: (station: WebRadioStation) => void;
  onStopRadio: () => void;
}

export const WebRadioColumn: React.FC<WebRadioColumnProps> = ({
  radioStations,
  radioActiveStation,
  radioIsPlaying,
  radioIsBuffering,
  radioError,
  radioNowPlaying = null,
  onSelectRadioStation,
  onStopRadio,
}) => {
  const nowPlayingText = radioNowPlaying?.title
    ? [radioNowPlaying.title, radioNowPlaying.artist]
        .map((s) => (s ?? "").trim())
        .filter(Boolean)
        .join(" · ")
    : null;

  if (radioStations.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-xl bg-black/3 px-3 py-5 text-center text-[11px] opacity-70 dark:bg-white/4">
        Nessuna stazione abilitata. Configurale da Impostazioni → Radio.
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-1.5">
      <div className="grid min-h-0 flex-1 content-start grid-cols-2 gap-1.5 overflow-y-auto p-0.5 pr-1">
        {radioStations.map((st) => {
          const isSelected = radioActiveStation?.id === st.id;
          const isLive = isSelected && radioIsPlaying;
          const isWait = isSelected && radioIsBuffering;
          const isActive = isLive || isWait;
          const isHls = isHlsStreamUrl(st.streamUrl);
          const isLegacyPl = isLegacyPlaylistUrl(st.streamUrl);

          const subtitle = isWait
            ? "Connessione…"
            : isLive
            ? nowPlayingText || "In diretta"
            : isLegacyPl
            ? "Playlist legacy"
            : isHls
            ? "HLS"
            : "";

          return (
            <button
              key={st.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                if (isActive) {
                  onStopRadio();
                } else {
                  onSelectRadioStation(st);
                }
              }}
              title={
                isActive
                  ? `Ferma ${st.name}`
                  : isLegacyPl
                  ? `Ascolta ${st.name} · Playlist legacy (.pls/.asx)`
                  : isHls
                  ? `Ascolta ${st.name} · Flusso HLS (.m3u8)`
                  : `Ascolta ${st.name}`
              }
              className="group isolate relative flex h-10 min-w-0 items-center gap-2 overflow-hidden rounded-xl bg-black/4 p-0 pr-2 text-left text-zinc-800 transition hover:bg-black/8 dark:bg-white/5 dark:text-zinc-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <StationIcon
                station={st}
                sizeClass="h-10 w-10"
                roundedClass="rounded-l-xl"
                fit="cover"
                surfaceClassName="bg-transparent"
                textClass="text-[9.5px]"
              />

              <div className="min-w-0 flex-1 py-0.5">
                <div className="truncate text-[10.5px] font-bold leading-tight">
                  {st.name}
                </div>
                {subtitle && (
                  <div className="mt-0.5 truncate text-[9.5px] font-medium leading-tight opacity-55">
                    {subtitle}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {radioError && (
        <div
          title={radioError}
          className="shrink-0 line-clamp-2 wrap-break-word rounded-xl border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[10px] font-medium leading-snug text-rose-700 dark:text-rose-300"
        >
          {radioError}
        </div>
      )}
    </div>
  );
};
