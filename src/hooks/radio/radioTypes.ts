import type {
  LyricsPayload,
  RadioNowPlayingPayload,
} from "../../types/plugins";
import { isLoopbackStreamUrl } from "../../utils/webRadio";

export interface RadioProxyUrls {
  streamProxyUrl: string;
  hlsProxyUrl: string;
}

export interface RadioStreamHlsEvent {
  stationId: string;
  rawUrl: string;
  finalUrl: string;
  hlsProxyUrl: string;
}

export interface HlsRedirectInfo {
  finalUrl: string;
  hlsProxyUrl: string;
}

export interface RadioNowPlayingExtended extends RadioNowPlayingPayload {
  album?: string | null;
  durationSec?: number | null;
}

export interface RadioStreamProbeResult {
  ok: boolean;
  status: number | null;
  contentType: string | null;
  finalUrl: string | null;
  isHls: boolean;
  error: string | null;
}

export const PROXY_WATCHDOG_MS = 10_000;
export const DIRECT_WATCHDOG_MS = 6_000;
export const HLS_WATCHDOG_MS = 15_000;
export const DATA_READY_TO_PLAY_MS = 5_000;
export const MSE_WATCHDOG_MS = 6_000;
export const WEBAUDIO_FIRST_BUFFER_BYTES = 16_384;
export const WEBAUDIO_STEADY_BUFFER_BYTES = 24_576;
export const WEBAUDIO_WATCHDOG_MS = 7_000;
export const MSE_MAX_BUFFER_AHEAD_KEEP_SEC = 15;
export const MSE_TRIM_TRIGGER_SEC = 28;
export const WAITING_RECOVERY_MS = 10_000;
export const STABLE_PLAYBACK_RESET_MS = 15_000;
export const AUTO_RECONNECT_DELAY_MS = 600;
export const MAX_STREAM_AUTO_RECONNECTS = 2;

export const isLoopbackUrl = isLoopbackStreamUrl;

export function getMp3CodecProbeSummary(): string {
  try {
    const a = document.createElement("audio");
    const cp = a.canPlayType("audio/mpeg") || "no";
    const mse =
      typeof MediaSource !== "undefined" &&
      typeof MediaSource.isTypeSupported === "function" &&
      MediaSource.isTypeSupported("audio/mpeg")
        ? "yes"
        : "no";
    return `canPlay=${cp}, mse=${mse}`;
  } catch {
    return "probe=n/d";
  }
}

export function isPlainHttpStreamUrl(url: string): boolean {
  const clean = url.trim();
  return /^http:\/\//i.test(clean) && !isLoopbackUrl(clean);
}

export const EMPTY_RADIO_LYRICS: LyricsPayload = {
  trackKey: "",
  status: "idle",
  instrumental: false,
  sourceTitle: null,
  sourceArtist: null,
  lines: [],
};
