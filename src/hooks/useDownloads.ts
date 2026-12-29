import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type {
  CompletedDownloadItem,
  DownloadsStatePayload,
} from "../types/plugins";

const EMPTY_DOWNLOADS: DownloadsStatePayload = {
  folderPath: "",
  active: [],
  recentCompleted: [],
};

export function useDownloads(options?: {
  onCompleted?: (item: CompletedDownloadItem) => void;
}) {
  const [downloads, setDownloads] =
    useState<DownloadsStatePayload>(EMPTY_DOWNLOADS);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onCompletedRef = useRef(options?.onCompleted);
  onCompletedRef.current = options?.onCompleted;

  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    invoke<DownloadsStatePayload>("get_downloads_state")
      .then((res) => {
        if (!cancelled && res) setDownloads(res);
      })
      .catch(() => {});

    const register = async () => {
      const u1 = await listen<DownloadsStatePayload>(
        "downloads:update",
        (event) => {
          if (!cancelled && event.payload) {
            setDownloads(event.payload);
          }
        }
      );
      if (cancelled) {
        u1();
        return;
      }
      unlisteners.push(u1);

      const u2 = await listen<CompletedDownloadItem>(
        "downloads:completed",
        (event) => {
          if (!cancelled && event.payload) {
            onCompletedRef.current?.(event.payload);
          }
        }
      );
      if (cancelled) {
        u2();
        return;
      }
      unlisteners.push(u2);
    };

    register().catch(() => {});

    return () => {
      cancelled = true;
      for (const fn of unlisteners) {
        fn();
      }
    };
  }, []);

  const refreshDownloads = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const next = await invoke<DownloadsStatePayload>("refresh_downloads");
      if (next) setDownloads(next);
    } catch {
      // Ignore refresh errors
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const openDownloadedFile = useCallback((filePath: string) => {
    invoke("open_downloaded_file", { filePath }).catch(() => {});
  }, []);

  const revealDownloadedFile = useCallback((filePath: string) => {
    invoke("reveal_downloaded_file", { filePath }).catch(() => {});
  }, []);

  const clearCompletedDownloads = useCallback(() => {
    invoke<DownloadsStatePayload>("clear_completed_downloads")
      .then((next) => {
        if (next) setDownloads(next);
      })
      .catch(() => {});
  }, []);

  return {
    downloads,
    isRefreshing,
    refreshDownloads,
    openDownloadedFile,
    revealDownloadedFile,
    clearCompletedDownloads,
  };
}
