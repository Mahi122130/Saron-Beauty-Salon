type Block = { startsAt: Date; endsAt: Date };

/** Puts blocks that overlap side by side. Gives each block its lane, counted from 0, and the number of lanes. */
export function assignLanes<T extends Block>(blocks: readonly T[]) {
  const freeFrom: number[] = [];
  const placed = [...blocks]
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || b.endsAt.getTime() - a.endsAt.getTime())
    .map((block) => {
      const free = freeFrom.findIndex((time) => time <= block.startsAt.getTime());
      const lane = free === -1 ? freeFrom.length : free;
      freeFrom[lane] = block.endsAt.getTime();
      return { block, lane };
    });
  return { placed, lanes: Math.max(1, freeFrom.length) };
}
