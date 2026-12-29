"use client";

import { useState, type ReactNode } from "react";

type Kind = { kind: string; label: string };

/** The services on Home with a button for each kind. Without JavaScript, all of them are shown. */
export function ServiceFilter({ label, all, kinds, items }: { label: string; all: string; kinds: Kind[]; items: { id: string; kind?: string; card: ReactNode }[] }) {
  const [chosen, setChosen] = useState<string>();
  return (
    <>
      {kinds.length > 1 && (
        <div role="group" aria-label={label} className="mt-6 flex flex-wrap gap-2.5">
          {[{ kind: undefined, label: all }, ...kinds].map((k) => (
            <button
              key={k.label}
              type="button"
              aria-pressed={k.kind === chosen}
              onClick={() => setChosen(k.kind)}
              className="btn btn-line aria-pressed:bg-plum aria-pressed:text-white"
            >
              {k.label}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items
          .filter((i) => !chosen || i.kind === chosen)
          .map((i) => (
            <li key={i.id}>{i.card}</li>
          ))}
      </ul>
    </>
  );
}
