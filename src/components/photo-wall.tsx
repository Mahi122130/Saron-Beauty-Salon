"use client";

import { useState, type ReactNode } from "react";
import { FilterButtons, type Kind } from "./filter-buttons";

type WallPhoto = { id: string; kind?: string; ratio: number; photo: ReactNode };

/** Photos in columns, each close to its own shape: neither very tall nor very flat. */
export function PhotoColumns({ photos, className = "" }: { photos: WallPhoto[]; className?: string }) {
  return (
    <ul className={`columns-2 gap-3 sm:gap-5 ${className}`}>
      {photos.map(({ id, ratio, photo }) => (
        <li key={id} className="mb-3 break-inside-avoid sm:mb-5">
          <div className="frame fade rounded-3xl" style={{ aspectRatio: Math.min(1.25, Math.max(0.72, ratio)) }}>
            {photo}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A wall of photos beside its text, which stays in view on large screens. */
export function PhotoWall({ children, photos, ...texts }: { children: ReactNode; label: string; all: string; kinds: Kind[]; photos: WallPhoto[] }) {
  const [chosen, setChosen] = useState<string>();
  return (
    <div className="page grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="lg:sticky lg:top-10 lg:self-start">
        {children}
        <FilterButtons {...texts} chosen={chosen} onChoose={setChosen} className="mt-8" />
      </div>
      <PhotoColumns photos={photos.filter((p) => !chosen || p.kind === chosen)} className="lg:columns-3" />
    </div>
  );
}
