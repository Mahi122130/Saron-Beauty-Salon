"use client";

import { useRef, useState } from "react";

export function CopyLink({ url, texts }: { url: string; texts: Record<"label" | "copy" | "copied" | "failed", string> }) {
  const [message, setMessage] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(texts.copied);
    } catch {
      // Some browsers refuse. The link is then selected, ready to be copied by hand.
      field.current?.select();
      setMessage(texts.failed);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={field} readOnly value={url} aria-label={texts.label} className="field min-w-0 basis-64 grow" onFocus={(e) => e.target.select()} />
      <button type="button" onClick={copy} className="btn max-sm:grow">
        {texts.copy}
      </button>
      <p role="status" className="empty:hidden">
        {message}
      </p>
    </div>
  );
}
