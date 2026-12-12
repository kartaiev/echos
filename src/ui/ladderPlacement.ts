/**
 * Both sides: the keys stand at their moria and alternate around the rail, so the distance between keys is the
 * interval. A key is sized for neighbours on its side at least {@link CLOSEST_MORIA} moria away; where an Attraction or
 * a Fthora brings two closer, those keys move apart as little as they must, and a slanted tick still joins each to
 * its true place on the rail. One side: the keys stand in one column (or row) at equal steps, roomy even where an
 * interval is 4 moria, and a line joins each key to its true place on the rail, which keeps the moria.
 */
export const LADDER_SIDES = ["both", "one"] as const;
export type LadderSides = (typeof LADDER_SIDES)[number];

export const isLadderSides = (value: unknown): value is LadderSides => LADDER_SIDES.includes(value as LadderSides);

/** The closest two keys on one side of the rail may stand, in moria: their size is set for this. */
export const CLOSEST_MORIA = 16;

export interface KeyPlace {
  /** Where the key stands along the ladder, from 0 (lowest) to 1 (highest). */
  key: number;
  /** Where the Degree is on the rail, in proportion to moria, on the same scale. */
  rail: number;
  /** First is left of the rail (or below it, on a keyboard); second is right (or above). */
  side: "first" | "second";
}

export function placeKeys(
  moria: readonly number[],
  range: { lowestMoria: number; highestMoria: number },
  sides: LadderSides,
): KeyPlace[] {
  const share = (m: number) => (m - range.lowestMoria) / (range.highestMoria - range.lowestMoria);
  const steps = moria.length - 1;
  if (sides === "one") return moria.map((m, i) => ({ key: steps === 0 ? 0.5 : i / steps, rail: share(m), side: "second" }));

  const gap = CLOSEST_MORIA / (range.highestMoria - range.lowestMoria);
  const places: KeyPlace[] = moria.map((m, i) => ({ key: share(m), rail: share(m), side: i % 2 === 0 ? "first" : "second" }));
  for (const side of ["first", "second"] as const) {
    const onSide = places.filter((p) => p.side === side);
    spreadApart(
      onSide.map((p) => p.rail),
      gap,
    ).forEach((key, i) => (onSide[i]!.key = key));
  }
  return places;
}

/**
 * Positions (ascending, 0 to 1) moved apart so that neighbours are at least `gap` apart, each moving as little as it
 * can: keys that would touch move as one group, centred where they belong, and none leaves the ladder.
 */
function spreadApart(positions: readonly number[], gap: number): number[] {
  // Less its index times the gap, each position must be no lower than the one before; a run that falls is pooled at
  // its mean.
  const runs: { start: number; count: number; sum: number }[] = [];
  positions.forEach((p, i) => {
    let run = { start: i, count: 1, sum: p - i * gap };
    for (let last = runs.at(-1); last && last.sum / last.count > run.sum / run.count + 1e-9; last = runs.at(-1)) {
      runs.pop();
      run = { start: last.start, count: last.count + run.count, sum: last.sum + run.sum };
    }
    runs.push(run);
  });
  if (runs.length === positions.length) return [...positions];
  const spread = runs.flatMap((run) =>
    Array.from({ length: run.count }, (_, k) => run.sum / run.count + (run.start + k) * gap),
  );
  const last = spread.length - 1;
  return spread.map((q, i) => Math.min(Math.max(q, i * gap), 1 - (last - i) * gap));
}

/** Within this many moria of a Fthora's stub, a moria number beside the rail would be struck through by it. */
export const STUB_CLEARANCE_MORIA = 4;

/**
 * Which side of the rail a moria number sits on: its usual side, unless a Fthora's stub (where a Degree stood before
 * it) passes through it there and the other side is clearer.
 */
export function intervalSide(
  moria: number,
  stubs: readonly { moria: number; side: KeyPlace["side"] }[],
  usual: KeyPlace["side"],
): KeyPlace["side"] {
  const clearance = (side: KeyPlace["side"]) =>
    Math.min(Infinity, ...stubs.filter((stub) => stub.side === side).map((stub) => Math.abs(stub.moria - moria)));
  const other = usual === "first" ? "second" : "first";
  const here = clearance(usual);
  return here < STUB_CLEARANCE_MORIA && clearance(other) > here ? other : usual;
}
