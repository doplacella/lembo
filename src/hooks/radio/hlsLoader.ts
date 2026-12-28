import type Hls from "hls.js";

export type HlsConstructor = typeof Hls;

let hlsModulePromise: Promise<HlsConstructor> | null = null;

export function loadHlsConstructor(): Promise<HlsConstructor> {
  if (!hlsModulePromise) {
    hlsModulePromise = import("hls.js")
      .then((mod) => mod.default)
      .catch((err) => {
        // Consente un nuovo tentativo successivo se il caricamento del chunk fallisce
        hlsModulePromise = null;
        throw err;
      });
  }
  return hlsModulePromise;
}
