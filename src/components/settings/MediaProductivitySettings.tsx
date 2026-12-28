import React from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { GlassSlider } from "../ui/GlassSlider";
import { useI18n } from "../../i18n";
import { ToggleSwitch } from "./shared";
import type { SettingsSectionsContext } from "./context";

export const MediaProductivitySettings: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    handleSelectSection,
    mediaPrefs,
    updateMediaPrefs,
    detectedApps,
    refreshDetectedApps,
    toggleAppAllowed,
    volume,
    volumePrefs,
    updateVolumePrefs,
    setVolumePercent,
    toggleMute,
    meetings,
    toggleMicMute,
    launchMeetingPlatform,
    calendarPrefs,
    updateCalendarPrefs,
    toggleSingleCalendar,
    drivePrefs,
    updateDrivePrefs,
    recentFiles,
    recentFilesPrefs,
    updateRecentFilesPrefs,
    isRefreshingRecentFiles,
    refreshRecentFiles,
    openRecentFolder,
    filesSubmenu,
    setFilesSubmenu,
    toggleSingleSharedDrive,
    fileToolsPrefs,
    updateFileToolsPrefs,
    google,
    isGoogleSyncing,
    refreshGoogle,
    connectGoogle,
    setShowGoogleModal,
    setEditingOauth,
    openUrl
  } = ctx;

  return (
    <>
        {/* 3. WIDGET: MEDIA PLAYER */}
        {activeSection === "media" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("media.settings.edgeProgressBarTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("media.settings.edgeProgressBarDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(mediaPrefs.showEdgeProgressBar)}
                  aria-label={t("media.settings.edgeProgressBarTitle")}
                  onClick={() =>
                    updateMediaPrefs({
                      showEdgeProgressBar: !mediaPrefs.showEdgeProgressBar,
                    })
                  }
                  className="shrink-0 cursor-pointer"
                >
                  <ToggleSwitch checked={Boolean(mediaPrefs.showEdgeProgressBar)} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between gap-3 pt-3">
                <span className="text-[11px] opacity-65">
                  {t("media.settings.pillNoteBefore")}
                  <span className="font-semibold">{t("media.settings.pillNoteLink")}</span>
                  {t("media.settings.pillNoteAfter")}
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectSection("pills")}
                  className="shrink-0 rounded-lg bg-black/6 px-2.5 py-1 text-[10.5px] font-semibold transition hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 cursor-pointer"
                >
                  {t("media.settings.pillNoteButton")}
                </button>
              </div>

              <EtchedDivider />
              <div className="grid grid-cols-1 gap-3 pt-3.5 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-xs font-semibold">
                    {t("media.settings.karaokeHighlightTitle")}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "fill" as const, label: t("media.settings.karaokeHighlightFill") },
                      { id: "glow" as const, label: t("media.settings.karaokeHighlightGlow") },
                    ].map((opt) => {
                      const active =
                        (mediaPrefs.karaokeHighlightMode ?? "fill") === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            updateMediaPrefs({ karaokeHighlightMode: opt.id });
                          }}
                          style={
                            active
                              ? { backgroundColor: "var(--wdi-accent)" }
                              : undefined
                          }
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                            active
                              ? "text-white shadow-xs"
                              : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold">
                    {t("media.settings.karaokeFontSizeTitle")}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "sm" as const, label: t("media.settings.karaokeSizeSm") },
                      { id: "md" as const, label: t("media.settings.karaokeSizeMd") },
                      { id: "lg" as const, label: t("media.settings.karaokeSizeLg") },
                    ].map((sz) => {
                      const active =
                        (mediaPrefs.karaokeFontSize ?? "md") === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => {
                            updateMediaPrefs({ karaokeFontSize: sz.id });
                          }}
                          style={
                            active
                              ? { backgroundColor: "var(--wdi-accent)" }
                              : undefined
                          }
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                            active
                              ? "text-white shadow-xs"
                              : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                          }`}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <EtchedDivider />
              <div className="space-y-2 pt-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold">
                      {t("media.settings.lyricsOffsetTitle")}
                    </div>
                    <div className="text-[11px] opacity-60">
                      {t("media.settings.lyricsOffsetDesc")}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{
                        backgroundColor: "var(--wdi-accent-soft)",
                        color: "var(--wdi-accent)",
                      }}
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                    >
                      {(mediaPrefs.lyricsOffsetMs ?? 0) > 0
                        ? `+${((mediaPrefs.lyricsOffsetMs ?? 0) / 1000).toFixed(2)}s`
                        : `${((mediaPrefs.lyricsOffsetMs ?? 0) / 1000).toFixed(2)}s`}
                    </span>
                    {(mediaPrefs.lyricsOffsetMs ?? 0) !== 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateMediaPrefs({ lyricsOffsetMs: 0 });
                        }}
                        className="rounded-lg border border-zinc-200 px-2 py-0.5 text-[10.5px] font-semibold opacity-75 hover:opacity-100 dark:border-zinc-700 cursor-pointer"
                      >
                        {t("media.settings.lyricsOffsetReset")}
                      </button>
                    )}
                  </div>
                </div>

                <GlassSlider
                  min={-3000}
                  max={3000}
                  step={250}
                  value={mediaPrefs.lyricsOffsetMs ?? 0}
                  onChange={(val) => updateMediaPrefs({ lyricsOffsetMs: val })}
                  size="md"
                  formatValue={(v) => (v > 0 ? `+${(v / 1000).toFixed(2)}s` : `${(v / 1000).toFixed(2)}s`)}
                  ariaLabel={t("media.settings.lyricsOffsetAria")}
                />
              </div>
            </section>

            <section className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                  {t("media.settings.webRadioHeading")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleSelectSection("radio")}
                style={{
                  backgroundColor: "var(--wdi-accent-soft)",
                  color: "var(--wdi-accent)",
                }}
                className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition hover:opacity-85 cursor-pointer"
              >
                {t("media.settings.manageWebRadio")}
              </button>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
                    {t("media.settings.playersHeading")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={refreshDetectedApps}
                  className="wdi-accent-chip wdi-accent-chip-hover rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                >
                  {t("media.settings.scanNow")}
                </button>
              </div>

              {detectedApps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs opacity-65 dark:border-zinc-700">
                  {t("media.settings.noPlayers")}
                </div>
              ) : (
                <div className="space-y-2">
                  {detectedApps.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => toggleAppAllowed(app.id, !app.enabled)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:bg-zinc-800/70 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold">
                            {app.displayName}
                          </span>
                          {app.isActiveSession && (
                            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-600 dark:text-emerald-300">
                              {t("media.settings.playerActiveBadge")}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] opacity-60">
                          {app.sourceDetail}
                        </div>
                      </div>
                      <ToggleSwitch checked={app.enabled} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 4. WIDGET: CONTROLLI VOLUME */}
        {activeSection === "volume" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold">{t("settings.volume.masterLevel")}</span>
                  <span className="font-bold tabular-nums wdi-accent-text">
                    {volume ? (volume.isMuted ? t("settings.volume.muted") : `${volume.volumePercent}%`) : "--%"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!volume}
                    onClick={toggleMute}
                    className="wdi-accent-chip wdi-accent-chip-hover rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    {volume?.isMuted ? t("settings.volume.unmute") : t("settings.volume.mute")}
                  </button>
                  <GlassSlider
                    min={0}
                    max={100}
                    disabled={!volume}
                    value={volume ? (volume.isMuted ? 0 : volume.volumePercent) : 0}
                    onChange={setVolumePercent}
                    size="md"
                    formatValue={(v) => `${v}%`}
                    ariaLabel={t("settings.volume.sliderAria")}
                    className="flex-1"
                  />
                </div>
              </div>

              <EtchedDivider />
              <div className="pt-3">
                <div className="mb-2 text-xs font-semibold">
                  {t("settings.volume.wheelStepTitle")}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[2, 5, 10].map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => updateVolumePrefs({ wheelStep: step })}
                      className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                        volumePrefs.wheelStep === step
                          ? "wdi-accent-solid shadow-sm"
                          : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      {t("settings.volume.wheelStepItem", { step })}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 4B. WIDGET: RIUNIONI & PRIVACY */}
        {activeSection === "meetings" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] opacity-65">
                  {t("settings.meetings.pillNoteBefore")}<span className="font-semibold">{t("settings.meetings.pillNoteLink")}</span>{t("settings.meetings.pillNoteAfter")}
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectSection("pills")}
                  className="shrink-0 rounded-lg bg-black/6 px-2.5 py-1 text-[10.5px] font-semibold transition hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 cursor-pointer"
                >
                  {t("media.settings.pillNoteButton")}
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.meetings.defaultMic")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {!meetings.micAvailable
                      ? t("settings.meetings.noMic")
                      : meetings.micMuted
                      ? t("settings.meetings.micMutedState")
                      : meetings.micInUse
                      ? t("settings.meetings.micInUseBy", { apps: meetings.micApps.join(", ") })
                      : t("settings.meetings.micReady")}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!meetings.micAvailable}
                  onClick={toggleMicMute}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 cursor-pointer ${
                    meetings.micMuted
                      ? "bg-rose-500 text-white hover:bg-rose-600"
                      : "wdi-accent-chip wdi-accent-chip-hover"
                  }`}
                >
                  {meetings.micMuted ? t("settings.meetings.unmuteMic") : t("settings.meetings.muteMic")}
                </button>
              </div>

              <EtchedDivider />
              <div className="pt-3">
                <div className="mb-2 text-xs font-semibold">
                  {t("settings.meetings.quickLaunchTitle")}
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => launchMeetingPlatform("zoom")}
                    className="rounded-xl border wdi-accent-tile py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    {t("settings.meetings.openZoom")}
                  </button>
                  <button
                    type="button"
                    onClick={() => launchMeetingPlatform("meet")}
                    className="rounded-xl border wdi-accent-tile py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    {t("settings.meetings.newMeet")}
                  </button>
                  <button
                    type="button"
                    onClick={() => launchMeetingPlatform("teams")}
                    className="rounded-xl border wdi-accent-tile py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    {t("settings.meetings.openTeams")}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 5. WIDGET: GOOGLE CALENDAR */}
        {activeSection === "calendar" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.calendar.showPastTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.calendar.showPastDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateCalendarPrefs({
                      showPastEvents: !calendarPrefs.showPastEvents,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={calendarPrefs.showPastEvents} />
                </button>
              </div>

              <EtchedDivider />
              <div className="pt-3">
                <div className="mb-2 text-xs font-semibold">
                  {t("settings.calendar.maxItemsTitle")}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[3, 4, 6, 8, 10].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => updateCalendarPrefs({ maxItems: count })}
                      className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                        calendarPrefs.maxItems === count
                          ? "wdi-accent-solid shadow-sm"
                          : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <EtchedDivider />
              <div className="pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold">
                      {t("settings.calendar.reminderTitle")}
                    </div>
                    <div className="text-[11px] opacity-60">
                      {t("settings.calendar.reminderDesc")}
                    </div>
                  </div>
                  <span className="rounded-full wdi-accent-chip px-2 py-0.5 text-[10.5px] font-bold">
                    {calendarPrefs.reminderMinutes ?? 2} min
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([2, 5, 10, 15] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => updateCalendarPrefs({ reminderMinutes: mins })}
                      className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                        (calendarPrefs.reminderMinutes ?? 2) === mins
                          ? "wdi-accent-solid shadow-sm"
                          : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              {google.authenticated && (
                <>
                <EtchedDivider />
                <div className="space-y-2.5 pt-3">
                  <div>
                    <div className="text-xs font-semibold">
                      {t("settings.calendar.secondaryTitle")}
                    </div>
                    <div className="text-[11px] opacity-60">
                      {t("settings.calendar.secondaryDesc")}
                    </div>
                  </div>
                  {google.hasCalendarListAccess === false && (
                    <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[10.5px] font-medium text-amber-900 dark:text-amber-200">
                      {t("settings.calendar.missingScopeBefore")}<span className="font-bold">{t("settings.googleModal.reconnect")}</span>{t("settings.calendar.missingScopeAfter")}
                    </div>
                  )}
                  {(google.calendars ?? []).length > 0 && (
                    <div className="space-y-1.5">
                      {(google.calendars ?? []).map((cal) => {
                        const keyId = cal.primary ? "primary" : cal.id;
                        const activeIds = google.enabledCalendarIds;
                        const checked =
                          activeIds === null || activeIds === undefined
                            ? cal.selected || cal.primary
                            : activeIds.includes(cal.id) || (cal.primary && activeIds.includes("primary"));
                        return (
                          <button
                            key={cal.id}
                            type="button"
                            onClick={() => toggleSingleCalendar(keyId)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-left transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:bg-zinc-800/70 cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                style={{ backgroundColor: cal.backgroundColor || "#6366f1" }}
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                              />
                              <span className="truncate text-xs font-semibold">
                                {cal.summary}
                              </span>
                              {cal.primary && (
                                <span className="shrink-0 rounded wdi-accent-chip px-1.5 py-0.2 text-[9px] font-bold">
                                  {t("settings.calendar.primaryBadge")}
                                </span>
                              )}
                            </div>
                            <ToggleSwitch checked={checked} size="sm" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                </>
              )}

            </section>
          </div>
        )}

        {/* 6. WIDGET: FILE RECENTI & GOOGLE DRIVE (CON SOTTOMENU GOOGLE DRIVE) */}
        {activeSection === "drive" && selectedPluginObj && (
          <div className="w-full space-y-5">
            {/* Selettore unico condiviso per File Recenti Windows e Google Drive */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-2.5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.drive.maxItemsTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.drive.maxItemsDesc")}
                  </div>
                </div>
                <span className="rounded-full wdi-accent-chip px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                  {t("settings.drive.filesCount", { count: recentFilesPrefs.maxItems })}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[2, 3, 4, 6, 8].map((count) => {
                  const active =
                    recentFilesPrefs.maxItems === count &&
                    drivePrefs.maxItems === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => {
                        updateRecentFilesPrefs({ maxItems: count });
                        updateDrivePrefs({ maxItems: count });
                      }}
                      className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "wdi-accent-solid shadow-sm"
                          : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      {t("settings.drive.filesCount", { count })}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Sottomenu di navigazione: File Recenti (Dispositivo) / Google Drive */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-100/90 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => {
                  setFilesSubmenu("local");
                  refreshRecentFiles();
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                  filesSubmenu === "local"
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                <span>{t("settings.drive.tabLocal")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilesSubmenu("drive");
                  if (google.authenticated) refreshGoogle();
                }}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                  filesSubmenu === "drive"
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                <span>Google Drive</span>
              </button>
            </div>

            {/* SOTTOMENU 1: FILE RECENTI APERTI SUL DISPOSITIVO */}
            {filesSubmenu === "local" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">
                      {t("settings.drive.localHeading")}
                    </div>
                    <div className="truncate font-mono text-[10.5px] opacity-60">
                      {recentFiles.folderPath || "%APPDATA%\Microsoft\Windows\Recent"}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={refreshRecentFiles}
                      className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                    >
                      {isRefreshingRecentFiles ? t("settings.drive.refreshing") : t("common.refresh")}
                    </button>
                    <button
                      type="button"
                      onClick={openRecentFolder}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
                    >
                      {t("settings.drive.openFolder")}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* SOTTOMENU 2: GOOGLE DRIVE & SELEZIONE PUNTUALE DRIVE CONDIVISI */}
            {filesSubmenu === "drive" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold">
                      {t("settings.drive.includeSharedTitle")}
                    </div>
                    <div className="text-[11px] opacity-60">
                      {t("settings.drive.includeSharedDesc")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDrivePrefs({
                        includeSharedDrives: !drivePrefs.includeSharedDrives,
                      })
                    }
                    className="cursor-pointer"
                  >
                    <ToggleSwitch checked={drivePrefs.includeSharedDrives} />
                  </button>
                </div>

                {!google.authenticated && (
                  <>
                  <EtchedDivider />
                  <div className="flex items-center justify-between gap-3 pt-3">
                    <div className="text-[11px] opacity-70">
                      {t("settings.drive.connectHint")}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!google.hasClientCredentials) {
                          setEditingOauth(true);
                          setShowGoogleModal(true);
                        } else {
                          connectGoogle();
                        }
                      }}
                      className="shrink-0 rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                    >
                      {t("settings.pills.connectGoogle")}
                    </button>
                  </div>
                  </>
                )}

                {/* Selezione puntuale dei singoli Drive condivisi */}
                {google.authenticated && drivePrefs.includeSharedDrives && (
                  <>
                  <EtchedDivider />
                  <div className="space-y-2.5 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold">
                          {t("settings.drive.sharedHeading")}
                        </div>
                        <div className="text-[11px] opacity-60">
                          {google.sharedDrives.length === 0
                            ? t("settings.drive.noSharedDrives")
                            : (() => {
                                const activeCount =
                                  drivePrefs.enabledSharedDriveIds === null
                                    ? google.sharedDrives.length
                                    : google.sharedDrives.filter((d) =>
                                        drivePrefs.enabledSharedDriveIds?.includes(
                                          d.id
                                        )
                                      ).length;
                                return t("settings.drive.sharedSelectedCount", { active: activeCount, total: google.sharedDrives.length });
                              })()}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={refreshGoogle}
                          disabled={isGoogleSyncing}
                          className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold opacity-85 transition hover:bg-zinc-100 hover:opacity-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
                        >
                          {isGoogleSyncing ? t("settings.drive.refreshing") : t("common.refresh")}
                        </button>
                        {google.sharedDrives.length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                updateDrivePrefs({ enabledSharedDriveIds: null })
                              }
                              className="rounded-lg wdi-accent-chip wdi-accent-chip-hover px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer"
                            >
                              {t("settings.drive.selectAll")}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateDrivePrefs({ enabledSharedDriveIds: [] })
                              }
                              className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold opacity-80 transition hover:bg-zinc-100 hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
                            >
                              {t("settings.drive.deselectAll")}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {(google.sharedDrivesError || google.driveError) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                        <span className="min-w-0 flex-1">
                          {google.sharedDrivesError || google.driveError}
                        </span>
                        <button
                          type="button"
                          disabled={google.authInProgress}
                          onClick={connectGoogle}
                          className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[10.5px] font-bold text-amber-900 transition hover:bg-amber-500/30 disabled:opacity-50 dark:text-amber-100 cursor-pointer"
                        >
                          {t("settings.googleModal.reconnect")}
                        </button>
                      </div>
                    )}

                    {google.sharedDrives.length > 0 && (
                      <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                        {google.sharedDrives.map((sd) => {
                          const isChecked =
                            drivePrefs.enabledSharedDriveIds === null ||
                            drivePrefs.enabledSharedDriveIds.includes(sd.id);
                          return (
                            <div
                              key={sd.id}
                              onClick={() => toggleSingleSharedDrive(sd.id)}
                              className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition cursor-pointer ${
                                isChecked
                                  ? "wdi-accent-border-strong wdi-accent-soft"
                                  : "border-zinc-200/80 bg-zinc-50/70 opacity-75 hover:opacity-100 dark:border-zinc-800 dark:bg-zinc-950/50"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <svg
                                  className="h-4 w-4 shrink-0 text-current opacity-80"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
                                  />
                                  <path
                                    strokeLinecap="round"
                                    d="M9 13h6M12 10v6"
                                  />
                                </svg>
                                <span className="truncate text-xs font-semibold">
                                  {sd.name}
                                </span>
                              </div>

                              <ToggleSwitch checked={isChecked} />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  </>
                )}

                <EtchedDivider />
                <div className="flex items-center justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => openUrl("https://drive.google.com")}
                    className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    {t("settings.drive.openDrive")}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}

        {/* 6C. WIDGET: STRUMENTI FILE & UFFICIO */}
        {activeSection === "filetools" && selectedPluginObj && (
          <div className="w-full space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-lg font-bold">{t("plugins.filetools")}</h1>
              </div>
            </div>

            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{t("settings.filetools.scaleTitle")}</span>
                  <span className="tabular-nums opacity-75">
                    {fileToolsPrefs.defaultScalePercent}%
                  </span>
                </div>
                <GlassSlider
                  min={10}
                  max={100}
                  step={5}
                  value={fileToolsPrefs.defaultScalePercent}
                  onChange={(val) => updateFileToolsPrefs({ defaultScalePercent: val })}
                  size="md"
                  formatValue={(v) => `${v}%`}
                  ariaLabel={t("settings.filetools.scaleTitle")}
                />
              </div>

              <EtchedDivider />
              <div className="space-y-1.5 pt-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{t("settings.filetools.qualityTitle")}</span>
                  <span className="tabular-nums opacity-75">
                    {fileToolsPrefs.defaultQualityPercent}%
                  </span>
                </div>
                <GlassSlider
                  min={15}
                  max={100}
                  step={5}
                  value={fileToolsPrefs.defaultQualityPercent}
                  onChange={(val) => updateFileToolsPrefs({ defaultQualityPercent: val })}
                  size="md"
                  formatValue={(v) => `${v}%`}
                  ariaLabel={t("settings.filetools.qualityAria")}
                />
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.filetools.jpegConvertTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.filetools.jpegConvertDesc")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateFileToolsPrefs({
                      defaultConvertToJpeg: !fileToolsPrefs.defaultConvertToJpeg,
                    })
                  }
                  className="cursor-pointer"
                >
                  <ToggleSwitch checked={fileToolsPrefs.defaultConvertToJpeg} />
                </button>
              </div>

              <EtchedDivider />
              <div className="flex items-center justify-between pt-3">
                <div>
                  <div className="text-xs font-semibold">
                    {t("settings.filetools.pdfPageTitle")}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {t("settings.filetools.pdfPageDesc")}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateFileToolsPrefs({ defaultPdfPageMode: "a4" })
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      fileToolsPrefs.defaultPdfPageMode === "a4"
                        ? "wdi-accent-solid"
                        : "border border-zinc-200 dark:border-zinc-700"
                    }`}
                  >
                    A4
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateFileToolsPrefs({ defaultPdfPageMode: "fit" })
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      fileToolsPrefs.defaultPdfPageMode === "fit"
                        ? "wdi-accent-solid"
                        : "border border-zinc-200 dark:border-zinc-700"
                    }`}
                  >
                    {t("settings.filetools.pdfFit")}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

    </>
  );
};
