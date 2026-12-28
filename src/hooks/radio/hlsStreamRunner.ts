import type { MutableRefObject } from "react";
import type Hls from "hls.js";
import { describePlayError, isAbortError } from "../../utils/mp3FrameCore";
import { loadHlsConstructor } from "./hlsLoader";
import { HLS_WATCHDOG_MS } from "./radioTypes";

export interface StartHlsStreamParams {
  stationId: string;
  rawUrl: string;
  hlsUrl: string;
  token: number;
  viaProxy: boolean;
  attemptTokenRef: MutableRefObject<number>;
  playbackSeqRef: MutableRefObject<number>;
  triedProxyForUrlRef: MutableRefObject<Set<string>>;
  triedDirectForUrlRef: MutableRefObject<Set<string>>;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  hlsRef: MutableRefObject<Hls | null>;
  hlsLoadingRef: MutableRefObject<boolean>;
  currentAttemptUrlRef: MutableRefObject<string>;
  activePlaybackUrlRef: MutableRefObject<string>;
  usingProxyRef: MutableRefObject<boolean>;
  switchingCandidateRef: MutableRefObject<boolean>;
  lastFailureDetailRef: MutableRefObject<string>;
  connectTimerRef: MutableRefObject<number | null>;
  onAttemptFailureRef: MutableRefObject<(failedUrl: string, failedSeq: number) => void>;
  clearConnectTimer: () => void;
  teardownAudioInstance: () => void;
  ensureAudioElement: () => HTMLAudioElement;
  setErrorMsg: (msg: string | null) => void;
  setActiveStationId: (id: string | null) => void;
  setActiveStreamUrl: (url: string) => void;
  setIsBuffering: (val: boolean) => void;
}

export function startHlsStream({
  stationId,
  rawUrl,
  hlsUrl,
  token,
  viaProxy,
  attemptTokenRef,
  playbackSeqRef,
  triedProxyForUrlRef,
  triedDirectForUrlRef,
  audioRef,
  hlsRef,
  hlsLoadingRef,
  currentAttemptUrlRef,
  activePlaybackUrlRef,
  usingProxyRef,
  switchingCandidateRef,
  lastFailureDetailRef,
  connectTimerRef,
  onAttemptFailureRef,
  clearConnectTimer,
  teardownAudioInstance,
  ensureAudioElement,
  setErrorMsg,
  setActiveStationId,
  setActiveStreamUrl,
  setIsBuffering,
}: StartHlsStreamParams): void {
      if (token !== attemptTokenRef.current) return;
      const seq = ++playbackSeqRef.current;
      const lowRaw = rawUrl.toLowerCase();
      if (viaProxy) {
        triedProxyForUrlRef.current.add(lowRaw);
      } else {
        triedDirectForUrlRef.current.add(lowRaw);
      }
      clearConnectTimer();
      teardownAudioInstance();
      const audio = ensureAudioElement();
      setErrorMsg(null);
      setActiveStationId(stationId);
      setActiveStreamUrl(rawUrl);
      setIsBuffering(true);
      currentAttemptUrlRef.current = rawUrl;
      activePlaybackUrlRef.current = hlsUrl;
      usingProxyRef.current = viaProxy;
      switchingCandidateRef.current = true;
      lastFailureDetailRef.current = "";
      audio.volume = 1.0;

      connectTimerRef.current = window.setTimeout(() => {
        if (token !== attemptTokenRef.current || seq !== playbackSeqRef.current) {
          return;
        }
        if (!lastFailureDetailRef.current) {
          lastFailureDetailRef.current = `HLS: timeout dopo 15s (n=${audio.networkState}, r=${audio.readyState})`;
        }
        onAttemptFailureRef.current(rawUrl, seq);
      }, HLS_WATCHDOG_MS);

      const triggerPlay = () => {
        audio.play().catch((err: unknown) => {
          if (token !== attemptTokenRef.current || seq !== playbackSeqRef.current) {
            return;
          }
          if (isAbortError(err)) return;
          lastFailureDetailRef.current = describePlayError(err);
          onAttemptFailureRef.current(rawUrl, seq);
        });
      };

      hlsLoadingRef.current = true;
      void loadHlsConstructor()
        .then((HlsCtor) => {
          if (
            token !== attemptTokenRef.current ||
            seq !== playbackSeqRef.current ||
            audioRef.current !== audio
          ) {
            return;
          }
          hlsLoadingRef.current = false;

          if (HlsCtor.isSupported()) {
            // enableWorker: false e lowLatencyMode: false evitano blocchi su WebView2 con stream radio AAC/MP3
            const hls = new HlsCtor({
              enableWorker: false,
              lowLatencyMode: false,
              backBufferLength: 30,
            });
            let recoveredMediaOnce = false;
            let recoveredNetworkOnce = false;
            hlsRef.current = hls;
            hls.on(HlsCtor.Events.MANIFEST_PARSED, () => {
              if (
                token !== attemptTokenRef.current ||
                seq !== playbackSeqRef.current ||
                hlsRef.current !== hls
              ) {
                return;
              }
              triggerPlay();
            });
            hls.on(HlsCtor.Events.ERROR, (_evt, data) => {
              if (
                token !== attemptTokenRef.current ||
                seq !== playbackSeqRef.current ||
                hlsRef.current !== hls
              ) {
                return;
              }
              if (data.fatal) {
                if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && !recoveredNetworkOnce) {
                  recoveredNetworkOnce = true;
                  try {
                    hls.startLoad();
                    return;
                  } catch {
                    // Fallback standard al prossimo tentativo
                  }
                }
                if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && !recoveredMediaOnce) {
                  recoveredMediaOnce = true;
                  try {
                    hls.recoverMediaError();
                    return;
                  } catch {
                    // Fallback standard al prossimo tentativo
                  }
                }
                const httpCode = data.response?.code;
                const detail = data.details ? String(data.details) : String(data.type);
                lastFailureDetailRef.current = httpCode
                  ? `HLS HTTP ${httpCode} (${detail})`
                  : `HLS ${detail}`;
                onAttemptFailureRef.current(rawUrl, seq);
              }
            });
            hls.loadSource(hlsUrl);
            hls.attachMedia(audio);
            return;
          }

          if (audio.canPlayType("application/vnd.apple.mpegurl")) {
            audio.src = hlsUrl;
            triggerPlay();
            return;
          }

          onAttemptFailureRef.current(rawUrl, seq);
        })
        .catch((err: unknown) => {
          if (
            token !== attemptTokenRef.current ||
            seq !== playbackSeqRef.current ||
            audioRef.current !== audio
          ) {
            return;
          }
          hlsLoadingRef.current = false;
          if (audio.canPlayType("application/vnd.apple.mpegurl")) {
            audio.src = hlsUrl;
            triggerPlay();
            return;
          }
          lastFailureDetailRef.current = `HLS load: ${describePlayError(err)}`;
          onAttemptFailureRef.current(rawUrl, seq);
        });
}
