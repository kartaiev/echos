import { describe, expect, it } from "vitest";
import { intervalSide, isLadderSides, placeKeys } from "./ladderPlacement";

// Hard Chromatic from low Ke: the tightest steps in the tables, 4 moria between Vou and Ga.
const moria = [0, 10, 18, 24, 44, 48, 60, 72, 82, 90];
const range = { lowestMoria: 0, highestMoria: 90 };

describe("Placing the keys of the Ladder", () => {
  it("on both sides: each key stands at its own moria, alternating sides of the rail", () => {
    // The Diatonic from Ni: neighbours on one side are 20 moria apart or more.
    const diatonic = [0, 12, 22, 30, 42, 54, 64, 72];
    const places = placeKeys(diatonic, { lowestMoria: 0, highestMoria: 72 }, "both");

    expect(places.map((p) => p.key)).toEqual(diatonic.map((m) => m / 72));
    expect(places.map((p) => p.rail)).toEqual(diatonic.map((m) => m / 72));
    expect(places.map((p) => p.side)).toEqual(["first", "second", "first", "second", "first", "second", "first", "second"]);
  });

  it("on both sides, keys brought closer than 16 moria move apart just enough; the rail keeps the true moria", () => {
    // Two keys on the second side, at 12 and 24, are 12 moria apart, as Vou raised and Di lowered are in the 1st Mode.
    const attracted = [0, 12, 22, 24, 42, 54, 64, 72];
    const places = placeKeys(attracted, { lowestMoria: -29, highestMoria: 101 }, "both");
    const moriaOf = (share: number) => share * 130 - 29;

    expect(places.map((p) => moriaOf(p.rail))).toEqual(attracted.map((m) => expect.closeTo(m, 9)));
    // Each of the two gives 2 moria; the rest stay where they are.
    expect(places.map((p) => moriaOf(p.key))).toEqual([0, 10, 22, 26, 42, 54, 64, 72].map((m) => expect.closeTo(m, 9)));
  });

  it("on both sides, a crowded side spreads as one group and stays on the ladder", () => {
    const places = placeKeys(moria, range, "both");
    for (const side of ["first", "second"]) {
      const keys = places.filter((p) => p.side === side).map((p) => p.key);
      keys.slice(1).forEach((key, i) => expect(key - keys[i]!).toBeGreaterThanOrEqual(16 / 90 - 1e-9));
      for (const key of keys) {
        expect(key).toBeGreaterThanOrEqual(0);
        expect(key).toBeLessThanOrEqual(1);
      }
    }
  });

  it("on one side: the keys stand at equal steps, all on one side, and the rail keeps the true moria", () => {
    const places = placeKeys(moria, range, "one");

    expect(places.map((p) => p.key)).toEqual(moria.map((_, i) => i / 9));
    expect(places.map((p) => p.rail)).toEqual(moria.map((m) => m / 90));
    expect(new Set(places.map((p) => p.side))).toEqual(new Set(["second"]));
  });

  it("on one side, the 4 moria between Vou and Ga get the same room as every other step", () => {
    const places = placeKeys(moria, range, "one");
    const gaps = places.slice(1).map((p, i) => p.key - places[i]!.key);

    for (const gap of gaps) expect(gap).toBeCloseTo(1 / 9);
  });

  it("on one side, a single key stands in the middle", () => {
    expect(placeKeys([30], { lowestMoria: 0, highestMoria: 60 }, "one")).toEqual([{ key: 0.5, rail: 0.5, side: "second" }]);
  });

  it("remembers only the two known choices", () => {
    expect(isLadderSides("both")).toBe(true);
    expect(isLadderSides("one")).toBe(true);
    expect(isLadderSides("left")).toBe(false);
    expect(isLadderSides(null)).toBe(false);
  });
});

describe("a moria number beside a Fthora's stubs", () => {
  it("stays on its usual side when no stub is near it", () => {
    expect(intervalSide(30, [{ moria: 40, side: "second" }], "second")).toBe("second");
  });

  it("moves across the rail when a stub would strike it through", () => {
    expect(intervalSide(30, [{ moria: 32, side: "second" }], "second")).toBe("first");
  });

  it("ignores stubs on the other side", () => {
    expect(intervalSide(30, [{ moria: 30, side: "first" }], "second")).toBe("second");
  });

  it("when both sides have a stub near it, keeps to the clearer one", () => {
    expect(intervalSide(30, [{ moria: 31, side: "second" }, { moria: 33, side: "first" }], "second")).toBe("first");
    expect(intervalSide(30, [{ moria: 33, side: "second" }, { moria: 31, side: "first" }], "second")).toBe("second");
  });
});
