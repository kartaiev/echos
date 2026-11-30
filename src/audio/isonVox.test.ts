import { describe, expect, it } from "vitest";
import { bassVoicing, bassWeight } from "./isonVox";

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

describe("the recorded bass's voicing", () => {
  const CHOIR_HZ = 73.416;
  // Ni on C3: from Ke below it up to Ga above the upper Ni, and the same an octave up (the female Register).
  const degrees = [110, 130.81, 146.83, 164.81, 196, 220, 246.94, 261.63, 293.66, 329.63, 349.23, 523.25, 698.46];

  it("always sounds exactly one octave below the Degree", () => {
    for (const hz of degrees) {
      const { octavesUp, rate } = bassVoicing(hz);
      expect(CHOIR_HZ * 2 ** octavesUp * rate).toBeCloseTo(hz / 2, 6);
    }
  });

  it("is raised by octaves rather than played much faster, so it sounds in full up to the top of the ladder", () => {
    for (const hz of degrees) {
      const { rate, share } = bassVoicing(hz);
      expect(Math.abs(12 * Math.log2(rate))).toBeLessThanOrEqual(6.01);
      expect(share).toBe(1);
    }
    expect(bassVoicing(349.23).octavesUp).toBe(1);
    expect(bassVoicing(698.46).octavesUp).toBe(2);
  });
});
