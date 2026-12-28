import type { MutableRefObject } from "react";
import {
  concatUint8,
  describePlayError,
  extractAlignedMp3Chunk,
  toExactArrayBuffer,
} from "../../utils/mp3FrameCore";
import {
  STABLE_PLAYBACK_RESET_MS,
  WEBAUDIO_FIRST_BUFFER_BYTES,
  WEBAUDIO_STEADY_BUFFER_BYTES,
  WEBAUDIO_WATCHDOG_MS,
} from "./radioTypes";

export interface WebAudioMp3PipelineParams {
  rawUrl: string;
  playbackUrl: string;
  token: number;
  seq: number;
  existingReader: ReadableStreamDefaultReader<Uint8Array> | null;
  abortCtrl: AbortController;
  attemptTokenRef: MutableRefObject<number>;
  playbackSeqRef: MutableRefObject<number>;
  webAudioCtxRef: MutableRefObject<AudioContext | null>;
  webAudioNodesRef: MutableRefObject<Set<AudioBufferSourceNode>>;
  webAudioActiveRef: MutableRefObject<boolean>;
  isFiniteResponseRef: MutableRefObject<boolean>;
  isFinitePlaybackRef: MutableRefObject<boolean>;
  hasConfirmedPlayingRef: MutableRefObject<boolean>;
  switchingCandidateRef: MutableRefObject<boolean>;
  waitingForBgLookupRef: MutableRefObject<boolean>;
  lastMediaErrorCodeRef: MutableRefObject<number | undefined>;
  lastFailureDetailRef: MutableRefObject<string>;
  failureTrailRef: MutableRefObject<string[]>;
  stablePlaybackTimerRef: MutableRefObject<number | null>;
  autoReconnectCountRef: MutableRefObject<number>;
  onAttemptFailureRef: MutableRefObject<(failedUrl: string, failedSeq: number) => void>;
  clearConnectTimer: () => void;
  clearRecoveryTimers: () => void;
  setIsPlaying: (val: boolean) => void;
  setIsBuffering: (val: boolean) => void;
  setErrorMsg: (msg: string | null) => void;
}

export async function runWebAudioMp3Pipeline({
  rawUrl,
  playbackUrl,
  token,
  seq,
  existingReader,
  abortCtrl,
  attemptTokenRef,
  playbackSeqRef,
  webAudioCtxRef,
  webAudioNodesRef,
  webAudioActiveRef,
  isFiniteResponseRef,
  isFinitePlaybackRef,
  hasConfirmedPlayingRef,
  switchingCandidateRef,
  waitingForBgLookupRef,
  lastMediaErrorCodeRef,
  lastFailureDetailRef,
  failureTrailRef,
  stablePlaybackTimerRef,
  autoReconnectCountRef,
  onAttemptFailureRef,
  clearConnectTimer,
  clearRecoveryTimers,
  setIsPlaying,
  setIsBuffering,
  setErrorMsg,
}: WebAudioMp3PipelineParams): Promise<boolean> {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) {
        lastFailureDetailRef.current = "WebAudio: AudioContext non disponibile";
        return false;
      }

      let reader = existingReader;
      if (!reader) {
        const resp = await fetch(playbackUrl, {
          signal: abortCtrl.signal,
          cache: "no-store",
        });
        if (!resp.ok || !resp.body) {
          lastFailureDetailRef.current = `WebAudio: HTTP ${resp.status}`;
          return false;
        }
        reader = resp.body.getReader();
      }

      const ctx = new AudioCtxCtor();
      webAudioCtxRef.current = ctx;
      webAudioActiveRef.current = true;
      const gain = ctx.createGain();
      gain.gain.value = 1.0;
      gain.connect(ctx.destination);
      void ctx.resume().catch(() => {});

      const isActive = () =>
        token === attemptTokenRef.current &&
        seq === playbackSeqRef.current &&
        webAudioCtxRef.current === ctx &&
        !abortCtrl.signal.aborted;

      let acc = new Uint8Array(0);
      let startedPlayback = false;
      let nextStartTime = 0;
      let watchdogTimer: number | null = window.setTimeout(() => {
        if (!isActive() || startedPlayback) return;
        lastFailureDetailRef.current = "WebAudio: timeout decodifica MP3 dopo 7s";
        abortCtrl.abort();
      }, WEBAUDIO_WATCHDOG_MS);

      const clearWaTimer = () => {
        if (watchdogTimer !== null) {
          window.clearTimeout(watchdogTimer);
          watchdogTimer = null;
        }
      };

      try {
        while (isActive()) {
          const { done, value } = await reader.read();
          if (!isActive()) break;
          if (done) {
            if (startedPlayback) {
              console.info("[WebRadio] WebAudio EOF", {
                url: rawUrl,
                finite: isFiniteResponseRef.current,
              });
              if (isFinitePlaybackRef.current) {
                clearConnectTimer();
                clearRecoveryTimers();
                hasConfirmedPlayingRef.current = false;
                setIsPlaying(false);
                setIsBuffering(false);
                setErrorMsg(null);
                return true;
              }
              if (isFiniteResponseRef.current) {
                hasConfirmedPlayingRef.current = false;
                lastFailureDetailRef.current = "WebAudio: file audio finito (non live)";
              } else {
                lastFailureDetailRef.current = "WebAudio: flusso interrotto dal server";
              }
              onAttemptFailureRef.current(rawUrl, seq);
              return true;
            }
            lastFailureDetailRef.current = "WebAudio: stream chiuso prima della decodifica";
            return false;
          }
          if (!value || value.byteLength === 0) continue;
          acc = concatUint8(acc, value);

          const minBytes = startedPlayback
            ? WEBAUDIO_STEADY_BUFFER_BYTES
            : WEBAUDIO_FIRST_BUFFER_BYTES;

          while (isActive()) {
            const extracted = extractAlignedMp3Chunk(acc, minBytes);
            if (!extracted) break;
            acc = extracted.rest;

            const audioBuf = await ctx.decodeAudioData(
              toExactArrayBuffer(extracted.chunk)
            );
            if (!isActive()) break;

            const srcNode = ctx.createBufferSource();
            srcNode.buffer = audioBuf;
            srcNode.connect(gain);
            const now = ctx.currentTime;
            if (nextStartTime < now + 0.04) {
              nextStartTime = now + (startedPlayback ? 0.04 : 0.08);
            }
            webAudioNodesRef.current.add(srcNode);
            srcNode.onended = () => {
              webAudioNodesRef.current.delete(srcNode);
              try {
                srcNode.disconnect();
              } catch {
                // Ignora errori cleanup nodo
              }
            };
            srcNode.start(nextStartTime);
            nextStartTime += audioBuf.duration;

            if (!startedPlayback) {
              startedPlayback = true;
              clearWaTimer();
              clearConnectTimer();
              clearRecoveryTimers();
              hasConfirmedPlayingRef.current = true;
              switchingCandidateRef.current = false;
              waitingForBgLookupRef.current = false;
              lastMediaErrorCodeRef.current = undefined;
              lastFailureDetailRef.current = "";
              failureTrailRef.current = [];
              setIsBuffering(false);
              setIsPlaying(true);
              setErrorMsg(null);
              if (stablePlaybackTimerRef.current !== null) {
                window.clearTimeout(stablePlaybackTimerRef.current);
              }
              stablePlaybackTimerRef.current = window.setTimeout(() => {
                stablePlaybackTimerRef.current = null;
                if (isActive()) {
                  autoReconnectCountRef.current = 0;
                }
              }, STABLE_PLAYBACK_RESET_MS);
            }
          }
        }
        return startedPlayback;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return startedPlayback;
        }
        const desc = describePlayError(err);
        console.warn("[WebRadio] WebAudio error:", desc, { url: rawUrl, startedPlayback });
        lastFailureDetailRef.current = `WebAudio: ${desc}`;
        if (startedPlayback && token === attemptTokenRef.current && seq === playbackSeqRef.current) {
          onAttemptFailureRef.current(rawUrl, seq);
          return true;
        }
        return false;
      } finally {
        clearWaTimer();
        if (webAudioCtxRef.current === ctx) {
          for (const node of webAudioNodesRef.current) {
            try {
              node.stop();
              node.disconnect();
            } catch {
              // Ignora errori cleanup
            }
          }
          webAudioNodesRef.current.clear();
          webAudioActiveRef.current = false;
          webAudioCtxRef.current = null;
          ctx.close().catch(() => {});
        }
      }
}
