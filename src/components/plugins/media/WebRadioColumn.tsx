import React from "react";
import { RadioNowPlayingPayload, WebRadioStation } from "../../../types/plugins";
import { StationIcon } from "../../StationIcon";
import { useI18n } from "../../../i18n";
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
  const { t } = useI18n();
  const nowPlayingText = radioNowPlaying?.title
    ? [radioNowPlaying.title, radioNowPlaying.artist]
        .map((s) => (s ?? "").trim())
        .filter(Boolean)
        .join(" · ")
    : null;

  if (radioStations.length === 0) {
    return (
      <div className="m-1 flex h-full items-center justify-center rounded-xl bg-black/3 px-3 py-5 text-center text-[11px] opacity-70 dark:bg-white/4">
        {t("webradio.empty")}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-1.5">
      <div className="grid min-h-0 flex-1 content-start grid-cols-4 gap-1.5 overflow-y-auto py-1 pl-1 pr-1.5">
        {radioStations.map((st) => {
          const isSelected = radioActiveStation?.id === st.id;
          const isLive = isSelected && radioIsPlaying;
          const isWait = isSelected && radioIsBuffering;
          const isActive = isLive || isWait;
          const isHls = isHlsStreamUrl(st.streamUrl);
          const isLegacyPl = isLegacyPlaylistUrl(st.streamUrl);

          const tooltip = isWait
            ? t("webradio.connectingTitle", { name: st.name })
            : isLive
            ? t("webradio.liveTitle", { name: st.name, info: nowPlayingText ?? t("webradio.liveLabel") })
            : isLegacyPl
            ? t("webradio.listenLegacy", { name: st.name })
            : isHls
            ? t("webradio.listenHls", { name: st.name })
            : t("webradio.listen", { name: st.name });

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
              title={tooltip}
              style={
                isActive && st.accentHex
                  ? {
                      boxShadow: `inset 0 0 0 1px ${st.accentHex}88`,
                      backgroundColor: `${st.accentHex}1a`,
                    }
                  : undefined
              }
              className={`group flex h-18 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl px-1 py-1.5 text-center text-zinc-800 transition dark:text-zinc-100 cursor-pointer ${
                isActive
                  ? "bg-black/8 dark:bg-white/10"
                  : "bg-black/4 hover:bg-black/8 dark:bg-white/5 dark:hover:bg-white/10"
              }`}
            >
              <StationIcon
                station={st}
                sizeClass="h-9 w-9"
                roundedClass="rounded-lg"
                fit="cover"
                surfaceClassName="bg-transparent"
                textClass="text-[9px]"
              />
              <span className="line-clamp-2 w-full text-[9px] font-semibold leading-tight">
                {st.name}
              </span>
            </button>
          );
        })}
      </div>

      {radioError && (
        <div
          title={radioError}
          className="mx-1 mb-1 shrink-0 line-clamp-2 wrap-break-word rounded-xl border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[10px] font-medium leading-snug text-rose-700 dark:text-rose-300"
        >
          {radioError}
        </div>
      )}
    </div>
  );
};
