const COLOURS = ["bg-plum text-white", "bg-white text-plum", "bg-deep text-rose"];

/** An arch with an initial, used until the salon adds a real portrait. */
export function StylistArch({ name, index, className }: { name: string; index: number; className: string }) {
  return (
    <span aria-hidden className={`grid place-items-center rounded-t-full font-serif ${COLOURS[index % COLOURS.length]} ${className}`}>
      {name[0]}
    </span>
  );
}
