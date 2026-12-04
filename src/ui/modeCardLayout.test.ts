import { describe, expect, it } from "vitest";
import { MELOS_IDS, MODE_VARIANTS, type ModeId, type ModeVariant } from "../core/theory/modeVariants";
import { modeCardLayout } from "./modeCardLayout";

const layoutOf = (mode: ModeId) =>
  modeCardLayout(MELOS_IDS.map((melos) => ({ melos, variant: MODE_VARIANTS[mode][melos].value })));

describe("a Mode's card says nothing twice", () => {
  it("shows the 1st Mode's Intonation once: both Melos sing it, but their Dominant Degrees differ", () => {
    const layout = layoutOf("first");

    expect(layout.sharedIntonation?.melos).toEqual(["heirmologic", "sticheraric"]);
    expect(layout.sharedIntonation?.intonation.text).toBe("Ah-nah-nes");
    expect(layout.blocks.map((b) => b.melos)).toEqual([["heirmologic"], ["sticheraric"]]);
    expect(layout.blocks.every((b) => !b.showsIntonation)).toBe(true);
  });

  it("keeps a block for each Melos where they differ, each with its own Intonation", () => {
    const layout = layoutOf("second");

    expect(layout.sharedIntonation).toBeNull();
    expect(layout.blocks.map((b) => b.melos)).toEqual([["heirmologic"], ["sticheraric"]]);
    expect(layout.blocks.every((b) => b.showsIntonation)).toBe(true);
  });

  it("keeps both blocks while only one Melos has a known Intonation", () => {
    // The 3rd Mode's two Variants agree in everything but the Sticheraric Intonation, which is not known yet.
    const layout = layoutOf("third");

    expect(layout.sharedIntonation).toBeNull();
    expect(layout.blocks).toHaveLength(2);
  });

  it("merges Melos whose Variants are the same in everything into one block", () => {
    const third = MODE_VARIANTS.third.heirmologic.value;
    const layout = modeCardLayout<ModeVariant>([
      { melos: "heirmologic", variant: third },
      { melos: "sticheraric", variant: { ...third, dominants: [...third.dominants] } },
    ]);

    expect(layout.sharedIntonation).toBeNull();
    expect(layout.blocks).toHaveLength(1);
    expect(layout.blocks[0]!.melos).toEqual(["heirmologic", "sticheraric"]);
    expect(layout.blocks[0]!.showsIntonation).toBe(true);
  });

  it("no Mode today merges whole blocks, and only the 1st shares its Intonation", () => {
    const modes = Object.keys(MODE_VARIANTS) as ModeId[];
    expect(modes.filter((mode) => layoutOf(mode).blocks.length === 1)).toEqual([]);
    expect(modes.filter((mode) => layoutOf(mode).sharedIntonation)).toEqual(["first"]);
  });
});
