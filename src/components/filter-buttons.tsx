"use client";

export type Kind = { kind: string; label: string };
type Props = { label: string; all: string; kinds: Kind[]; chosen?: string; onChoose: (kind?: string) => void; className?: string };

/** One button for each kind, and one for all. Nothing to choose from: no buttons. */
export function FilterButtons({ label, all, kinds, chosen, onChoose, className = "" }: Props) {
  if (kinds.length < 2) return null;
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-2.5 ${className}`}>
      {[{ kind: undefined, label: all }, ...kinds].map((k) => (
        <button
          key={k.label}
          type="button"
          aria-pressed={k.kind === chosen}
          onClick={() => onChoose(k.kind)}
          className="btn btn-line aria-pressed:bg-plum aria-pressed:text-white"
        >
          {k.label}
        </button>
      ))}
    </div>
  );
}
