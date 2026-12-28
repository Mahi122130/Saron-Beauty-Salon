"use client";

import { useEffect, useRef } from "react";

/** The question of the current step. When the step changes, focus moves here, so screen readers announce it. */
export function StepHeading({ step, children }: { step: string; children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);
  return (
    <h1 ref={heading} tabIndex={-1} className="text-title outline-none">
      {children}
    </h1>
  );
}
