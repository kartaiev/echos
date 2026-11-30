import { describe, expect, it } from "vitest";
import { bassVoicing, choirVoicing, recordingWeight } from "./isonVox";

describe("how much of a recording the Ison uses", () => {
  it("sounds in full near where it was sung", () => {
    expect(recordingWeight(1)).toBe(1);
    expect(recordingWeight(2 ** (6.4 / 12))).toBe(1);
    expect(recordingWeight(2 ** (-7.4 / 12))).toBe(1);
  });

  it("fades out instead of jumping an octave as the Degree moves far from it", () => {
    expect(recordingWeight(2 ** (9 / 12))).toBeGreaterThan(0);
    expect(recordingWeight(2 ** (9 / 12))).toBeLessThan(1);
    expect(recordingWeight(2)).toBe(0);
    expect(recordingWeight(4)).toBe(0);
    expect(recordingWeight(0.4)).toBe(0);
  });

  it("only ever lessens as the Degree moves further up", () => {
    const shares = Array.from({ length: 30 }, (_, i) => recordingWeight(2 ** (i / 12)));
    shares.slice(1).forEach((share, i) => expect(share).toBeLessThanOrEqual(shares[i]!));
  });
});

// Ni on C3: from Ke below it up to Ga above the upper Ni, and the same an octave up (the female Register).
const degrees = [110, 130.81, 146.83, 164.81, 196, 220, 246.94, 261.63, 293.66, 329.63, 349.23, 523.25, 698.46];

describe("the recorded bass's voicing", () => {
  const BASS_HZ = 73.416;

  it("always sounds exactly one octave below the Degree", () => {
    for (const hz of degrees) {
      const { octavesUp, rate } = bassVoicing(hz);
      expect(BASS_HZ * 2 ** octavesUp * rate).toBeCloseTo(hz / 2, 6);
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

describe("the recorded choir's voicing", () => {
  const CHOIR_HZ = 164.814;

  it("always sounds on the Degree itself", () => {
    for (const hz of degrees) {
      const { octavesUp, rate } = choirVoicing(hz);
      expect(CHOIR_HZ * 2 ** octavesUp * rate).toBeCloseTo(hz, 6);
    }
  });

  it("sounds in full across the ladder, raised by octaves above it", () => {
    for (const hz of degrees) {
      const { rate, share } = choirVoicing(hz);
      expect(12 * Math.log2(rate)).toBeGreaterThanOrEqual(-7.1);
      expect(12 * Math.log2(rate)).toBeLessThanOrEqual(6.01);
      expect(share).toBe(1);
    }
    expect(choirVoicing(164.81).octavesUp).toBe(0);
    expect(choirVoicing(329.63).octavesUp).toBe(1);
    expect(choirVoicing(698.46).octavesUp).toBe(2);
  });
});
