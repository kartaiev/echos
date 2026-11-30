import { describe, expect, it } from "vitest";
import { bassWeight } from "./isonVox";

describe("the recorded bass under the Ison", () => {
  it("sounds in full near where it was sung", () => {
    expect(bassWeight(1)).toBe(1);
    expect(bassWeight(2 ** (5.9 / 12))).toBe(1);
    expect(bassWeight(2 ** (-5.9 / 12))).toBe(1);
  });

  it("fades out instead of jumping an octave as the Degree moves far from it", () => {
    expect(bassWeight(2 ** (9 / 12))).toBeGreaterThan(0);
    expect(bassWeight(2 ** (9 / 12))).toBeLessThan(1);
    expect(bassWeight(2)).toBe(0);
    expect(bassWeight(4)).toBe(0);
    expect(bassWeight(0.4)).toBe(0);
  });

  it("only ever lessens as the Degree moves further up", () => {
    const shares = Array.from({ length: 30 }, (_, i) => bassWeight(2 ** (i / 12)));
    shares.slice(1).forEach((share, i) => expect(share).toBeLessThanOrEqual(shares[i]!));
  });
});
