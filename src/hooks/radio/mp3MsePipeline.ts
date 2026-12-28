import type { MutableRefObject } from "react";
import {
  concatUint8,
  describeMediaError,
  describePlayError,
  findFirstMp3SyncOffset,
  isAbortError,
  toExactArrayBuffer,
} from "../../utils/mp3FrameCore";
import {
  MSE_MAX_BUFFER_AHEAD_KEEP_SEC,
  MSE_TRIM_TRIGGER_SEC,
  MSE_WATCHDOG_MS,
} from "./radioTypes";

export interface MseMp3PipelineParams {
  audio: HTMLAudioElement;
  rawUrl: string;
  token: number;
  seq: number;
  reader: ReadableStreamDefaultReader<Uint8Array>;
  abortCtrl: AbortController;
  attemptTokenRef: MutableRefObject<number>;
  playbackSeqRef: MutableRefObject<number>;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  mseActiveRef: MutableRefObject<boolean>;
  mseObjectUrlRef: MutableRefObject<string | null>;
  mseLastChunkTsRef: MutableRefObject<number>;
  activePlaybackUrlRef: MutableRefObject<string>;
  isFiniteResponseRef: MutableRefObject<boolean>;
  isFinitePlaybackRef: MutableRefObject<boolean>;
  hasConfirmedPlayingRef: MutableRefObject<boolean>;
  lastFailureDetailRef: MutableRefObject<string>;
  onAttemptFailureRef: MutableRefObject<(failedUrl: string, failedSeq: number) => void>;
  clearConnectTimer: () => void;
  clearRecoveryTimers: () => void;
  setIsPlaying: (val: boolean) => void;
  setIsBuffering: (val: boolean) => void;
  setErrorMsg: (msg: string | null) => void;
}

export async function runMseMp3Pipeline({
  audio,
  rawUrl,
  token,
  seq,
  reader,
  abortCtrl,
  attemptTokenRef,
  playbackSeqRef,
  audioRef,
  mseActiveRef,
  mseObjectUrlRef,
  mseLastChunkTsRef,
  activePlaybackUrlRef,
  isFiniteResponseRef,
  isFinitePlaybackRef,
  hasConfirmedPlayingRef,
  lastFailureDetailRef,
  onAttemptFailureRef,
  clearConnectTimer,
  clearRecoveryTimers,
  setIsPlaying,
  setIsBuffering,
  setErrorMsg,
}: MseMp3PipelineParams): Promise<boolean> {
      if (
        typeof MediaSource === "undefined" ||
        typeof MediaSource.isTypeSupported !== "function" ||
        !MediaSource.isTypeSupported("audio/mpeg")
      ) {
        lastFailureDetailRef.current = "MSE: audio/mpeg non supportato";
        return false;
      }

      const ms = new MediaSource();
      const objUrl = URL.createObjectURL(ms);
      const mseStartTs = Date.now();
      mseActiveRef.current = true;
      mseObjectUrlRef.current = objUrl;
      mseLastChunkTsRef.current = mseStartTs;
      activePlaybackUrlRef.current = objUrl;

      const isActive = () =>
        token === attemptTokenRef.current &&
        seq === playbackSeqRef.current &&
        audioRef.current === audio &&
        mseActiveRef.current &&
        !abortCtrl.signal.aborted;

      let settled = false;
      let startedPlayback = false;
      let mseFailedReason = "";

      const finish = (_ok: boolean, reason = "") => {
        if (settled) return;
        settled = true;
        if (reason) mseFailedReason = reason;
      };

      const onAudioPlaying = () => {
        if (!isActive()) return;
        startedPlayback = true;
        finish(true);
      };
      const onAudioError = () => {
        if (!isActive()) return;
        const code = audio.error?.code;
        const reason = code ? describeMediaError(code) : "errore elemento audio MSE";
        console.warn("[WebRadio] MSE audio error:", reason, {
          url: rawUrl,
          startedPlayback,
          elapsedMs: Date.now() - mseStartTs,
        });
        finish(false, reason);
        abortCtrl.abort();
        if (startedPlayback && token === attemptTokenRef.current && seq === playbackSeqRef.current) {
          lastFailureDetailRef.current = `MSE: ${reason}`;
          onAttemptFailureRef.current(rawUrl, seq);
        }
      };
      audio.addEventListener("playing", onAudioPlaying);
      audio.addEventListener("error", onAudioError);

      let waTimer: number | null = window.setTimeout(() => {
        if (!isActive() || startedPlayback) return;
        finish(false, `timeout MSE dopo 6s (n=${audio.networkState}, r=${audio.readyState})`);
        abortCtrl.abort();
      }, MSE_WATCHDOG_MS);

      const clearMseTimer = () => {
        if (waTimer !== null) {
          window.clearTimeout(waTimer);
          waTimer = null;
        }
      };

      try {
        await new Promise<void>((resolve, reject) => {
          const onAbort = () => {
            ms.removeEventListener("sourceopen", onOpen);
            reject(new Error("sourceopen aborted"));
          };
          const onOpen = () => {
            ms.removeEventListener("sourceopen", onOpen);
            abortCtrl.signal.removeEventListener("abort", onAbort);
            resolve();
          };
          ms.addEventListener("sourceopen", onOpen);
          abortCtrl.signal.addEventListener("abort", onAbort, { once: true });
          audio.src = objUrl;
          audio.play().catch((err: unknown) => {
            if (!isActive()) return;
            if (isAbortError(err)) return;
            finish(false, describePlayError(err));
            abortCtrl.abort();
          });
        });

        if (!isActive()) {
          return false;
        }

        const sb = ms.addSourceBuffer("audio/mpeg");
        sb.mode = "sequence";

        const queue: Uint8Array[] = [];
        let appending = false;
        let aligned = false;
        let alignBuf = new Uint8Array(0);
        let readerDone = false;

        const waitUpdateEnd = () =>
          new Promise<void>((resolve) => {
            if (!sb.updating) {
              resolve();
              return;
            }
            const onEnd = () => {
              sb.removeEventListener("updateend", onEnd);
              resolve();
            };
            sb.addEventListener("updateend", onEnd);
          });

        const pump = async () => {
          if (appending || !isActive()) return;
          appending = true;
          try {
            while (isActive() && queue.length > 0 && ms.readyState === "open") {
              await waitUpdateEnd();
              if (!isActive() || ms.readyState !== "open") break;

              // Mantiene leggero il buffer in RAM rimuovendo i segmenti già ascoltati
              if (sb.buffered.length > 0 && audio.currentTime > MSE_TRIM_TRIGGER_SEC) {
                const startT = sb.buffered.start(0);
                const removeEnd = Math.max(startT, audio.currentTime - MSE_MAX_BUFFER_AHEAD_KEEP_SEC);
                if (removeEnd > startT + 1) {
                  try {
                    sb.remove(startT, removeEnd);
                    await waitUpdateEnd();
                  } catch {
                    // Ignora trim non critico
                  }
                }
              }

              const next = queue.shift()!;
              try {
                sb.appendBuffer(toExactArrayBuffer(next));
                await waitUpdateEnd();
              } catch (err: unknown) {
                if (err instanceof DOMException && err.name === "QuotaExceededError") {
                  queue.unshift(next);
                  if (sb.buffered.length > 0) {
                    const st = sb.buffered.start(0);
                    const en = Math.max(st + 1, audio.currentTime - 5);
                    if (en > st) {
                      sb.remove(st, en);
                      await waitUpdateEnd();
                      continue;
                    }
                  }
                }
                throw err;
              }
            }
            if (readerDone && isActive() && ms.readyState === "open") {
              await waitUpdateEnd();
              try {
                ms.endOfStream();
              } catch {
                // Ignora endOfStream tardivo
              }
            }
          } catch (err: unknown) {
            const msg = describePlayError(err);
            console.warn("[WebRadio] MSE append error:", msg, {
              url: rawUrl,
              startedPlayback,
              elapsedMs: Date.now() - mseStartTs,
            });
            finish(false, msg);
            abortCtrl.abort();
            if (startedPlayback && token === attemptTokenRef.current && seq === playbackSeqRef.current) {
              lastFailureDetailRef.current = `MSE: ${msg}`;
              onAttemptFailureRef.current(rawUrl, seq);
            }
          } finally {
            appending = false;
          }
        };

        while (isActive()) {
          const { done, value } = await reader.read();
          if (!isActive()) break;
          if (done) {
            readerDone = true;
            void pump();
            if (startedPlayback) {
              console.info("[WebRadio] MSE EOF", {
                url: rawUrl,
                finite: isFiniteResponseRef.current,
                elapsedMs: Date.now() - mseStartTs,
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
                lastFailureDetailRef.current = "MSE: file audio finito (non live)";
              } else {
                lastFailureDetailRef.current = "MSE: flusso interrotto dal server";
              }
              onAttemptFailureRef.current(rawUrl, seq);
              return true;
            }
            finish(false, "stream chiuso prima della riproduzione");
            return false;
          }
          if (!value || value.byteLength === 0) continue;
          mseLastChunkTsRef.current = Date.now();
          if (!aligned) {
            alignBuf = concatUint8(alignBuf, value);
            const syncAt = findFirstMp3SyncOffset(alignBuf);
            if (syncAt < 0) {
              if (alignBuf.length > 65_536) {
                aligned = true;
                queue.push(alignBuf);
                alignBuf = new Uint8Array(0);
              }
              continue;
            }
            aligned = true;
            queue.push(alignBuf.slice(syncAt));
            alignBuf = new Uint8Array(0);
          } else {
            queue.push(value);
          }
          void pump();
          if (startedPlayback) {
            clearMseTimer();
          }
        }
        return startedPlayback;
      } catch (err: unknown) {
        if (!mseFailedReason && !(err instanceof DOMException && err.name === "AbortError")) {
          mseFailedReason = describePlayError(err);
        }
        return startedPlayback;
      } finally {
        clearMseTimer();
        audio.removeEventListener("playing", onAudioPlaying);
        audio.removeEventListener("error", onAudioError);
        if (!startedPlayback) {
          mseActiveRef.current = false;
          if (mseObjectUrlRef.current === objUrl) {
            mseObjectUrlRef.current = null;
          }
          try {
            URL.revokeObjectURL(objUrl);
          } catch {
            // Ignora errori revoke
          }
          if (mseFailedReason) {
            lastFailureDetailRef.current = `MSE: ${mseFailedReason}`;
          }
        }
      }
}
