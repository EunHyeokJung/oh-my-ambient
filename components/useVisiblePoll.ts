"use client";

import { useEffect } from "react";

// The next request is scheduled after the previous one settles. A hidden
// document owns no polling timers and coming back refreshes stale data once.
export function useVisiblePoll(
  enabled: boolean,
  interval: number,
  read: (signal: AbortSignal) => Promise<void>,
  refreshEvent?: string,
) {
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    let request: AbortController | undefined;
    let due = 0;
    const stop = () => {
      window.clearTimeout(timer);
      request?.abort();
      request = undefined;
    };
    const refresh = () => {
      if (document.hidden || request) return;
      window.clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      const start = Date.now();
      const timeout = window.setTimeout(() => controller.abort(), Math.min(8_000, interval * 1.5));
      void read(controller.signal).catch(() => {
        // Keep the last successful sample across temporary failures.
      }).finally(() => {
        window.clearTimeout(timeout);
        if (request !== controller) return;
        request = undefined;
        due = start + interval;
        timer = window.setTimeout(refresh, Math.max(100, due - Date.now()));
      });
    };
    const visibility = () => {
      stop();
      if (document.hidden) return;
      if (due > Date.now()) timer = window.setTimeout(refresh, due - Date.now());
      else refresh();
    };
    document.addEventListener("visibilitychange", visibility);
    if (refreshEvent) window.addEventListener(refreshEvent, refresh);
    refresh();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      if (refreshEvent) window.removeEventListener(refreshEvent, refresh);
    };
  }, [enabled, interval, read, refreshEvent]);
}
