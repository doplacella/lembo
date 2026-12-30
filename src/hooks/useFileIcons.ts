import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

const MAX_CACHE_SIZE = 256;
const BATCH_SIZE = 32;
const iconMemoryCache = new Map<string, string | null>();

const IMAGE_EXT_SET = new Set(["png", "jpg", "jpeg", "bmp", "webp"]);

export function isLikelyImagePath(pathOrName: string): boolean {
  const clean = pathOrName.trim();
  const dotIdx = clean.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return false;
  return IMAGE_EXT_SET.has(clean.slice(dotIdx + 1).toLowerCase());
}

export function isUnconfirmedDownloadName(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return lower.startsWith("unconfirmed ") || lower.startsWith("non confermato ");
}

/**
 * Converte il nome di un file Google Drive in un hint fittizio di estensione
 * (solo quando ha un'estensione reale di 1-6 caratteri alfanumerici).
 */
export function buildDriveExtensionHint(file: {
  name: string;
  fileType: string;
}): string | null {
  if (file.fileType === "folder") return null;
  const trimmed = file.name.trim();
  const dotIdx = trimmed.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return null;
  const ext = trimmed.slice(dotIdx + 1).toLowerCase();
  if (!/^[a-z0-9]{1,6}$/.test(ext)) return null;
  return `__lembo_ext__.${ext}`;
}

export function useFileIcons(
  keys: readonly string[],
  includeImageThumbs = true
): Record<string, string | null> {
  const signature = useMemo(() => {
    const uniq = Array.from(new Set(keys.map((k) => k.trim()).filter(Boolean)));
    uniq.sort();
    return uniq.join("\n");
  }, [keys]);

  const [icons, setIcons] = useState<Record<string, string | null>>(() => {
    const initial: Record<string, string | null> = {};
    for (const raw of keys) {
      const k = raw.trim();
      if (k && iconMemoryCache.has(k)) {
        initial[k] = iconMemoryCache.get(k) ?? null;
      }
    }
    return initial;
  });

  useEffect(() => {
    if (!signature) return;
    const requested = signature.split("\n");
    const cachedHit: Record<string, string | null> = {};
    const missing: string[] = [];

    for (const key of requested) {
      if (iconMemoryCache.has(key)) {
        cachedHit[key] = iconMemoryCache.get(key) ?? null;
      } else {
        missing.push(key);
      }
    }

    if (Object.keys(cachedHit).length > 0) {
      setIcons((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [k, v] of Object.entries(cachedHit)) {
          if (next[k] !== v) {
            next[k] = v;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }

    if (missing.length === 0) return;

    let cancelled = false;
    const run = async () => {
      const fetched: Record<string, string | null> = {};
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        if (cancelled) return;
        const slice = missing.slice(i, i + BATCH_SIZE);
        try {
          const res = await invoke<Record<string, string | null>>("get_launcher_icons", {
            paths: slice,
            includeImageThumbs,
          });
          for (const key of slice) {
            const val = res?.[key] ?? null;
            if (iconMemoryCache.size >= MAX_CACHE_SIZE) {
              iconMemoryCache.clear();
            }
            iconMemoryCache.set(key, val);
            fetched[key] = val;
          }
        } catch {
          for (const key of slice) {
            fetched[key] = null;
          }
        }
      }

      if (cancelled || Object.keys(fetched).length === 0) return;
      setIcons((prev) => ({ ...prev, ...fetched }));
    };

    run().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signature, includeImageThumbs]);

  return icons;
}
