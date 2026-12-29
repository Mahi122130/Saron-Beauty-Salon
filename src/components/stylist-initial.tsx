import { FlowerMark } from "./flowers";

const COLOURS = [
  "from-plum to-berry text-white",
  "from-petal to-white text-plum",
  "from-deep to-plum text-rose",
  "from-white to-petal text-deep",
];

/** A round mirror with an initial and a flower, used until the salon adds a real portrait. */
export function StylistInitial({ name, index, className }: { name: string; index: number; className: string }) {
  return (
    <span aria-hidden className={`relative grid place-items-center rounded-full bg-linear-to-b font-serif shadow-pink ${COLOURS[index % COLOURS.length]} ${className}`}>
      <span className="absolute inset-[5%] rounded-full border border-current opacity-40" />
      {name[0]}
      <FlowerMark className="absolute -right-[3%] -bottom-[3%] w-[38%]" />
    </span>
  );
}
