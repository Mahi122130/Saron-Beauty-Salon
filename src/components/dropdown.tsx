"use client";

import { useRef, type ReactNode } from "react";

/** A small button that opens a panel below it. Escape, or leaving it, closes the panel. */
export function Dropdown({ label, button, className = "", children }: { label: string; button: ReactNode; className?: string; children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (details.current) details.current.open = false;
  };
  return (
    <details
      ref={details}
      className={`relative ${className}`}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        close();
        details.current?.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label={label}
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-1 rounded-full px-3 font-semibold hover:bg-rose [&::-webkit-details-marker]:hidden"
      >
        {button}
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 w-max rounded-3xl bg-white p-3 shadow-soft ring-1 ring-rose">{children}</div>
    </details>
  );
}
