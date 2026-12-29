"use client";

import { useState, type ReactNode } from "react";
import { FilterButtons, type Kind } from "./filter-buttons";

/** The services on Home with a button for each kind. Without JavaScript, all of them are shown. */
export function ServiceFilter({ items, ...texts }: { label: string; all: string; kinds: Kind[]; items: { id: string; kind?: string; card: ReactNode }[] }) {
  const [chosen, setChosen] = useState<string>();
  return (
    <>
      <FilterButtons {...texts} chosen={chosen} onChoose={setChosen} className="mt-6" />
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
