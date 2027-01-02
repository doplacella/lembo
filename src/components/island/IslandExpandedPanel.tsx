import React, { Suspense } from "react";
import { EtchedDivider } from "../ui/EtchedDivider";
import { useI18n } from "../../i18n";
import { PanelErrorBoundary } from "../ui/PanelErrorBoundary";
import { motion } from "motion/react";
import type { PluginId } from "../../types/plugins";
import type { getContentMotionProps } from "../../utils/motionPresets";
import { DashboardExpandedCard } from "../plugins/DashboardWidget";
import type { MediaExpandedCard } from "../plugins/MediaWidget";
import type { SystemTelemetryExpandedCard } from "../plugins/SystemTelemetryWidget";
import type { VolumeExpandedCard } from "../plugins/VolumeWidget";
import type { WeatherExpandedCard } from "../plugins/WeatherWidget";
import type { MeetingsExpandedCard } from "../plugins/MeetingsWidget";
import type { ContactsExpandedCard } from "../plugins/WhatsAppWidget";
import type { CalendarExpandedCard } from "../plugins/CalendarWidget";
import type { DriveExpandedCard } from "../plugins/DriveWidget";
import type { FileToolsExpandedCard } from "../plugins/FileToolsWidget";
import type { ScreenshotExpandedCard } from "../plugins/ScreenshotWidget";
import type { ClipboardDropShelfExpandedCard } from "../plugins/ClipboardDropShelfWidget";
import type { QuickActionsExpandedCard } from "../plugins/QuickActionsWidget";
import type { SpotlightExpandedCard } from "../plugins/SpotlightWidget";
import type { FocusExpandedCard } from "../plugins/FocusWidget";
import type { TranslatorExpandedCard } from "../plugins/TranslatorWidget";
import type { NewsExpandedCard } from "../plugins/NewsWidget";
import type { FeedbackSupportExpandedCard } from "../plugins/FeedbackSupportWidget";

const LazyMediaExpandedCard = React.lazy(() =>
  import("../plugins/MediaWidget").then((m) => ({
    default: m.MediaExpandedCard,
  }))
);
const LazySystemTelemetryExpandedCard = React.lazy(() =>
  import("../plugins/SystemTelemetryWidget").then((m) => ({
    default: m.SystemTelemetryExpandedCard,
  }))
);
const LazyVolumeExpandedCard = React.lazy(() =>
  import("../plugins/VolumeWidget").then((m) => ({
    default: m.VolumeExpandedCard,
  }))
);
const LazyWeatherExpandedCard = React.lazy(() =>
  import("../plugins/WeatherWidget").then((m) => ({
    default: m.WeatherExpandedCard,
  }))
);
const LazyMeetingsExpandedCard = React.lazy(() =>
  import("../plugins/MeetingsWidget").then((m) => ({
    default: m.MeetingsExpandedCard,
  }))
);
const LazyContactsExpandedCard = React.lazy(() =>
  import("../plugins/WhatsAppWidget").then((m) => ({
    default: m.ContactsExpandedCard,
  }))
);
const LazyCalendarExpandedCard = React.lazy(() =>
  import("../plugins/CalendarWidget").then((m) => ({
    default: m.CalendarExpandedCard,
  }))
);
const LazyDriveExpandedCard = React.lazy(() =>
  import("../plugins/DriveWidget").then((m) => ({
    default: m.DriveExpandedCard,
  }))
);
const LazyFileToolsExpandedCard = React.lazy(() =>
  import("../plugins/FileToolsWidget").then((m) => ({
    default: m.FileToolsExpandedCard,
  }))
);
const LazyScreenshotExpandedCard = React.lazy(() =>
  import("../plugins/ScreenshotWidget").then((m) => ({
    default: m.ScreenshotExpandedCard,
  }))
);
const LazyClipboardDropShelfExpandedCard = React.lazy(() =>
  import("../plugins/ClipboardDropShelfWidget").then((m) => ({
    default: m.ClipboardDropShelfExpandedCard,
  }))
);
const LazyQuickActionsExpandedCard = React.lazy(() =>
  import("../plugins/QuickActionsWidget").then((m) => ({
    default: m.QuickActionsExpandedCard,
  }))
);
const LazySpotlightExpandedCard = React.lazy(() =>
  import("../plugins/SpotlightWidget").then((m) => ({
    default: m.SpotlightExpandedCard,
  }))
);
const LazyFocusExpandedCard = React.lazy(() =>
  import("../plugins/FocusWidget").then((m) => ({
    default: m.FocusExpandedCard,
  }))
);
const LazyTranslatorExpandedCard = React.lazy(() =>
  import("../plugins/TranslatorWidget").then((m) => ({
    default: m.TranslatorExpandedCard,
  }))
);
const LazyNewsExpandedCard = React.lazy(() =>
  import("../plugins/NewsWidget").then((m) => ({
    default: m.NewsExpandedCard,
  }))
);
const LazyFeedbackSupportExpandedCard = React.lazy(() =>
  import("../plugins/FeedbackSupportWidget").then((m) => ({
    default: m.FeedbackSupportExpandedCard,
  }))
);

const PanelLoadingFallback: React.FC = () => {
  const { t } = useI18n();
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t("ui.loadingPanel")}
      className="flex h-24 w-full items-center justify-center"
    >
      <span className="wdi-accent-spinner h-4 w-4 animate-spin rounded-full border-2 border-black/15 dark:border-white/20" />
    </div>
  );
};

export interface IslandExpandedPanelProps {
  activePlugin: PluginId;
  contentMotion: ReturnType<typeof getContentMotionProps>;
  setExpandedInnerEl: (el: HTMLDivElement | null) => void;
  hideTopDivider?: boolean;
  uniformHeightPx?: number | null;
  dashboardProps: React.ComponentProps<typeof DashboardExpandedCard>;
  mediaProps: React.ComponentProps<typeof MediaExpandedCard>;
  spotlightProps: React.ComponentProps<typeof SpotlightExpandedCard>;
  volumeProps: React.ComponentProps<typeof VolumeExpandedCard>;
  meetingsProps: React.ComponentProps<typeof MeetingsExpandedCard>;
  calendarProps: React.ComponentProps<typeof CalendarExpandedCard>;
  fileToolsProps: React.ComponentProps<typeof FileToolsExpandedCard>;
  driveProps: React.ComponentProps<typeof DriveExpandedCard>;
  screenshotProps: React.ComponentProps<typeof ScreenshotExpandedCard>;
  clipboardProps: React.ComponentProps<typeof ClipboardDropShelfExpandedCard>;
  notesProps: React.ComponentProps<typeof FocusExpandedCard>;
  translatorProps: React.ComponentProps<typeof TranslatorExpandedCard>;
  newsProps: React.ComponentProps<typeof NewsExpandedCard>;
  weatherProps: React.ComponentProps<typeof WeatherExpandedCard>;
  contactsProps: React.ComponentProps<typeof ContactsExpandedCard>;
  quickActionsProps: React.ComponentProps<typeof QuickActionsExpandedCard>;
  telemetryProps: React.ComponentProps<typeof SystemTelemetryExpandedCard>;
  supportProps: React.ComponentProps<typeof FeedbackSupportExpandedCard>;
}

export const IslandExpandedPanel: React.FC<IslandExpandedPanelProps> = ({
  activePlugin,
  contentMotion,
  setExpandedInnerEl,
  hideTopDivider = false,
  uniformHeightPx = null,
  dashboardProps,
  mediaProps,
  spotlightProps,
  volumeProps,
  meetingsProps,
  calendarProps,
  fileToolsProps,
  driveProps,
  screenshotProps,
  clipboardProps,
  notesProps,
  translatorProps,
  newsProps,
  weatherProps,
  contactsProps,
  quickActionsProps,
  telemetryProps,
  supportProps,
}) => {
  const hasUniformHeight = uniformHeightPx !== null && uniformHeightPx > 0;
  return (
    <motion.div
      key={activePlugin}
      ref={setExpandedInnerEl}
      initial={contentMotion.initial}
      animate={contentMotion.animate}
      transition={contentMotion.transition}
      style={hasUniformHeight ? { height: `${uniformHeightPx}px` } : undefined}
      className={
        hasUniformHeight
          ? "flex w-full flex-col overflow-y-auto overflow-x-hidden px-3.5 pb-3.5 pt-0.5"
          : "w-full px-3.5 pb-3.5 pt-0.5"
      }
    >
      <div className={hasUniformHeight ? "my-auto w-full shrink-0" : "w-full"}>
        {!hideTopDivider && <EtchedDivider className="mb-2" />}

        <PanelErrorBoundary panelName={activePlugin} resetKey={activePlugin}>
          <Suspense fallback={<PanelLoadingFallback />}>
          {activePlugin === "dashboard" && <DashboardExpandedCard {...dashboardProps} />}
          {activePlugin === "media" && <LazyMediaExpandedCard {...mediaProps} />}
          {activePlugin === "spotlight" && <LazySpotlightExpandedCard {...spotlightProps} />}
          {activePlugin === "volume" && <LazyVolumeExpandedCard {...volumeProps} />}
          {activePlugin === "meetings" && <LazyMeetingsExpandedCard {...meetingsProps} />}
          {activePlugin === "calendar" && <LazyCalendarExpandedCard {...calendarProps} />}
          {activePlugin === "filetools" && <LazyFileToolsExpandedCard {...fileToolsProps} />}
          {activePlugin === "drive" && <LazyDriveExpandedCard {...driveProps} />}
          {activePlugin === "screenshot" && <LazyScreenshotExpandedCard {...screenshotProps} />}
          {activePlugin === "clipboard" && <LazyClipboardDropShelfExpandedCard {...clipboardProps} />}
          {activePlugin === "notes" && <LazyFocusExpandedCard {...notesProps} />}
          {activePlugin === "translator" && <LazyTranslatorExpandedCard {...translatorProps} />}
          {activePlugin === "news" && <LazyNewsExpandedCard {...newsProps} />}
          {activePlugin === "weather" && <LazyWeatherExpandedCard {...weatherProps} />}
          {activePlugin === "whatsapp" && <LazyContactsExpandedCard {...contactsProps} />}
          {activePlugin === "quickactions" && <LazyQuickActionsExpandedCard {...quickActionsProps} />}
          {activePlugin === "sysmon" && <LazySystemTelemetryExpandedCard {...telemetryProps} />}
          {activePlugin === "support" && <LazyFeedbackSupportExpandedCard {...supportProps} />}
          </Suspense>
        </PanelErrorBoundary>
      </div>
    </motion.div>
  );
};
