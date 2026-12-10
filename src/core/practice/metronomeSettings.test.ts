import { describe, expect, it } from "vitest";
import { isStoredMetronomeSettings, restoreMetronomeSettings, type StoredMetronomeSettings } from "./metronomeSettings";

describe("metronome settings kept on the device", () => {
  it("restores settings saved before the metronome had a volume, at the default volume", () => {
    const stored: StoredMetronomeSettings = { chronoiPerMinute: 120, grouping: 3 };
    expect(isStoredMetronomeSettings(stored)).toBe(true);
    expect(restoreMetronomeSettings(stored)).toEqual({ chronoiPerMinute: 120, grouping: 3, volume: 0.75 });
  });

  it("keeps a saved volume", () => {
    const stored: StoredMetronomeSettings = { chronoiPerMinute: 80, grouping: 2, volume: 0.3 };
    expect(isStoredMetronomeSettings(stored)).toBe(true);
    expect(restoreMetronomeSettings(stored)).toEqual(stored);
  });

  it("rejects a volume outside 0 to 1", () => {
    expect(isStoredMetronomeSettings({ chronoiPerMinute: 80, grouping: 2, volume: 2 })).toBe(false);
    expect(isStoredMetronomeSettings({ chronoiPerMinute: 80, grouping: 2, volume: "loud" })).toBe(false);
  });
});
