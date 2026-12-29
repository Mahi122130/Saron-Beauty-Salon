"use client";

import { useRouter } from "@/i18n/navigation";
import { useEffect } from "react";

/**
 * Loads the page's content again at a given moment, so an open page changes when the salon opens or closes. The
 * server gives the waiting time and decides what to show, so a wrong clock on the visitor's device does no harm.
 */
export function RefreshAt({ at, waitMs }: { at: number; waitMs: number }) {
  const router = useRouter();
  useEffect(() => {
    const due = performance.now() + waitMs;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const left = due - performance.now();
      if (left > 0) timer = setTimeout(check, left);
      else if (document.visibilityState === "visible") router.refresh();
    };
    // A sleeping phone or a tab in the background stops timers, so look again when the person comes back.
    const comeBack = () => document.visibilityState === "visible" && router.refresh();
    check();
    document.addEventListener("visibilitychange", comeBack);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", comeBack);
    };
  }, [router, at, waitMs]);
  return null;
}
