import { describe, expect, it } from "vitest";
import { MELOS_IDS, MODE_VARIANTS } from "../theory/modeVariants";
import { PMC_1881 } from "../theory/tuningSystems";
import { DECKS, cardsOf } from "./decks";

describe("Decks", () => {
  it("has a Card for every Fthora sign, each with its Genus and the Degrees it names", () => {
    const fthores = cardsOf("fthores");

    expect(fthores).toHaveLength(12);
    expect(fthores.find((c) => c.id === "fthora:diatonic-ke")).toMatchObject({
      kind: "fthora",
      sign: "diatonic-ke",
      genus: "diatonic",
      degrees: [{ name: "Ke", octave: 0 }],
    });
    expect(fthores.find((c) => c.id === "fthora:diatonic-ni-high")).toMatchObject({ degrees: [{ name: "Ni", octave: 1 }] });
    expect(fthores.find((c) => c.id === "fthora:hard-chromatic-pa")).toMatchObject({
      genus: "hard-chromatic",
      degrees: [
        { name: "Pa", octave: 0 },
        { name: "Ga", octave: 0 },
        { name: "Ke", octave: 0 },
        { name: "Ni", octave: 1 },
      ],
    });
  });

  it("has a Martyria Card for every Degree from Ni to Ni' in every Genus", () => {
    const martyries = cardsOf("martyries");

    expect(martyries).toHaveLength(32);
    expect(martyries.find((c) => c.id === "martyria:enharmonic:Ga")).toMatchObject({
      kind: "martyria",
      genus: "enharmonic",
      degree: { name: "Ga", octave: 0 },
      martyria: { rootSign: "nana", fthora: "enharmonic" },
    });
    expect(martyries.find((c) => c.id === "martyria:diatonic:Ni'")).toMatchObject({
      degree: { name: "Ni", octave: 1 },
      martyria: { letterOctave: 1, rootSign: "nana" },
    });
  });

  it("has a Modal Signature Card for every Mode, with the Base and the Fthora written after it", () => {
    const signatures = cardsOf("signatures");

    expect(signatures.map((c) => (c.kind === "signature" ? c.mode : null))).toEqual([
      "first",
      "second",
      "third",
      "fourth",
      "plagal-first",
      "plagal-second",
      "grave",
      "plagal-fourth",
    ]);
    expect(signatures.find((c) => c.id === "signature:first")).toMatchObject({
      kind: "signature",
      base: { name: "Pa", octave: 0 },
      fthora: "diatonic-pa",
    });
    expect(signatures.find((c) => c.id === "signature:second")).toMatchObject({ base: { name: "Di", octave: 0 }, fthora: "soft-chromatic-di" });
    expect(signatures.find((c) => c.id === "signature:fourth")).toMatchObject({ base: { name: "Di", octave: 0 }, fthora: "diatonic-di" });
    expect(signatures.find((c) => c.id === "signature:plagal-second")).toMatchObject({
      base: { name: "Pa", octave: 0 },
      fthora: "hard-chromatic-pa",
      fthoraGenus: "hard-chromatic",
      fthoraDegree: { name: "Pa", octave: 0 },
    });
    // The Grave is on the low Zo, with the sign the Diatonic Fthora of Pa is written with.
    expect(signatures.find((c) => c.id === "signature:grave")).toMatchObject({ base: { name: "Zo", octave: -1 }, fthora: "diatonic-pa" });
    expect(signatures.find((c) => c.id === "signature:plagal-fourth")).toMatchObject({ base: { name: "Ni", octave: 0 }, fthora: "diatonic-ni-low" });
  });

  it("has a Neume Card for every Neume with a name, and nothing else", () => {
    const neumes = cardsOf("neumes");

    expect(neumes.map((c) => (c.kind === "neume" ? c.neume : c.kind))).toEqual([
      "ison",
      "oligon",
      "kentima",
      "kentimata",
      "petasti",
      "apostrofos",
      "elafron",
      "yporroi",
      "chamili",
      "running-elafron",
    ]);
  });

  it("has an Interval Card for every written form on the handout, with the steps it sings", () => {
    const intervals = cardsOf("intervals").filter((c) => c.kind === "interval");

    expect(intervals).toHaveLength(39);
    expect(intervals.find((c) => c.id === "interval:oligon-ypsili-right")).toMatchObject({ steps: [4], ornament: false });
    expect(intervals.find((c) => c.id === "interval:chamili-elafron-apostrofos")).toMatchObject({ steps: [-7] });
    expect(intervals.find((c) => c.id === "interval:oligon-apostrofos-kentimata")).toMatchObject({ steps: [-1, 1] });
    expect(intervals.find((c) => c.id === "interval:petasti-oligon")).toMatchObject({ steps: [2], ornament: true });
  });

  it("brings the intervals in simplest first: one sign, several signs, two notes, then the Petasti", () => {
    const signs = cardsOf("intervals").map((c) => (c.kind === "interval" ? c.sign : null));

    expect(signs.slice(0, 6)).toEqual(["ison", "oligon", "kentimata", "apostrofos", "elafron", "chamili"]);
    expect(signs.slice(6, 9)).toEqual(["oligon-ison", "oligon-apostrofos", "oligon-kentima-middle"]);
    expect(signs.at(18)).toBe("chamili-elafron-apostrofos");
    expect(signs.slice(19, 21)).toEqual(["yporroi", "running-elafron"]);
    expect(signs.slice(24, 26)).toEqual(["petasti", "petasti-ison"]);
    expect(signs.at(-1)).toBe("petasti-chamili-elafron-apostrofos");
  });

  it("covers every interval from up seven to down seven, plainly written and with the Petasti", () => {
    const intervals = cardsOf("intervals").filter((c) => c.kind === "interval" && c.steps.length === 1);
    const reached = (ornament: boolean) =>
      [...new Set(intervals.filter((c) => c.kind === "interval" && c.ornament === ornament).map((c) => (c.kind === "interval" ? c.steps[0] : 0)))].sort(
        (a, b) => a! - b!,
      );

    const all = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7];
    expect(reached(false)).toEqual(all);
    expect(reached(true)).toEqual(all);
  });

  it("has an Attraction Card for every rule from the courses and from Boyer, each with the Degree it moves and how", () => {
    const attractions = cardsOf("attractions");

    expect(attractions).toHaveLength(51);
    expect(attractions.filter((c) => c.id.startsWith("attraction:boyer-"))).toHaveLength(35);
    expect(attractions.find((c) => c.id === "attraction:first-vou-down-to-pa")).toMatchObject({
      kind: "attraction",
      where: { modes: ["first"] },
      degree: "Vou",
      turn: "lowered",
      slightly: true,
    });
    expect(attractions.find((c) => c.id === "attraction:diatonic-zo-turns-back")).toMatchObject({
      where: "diatonic",
      degree: "Zo",
      turn: "lowered",
      slightly: false,
    });
    expect(attractions.find((c) => c.id === "attraction:fourth-pa-ends-on-pa")).toMatchObject({ degree: "Pa", turn: "natural" });
    expect(attractions.find((c) => c.id === "attraction:plagal-first-vou-down-to-pa")).toMatchObject({ turn: "lowered", disputed: true });
  });

  it("asks about Zo going up and coming down in every Diatonic Mode, so the student meets both answers", () => {
    const zo = cardsOf("attractions").filter((c) => c.kind === "attraction" && c.where === "diatonic" && c.degree === "Zo");

    expect(new Set(zo.map((c) => (c.kind === "attraction" ? c.turn : null)))).toEqual(new Set(["natural", "lowered"]));
  });

  it("gives Zo its place above Ke in moria, the one Attraction a source sizes, and no other Degree a size", () => {
    const attractions = cardsOf("attractions");

    expect(attractions.find((c) => c.id === "attraction:diatonic-zo-turns-back")).toMatchObject({ aboveKe: 6 });
    expect(attractions.find((c) => c.id === "attraction:diatonic-zo-up-to-ni")).toMatchObject({ aboveKe: 10 });
    for (const card of attractions) {
      if (card.kind === "attraction" && card.degree !== "Zo") expect(card).not.toHaveProperty("aboveKe");
    }
  });

  it("draws for every Attraction the path of the melody through the Degree it asks about", () => {
    for (const card of cardsOf("attractions")) {
      if (card.kind !== "attraction") continue;
      expect(card.paths.length).toBeGreaterThan(0);
      for (const path of card.paths) {
        expect(path.length).toBeGreaterThanOrEqual(2);
        expect(path.some((step) => step.asked && step.name === card.degree)).toBe(true);
      }
    }
  });

  it("places each step of a path on the Scale of its Mode, in moria above Ni", () => {
    const at = (id: string) => cardsOf("attractions").find((c) => c.id === `attraction:${id}`);
    const steps = (id: string) => {
      const card = at(id);
      return card?.kind === "attraction" ? card.paths.map((path) => path.map(({ name, octave, moria, asked, ends }) => ({ name, octave, moria, asked, ends }))) : [];
    };

    expect(steps("first-vou-down-to-pa")).toEqual([
      [
        { name: "Ga", octave: 0, moria: 30, asked: false, ends: false },
        { name: "Vou", octave: 0, moria: 22, asked: true, ends: false },
        { name: "Pa", octave: 0, moria: 12, asked: false, ends: false },
      ],
    ]);
    // The 3rd Mode is Enharmonic: Vou sits a half step under Ga.
    expect(steps("third-vou-to-ga")[0]!.map(({ moria }) => moria)).toEqual([12, 24, 30]);
    // Either way the melody may go, two paths.
    expect(steps("fourth-pa-down-to-ni").map((path) => path.map(({ name }) => name))).toEqual([
      ["Vou", "Pa", "Ni"],
      ["Vou", "Pa", "Vou"],
    ]);
    expect(steps("diatonic-zo-down-from-ni")[0]![0]).toMatchObject({ name: "Ni", octave: 1, moria: 72 });
  });

  it("marks where a phrase ends when the rule depends on it", () => {
    const last = (id: string) => {
      const card = cardsOf("attractions").find((c) => c.id === `attraction:${id}`);
      return card?.kind === "attraction" ? card.paths[0]!.at(-1) : undefined;
    };

    expect(last("fourth-pa-ends-on-pa")).toMatchObject({ name: "Pa", asked: true, ends: true });
    expect(last("diatonic-zo-ends-above")).toMatchObject({ name: "Ni", octave: 1, asked: false, ends: true });
    expect(last("diatonic-zo-up-to-ni")).toMatchObject({ ends: false });
  });

  it("names a course, or the page of Boyer, for every Attraction rule", () => {
    for (const card of cardsOf("attractions")) {
      if (card.kind !== "attraction") continue;
      if (card.rule.startsWith("boyer-")) expect(card.source).toMatch(/^John Michael Boyer, .*, p\. \d{3}/);
      else expect(card.source).toMatch(/Trisagion School of Byzantine Music, (Octoëchos|ByzB) \d{3}/);
    }
  });

  it("says how far Boyer moves a Degree in each situation, and leaves the courses' rules without sizes", () => {
    const at = (id: string) => cardsOf("attractions").find((c) => c.id === `attraction:${id}`);

    expect(at("boyer-plagal-fourth-pa-passing")).toMatchObject({ degree: "Pa", turn: "raised", moria: [2] });
    expect(at("boyer-plagal-fourth-pa-neighbor")).toMatchObject({ degree: "Pa", turn: "raised", moria: [4] });
    expect(at("boyer-fourth-ke-to-vou")).toMatchObject({ degree: "Ke", turn: "lowered", moria: [2] });
    expect(at("boyer-plagal-second-pa-to-vou")).toMatchObject({ moria: [6, 8] });
    expect(at("boyer-first-di-towards-ga")).toMatchObject({ turn: "lowered", moria: [2, 4, 6], disputed: true });
    expect(at("boyer-ga-no-rest-on-di")).toMatchObject({ turn: "natural" });
    expect(at("boyer-ga-no-rest-on-di")).not.toHaveProperty("moria");
    for (const card of cardsOf("attractions")) {
      if (card.kind !== "attraction") continue;
      if (!card.rule.startsWith("boyer-")) expect(card).not.toHaveProperty("moria");
      else if (card.turn !== "natural") expect(card.moria!.length).toBeGreaterThan(0);
      // A Zo Boyer sizes says how far it moves, not where it sits above Ke.
      if (card.moria) expect(card).not.toHaveProperty("aboveKe");
    }
  });

  it("asks about Boyer's moves only as the Ladder offers them, in the same Mode Variants and sizes", () => {
    for (const card of cardsOf("attractions")) {
      if (card.kind !== "attraction" || !card.moria || typeof card.where === "string") continue;
      const { modes, melos } = card.where;
      for (const mode of modes) {
        for (const m of melos ? [melos] : MELOS_IDS) {
          const genus = MODE_VARIANTS[mode][m].value.genus;
          const offered = PMC_1881.attractions
            .map(({ value }) => value)
            .filter((a) => a.genus === genus && a.id === `${card.degree.toLowerCase()}-${card.turn}` && a.modes.some((v) => v.mode === mode && v.melos === m))
            .flatMap((a) => a.sizes.map(Math.abs));
          expect({ rule: card.rule, mode, melos: m, sizes: card.moria.filter((n) => offered.includes(n)) }).toEqual({ rule: card.rule, mode, melos: m, sizes: card.moria });
        }
      }
    }
  });

  it("draws Boyer's situations on the Scale of their Mode", () => {
    const moria = (id: string) => {
      const card = cardsOf("attractions").find((c) => c.id === `attraction:${id}`);
      return card?.kind === "attraction" ? card.paths[0]!.map((step) => step.moria) : [];
    };

    // The 3rd Mode is Enharmonic: Vou a half step under Ga.
    expect(moria("boyer-third-vou-neighbor")).toEqual([30, 24, 30]);
    // The 2nd Mode on Di is soft chromatic, the Plagal 2nd on Pa hard chromatic.
    expect(moria("boyer-second-pa-to-vou")).toEqual([0, 8, 22]);
    expect(moria("boyer-plagal-second-ga-down")).toEqual([42, 38, 18]);
  });

  it("gives every Card an id of its own", () => {
    const ids = Object.values(DECKS).flatMap((deck) => deck.cards.map((c) => c.id));

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names the source of every Deck", () => {
    for (const deck of Object.values(DECKS)) expect(deck.source).toMatch(/Trisagion/);
  });
});
