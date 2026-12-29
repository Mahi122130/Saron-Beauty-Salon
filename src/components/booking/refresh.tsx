"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

const EVERY_MS = 5000;
const TIMES = 60;

/** Looks again every few seconds while a payment is on its way, so nobody has to reload the page. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    let left = TIMES;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      if (--left === 0) clearInterval(timer);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
