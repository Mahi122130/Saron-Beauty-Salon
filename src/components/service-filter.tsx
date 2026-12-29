"use client";

import { useState, type ReactNode } from "react";
import { FilterButtons, type Kind } from "./filter-buttons";

/** Services or stylists, with a button for each kind of service. Without JavaScript, all of them are shown. */
export function ServiceFilter({
  items,
  className,
  ...texts
}: {
  label: string;
  all: string;
  kinds: Kind[];
  items: { id: string; kinds: string[]; card: ReactNode }[];
  className: string;
}) {
  const [chosen, setChosen] = useState<string>();
  return (
    <>
      <FilterButtons {...texts} chosen={chosen} onChoose={setChosen} className="mt-6" />
      <ul className={`mt-8 grid gap-5 ${className}`}>
        {items
          .filter((i) => !chosen || i.kinds.includes(chosen))
          .map((i) => (
            <li key={i.id}>{i.card}</li>
          ))}
      </ul>
    </>
  );
}
