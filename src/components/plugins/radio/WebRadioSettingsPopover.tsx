import React, { useState } from "react";
import { useI18n } from "../../../i18n";
import {
  FloatingWidgetPopover,
  PopoverToggleSwitch,
} from "../../ui/FloatingWidgetPopover";
import {
  WEBRADIO_POPOVER_POS_KEY,
  type WebRadioCardPrefs,
  type WebRadioController,
} from "./webRadioCardTypes";

interface WebRadioSettingsPopoverProps {
  webRadio?: WebRadioController;
  cardPrefs: WebRadioCardPrefs;
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onChangeCardPrefs: (patch: Partial<WebRadioCardPrefs>) => void;
  onPauseForRadio?: () => void;
  onOpenFullSettings?: () => void;
  onClose: () => void;
}

export const WebRadioSettingsPopover: React.FC<WebRadioSettingsPopoverProps> = ({
  webRadio,
  cardPrefs,
  anchorRect,
  panelRect,
  onChangeCardPrefs,
  onPauseForRadio,
  onOpenFullSettings,
  onClose,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState<string>("");

  const allStations = webRadio?.prefs.stations ?? [];
  const catalogResults = (webRadio?.catalogResults ?? []).slice(0, 8);

  const handleToggleStationEnabled = (stationId: string) => {
    if (!webRadio) return;
    const nextStations = webRadio.prefs.stations.map((s) =>
      s.id === stationId ? { ...s, enabled: !s.enabled } : s
    );
    webRadio.commitPrefs({ ...webRadio.prefs, stations: nextStations });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!webRadio) return;
    void webRadio.searchCatalog(query, true, false);
  };

  const LeftColumn = (
    <div className="space-y-2.5">
      {/* Ricerca catalogo Radio-Browser */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("radioPopover.catalogSection")}
        </div>
        <form onSubmit={handleSearch} className="space-y-1.5 rounded-xl bg-[#222224] p-2">
          <div className="flex gap-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("radioPopover.searchPlaceholder")}
              className="w-full min-w-0 rounded-lg border border-white/10 bg-[#141416] px-2 py-1 text-[10px] text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-[var(--wdi-accent)]"
            />
            <button
              type="submit"
              disabled={!webRadio || webRadio.isSearchingCatalog}
              style={{ backgroundColor: "var(--wdi-accent)" }}
              className="shrink-0 rounded-lg px-2 py-1 text-[9.5px] font-bold text-white transition hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              {webRadio?.isSearchingCatalog ? "…" : t("common.search")}
            </button>
          </div>

          {webRadio?.catalogError && (
            <div className="truncate text-[8.5px] text-rose-300">
              {webRadio.catalogError}
            </div>
          )}

          {catalogResults.length > 0 && (
            <div className="max-h-28 space-y-1 overflow-y-auto pr-0.5">
              {catalogResults.map((item, idx) => (
                <div
                  key={`${item.streamUrl}-${idx}`}
                  className="flex items-center justify-between gap-1.5 rounded-lg bg-[#141416] px-2 py-1 text-[9.5px]"
                >
                  <span className="truncate text-zinc-200">{item.name}</span>
                  <button
                    type="button"
                    onClick={() => webRadio?.addStationFromCatalog(item)}
                    className="shrink-0 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 transition hover:bg-emerald-500/35 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Azioni rapide rete/icone */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("radioPopover.maintenanceSection")}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!webRadio || webRadio.isRefreshingStreams}
            onClick={() => void webRadio?.refreshStreamsFromDirectory(false, true)}
            className="rounded-xl bg-[#222224] px-2 py-1.5 text-[9.5px] font-semibold text-zinc-100 transition hover:bg-white/12 disabled:opacity-40 cursor-pointer"
          >
            {webRadio?.isRefreshingStreams
              ? t("common.loading")
              : t("radioPopover.refreshStreamsBtn")}
          </button>
          <button
            type="button"
            disabled={!webRadio || webRadio.isSyncingIcons}
            onClick={() => void webRadio?.syncIconsFromTvItalia(false)}
            className="rounded-xl bg-[#222224] px-2 py-1.5 text-[9.5px] font-semibold text-zinc-100 transition hover:bg-white/12 disabled:opacity-40 cursor-pointer"
          >
            {webRadio?.isSyncingIcons
              ? t("common.loading")
              : t("radioPopover.syncIconsBtn")}
          </button>
        </div>
        {webRadio?.syncMessage && (
          <div className="truncate px-0.5 text-[8.5px] text-zinc-400">
            {webRadio.syncMessage}
          </div>
        )}
      </div>
    </div>
  );

  const RightColumn = (
    <div className="space-y-2.5">
      {/* Visualizzazione card */}
      <div className="space-y-1">
        <div className="px-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
          {t("clock.displaySection")}
        </div>
        <div className="divide-y divide-white/8 overflow-hidden rounded-xl bg-[#222224]">
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                showAmbientBackdrop: !cardPrefs.showAmbientBackdrop,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("radioPopover.accentBgLabel")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showAmbientBackdrop} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                showStationGrid: !cardPrefs.showStationGrid,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("radioPopover.stationGridLabel")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showStationGrid} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeCardPrefs({
                showLiveLyrics: !cardPrefs.showLiveLyrics,
              })
            }
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[10.5px] font-medium text-zinc-100 transition hover:bg-white/5 cursor-pointer"
          >
            <span>{t("radioPopover.liveLyricsLabel")}</span>
            <PopoverToggleSwitch checked={cardPrefs.showLiveLyrics} />
          </button>
        </div>
      </div>

      {/* Elenco rapido stazioni */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
            {t("radioPopover.stationsSection")}
          </span>
          <span className="text-[9px] tabular-nums text-zinc-400">
            {allStations.filter((s) => s.enabled).length}/{allStations.length}
          </span>
        </div>
        <div className="max-h-28 divide-y divide-white/6 overflow-y-auto rounded-xl bg-[#222224]">
          {allStations.slice(0, 12).map((st) => (
            <div
              key={st.id}
              className="flex items-center justify-between gap-2 px-2 py-1"
            >
              <button
                type="button"
                onClick={() => {
                  onPauseForRadio?.();
                  void webRadio?.selectStation(st);
                }}
                className="min-w-0 flex-1 truncate text-left text-[9.5px] font-medium text-zinc-100 hover:text-[var(--wdi-accent)] cursor-pointer"
              >
                {st.name}
              </button>
              <button
                type="button"
                onClick={() => handleToggleStationEnabled(st.id)}
                aria-label={st.name}
                className="shrink-0 cursor-pointer"
              >
                <PopoverToggleSwitch checked={st.enabled} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {onOpenFullSettings && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenFullSettings();
          }}
          className="w-full rounded-xl bg-white/8 py-1.5 text-[10px] font-semibold text-zinc-200 transition hover:bg-white/15 hover:text-white cursor-pointer"
        >
          {t("weatherPopover.openFullSettings")}
        </button>
      )}
    </div>
  );

  return (
    <FloatingWidgetPopover
      title={t("radioPopover.title")}
      storageKey={WEBRADIO_POPOVER_POS_KEY}
      anchorRect={anchorRect}
      panelRect={panelRect}
      contentVersion={catalogResults.length}
      onClose={onClose}
    >
      {LeftColumn}
      {RightColumn}
    </FloatingWidgetPopover>
  );
};
