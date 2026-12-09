import type { MelosId, ModeId } from "./modeVariants";
import type { DegreeName, ReviewStatus } from "./tuningSystems";

/** Where a rule holds: in some Modes (one Melos, if it names one), in every Diatonic Mode, or after an Ajem on Zo. */
export type AttractionScope = { modes: readonly ModeId[]; melos?: MelosId } | "diatonic" | "ajem";

/** How the Degree is sung in that situation. */
export type AttractionTurn = "natural" | "lowered" | "raised";

/** One note of a Melody Path: a Degree from Ni to Ni', whether it is the Degree the rule is about, and whether the phrase ends on it. */
export interface PathNote {
  name: DegreeName;
  octave: 0 | 1;
  asked: boolean;
  ends: boolean;
}

/** The notes the melody passes through in the situation, in order: a picture of the rule, not a melody from a book. */
export type MelodyPath = readonly PathNote[];

/**
 * One situation in which a Degree moves or stays, as the courses describe it, retold in our own words. Only the
 * Zo of the Diatonic has a size (ADR-0008); the courses leave the others to oral tradition, so a rule says only
 * which way the Degree goes and whether it is a little.
 */
export interface AttractionRule<Id extends string = string> {
  id: Id;
  where: AttractionScope;
  degree: DegreeName;
  turn: AttractionTurn;
  /** The course says the move is slight. */
  slightly: boolean;
  /** The course says some chanters make the move and others do not. */
  disputed: boolean;
  /** How far the Degree moves, in moria of the 1881 Scale, where the source gives it: one size or a choice of sizes. */
  moria?: readonly number[];
  /** How the melody moves in the situation; two when the rule names two ways or holds both going up and coming down. */
  paths: readonly MelodyPath[];
  source: string;
  reviewStatus: ReviewStatus;
}

const SCHOOL = "Trisagion School of Byzantine Music";
const FIRST_MODE_OVERVIEW = `${SCHOOL}, Octoëchos 201: 1st Mode (2026), "1st Mode Sticheraric – Theoretical Overview", Melodic Attractions`;
const MODAL_THEORY = `${SCHOOL}, Octoëchos 201: 1st Mode (2026), "A Systematic Overview of Byzantine Modal Theory", Melodic Attractions`;
const PLAGAL_FIRST_REVIEW = `${SCHOOL}, ByzB 103: Byzantine Notation Fluency (2026), "Modal Theory Review: Plagal 1st Heirmologic"`;
const FOURTH_REVIEW = `${SCHOOL}, ByzB 103: Byzantine Notation Fluency (2026), "Modal Theory Review: 4th Mode Legetos"`;
const THIRD_REVIEW = `${SCHOOL}, ByzB 103: Byzantine Notation Fluency (2026), "Modal Theory Review: 3rd Mode"`;
const THIRD_OVERVIEW = `${SCHOOL}, Octoëchos 203: 3rd Mode (2026), "3rd Mode Theoretical Overview", Melodic Attractions`;
const FTHORES_INTRO = `${SCHOOL}, ByzB 103: Byzantine Notation Fluency (2026), "Introduction to Fthores"`;
const BOYER = 'John Michael Boyer, "Byzantine Chant: The Received Tradition. A Lesson Book"';
const boyer = (pages: string) => `${BOYER}, p. ${pages}, Melodic Attractions`;

/**
 * A Melody Path written as Degree names, lowest octave first: "Ni'" is the Ni above, a "*" marks the Degree the
 * rule is about, and a "|" after a note ends the phrase there. "Ga Vou* Pa" comes down from Ga through Vou to Pa.
 */
function path(notes: string): MelodyPath {
  return notes.split(" ").map((note) => {
    const ends = note.endsWith("|");
    const asked = note.replace("|", "").endsWith("*");
    const written = note.replace(/[*|]/g, "");
    const name = written.replace("'", "") as DegreeName;
    return { name, octave: written.endsWith("'") ? 1 : 0, asked, ends };
  });
}

const rule = <Id extends string>(
  id: Id,
  where: AttractionScope,
  degree: DegreeName,
  turn: AttractionTurn,
  source: string,
  paths: readonly string[],
  { slightly = false, disputed = false, moria }: { slightly?: boolean; disputed?: boolean; moria?: readonly number[] } = {},
): AttractionRule<Id> => ({
  id,
  where,
  degree,
  turn,
  slightly,
  disputed,
  ...(moria && { moria }),
  paths: paths.map(path),
  source,
  reviewStatus: "unreviewed",
});

/** Zo wherever it comes: passed going up, and coming down. */
const ZO_EITHER_WAY = ["Ke Zo* Ni'", "Ni' Zo* Ke"];

const FIRST = { modes: ["first"] } as const;
const PLAGAL_FOURTH = { modes: ["plagal-fourth"] } as const;
const THIRD = { modes: ["third"] } as const;
/** The Modes in which Ga leads to Di, the Base of Agia, only at a cadence on Di. */
const GA_LEADS_TO_DI = { modes: ["plagal-fourth", "fourth", "first"] } as const;
const GRAVE_ON_GA = { modes: ["grave"], melos: "heirmologic" } as const;
const GRAVE_ON_ZO = { modes: ["grave"], melos: "sticheraric" } as const;
const SECOND_ON_DI = { modes: ["second"], melos: "sticheraric" } as const;
const SECOND_ON_PA = { modes: ["second"], melos: "heirmologic" } as const;
const PLAGAL_SECOND_ON_DI = { modes: ["plagal-second"], melos: "heirmologic" } as const;
const PLAGAL_SECOND_ON_PA = { modes: ["plagal-second"], melos: "sticheraric" } as const;
/** The course's 4th Mode Legetos, the 4th Mode Heirmologic on Vou here. */
const FOURTH_LEGETOS = { modes: ["fourth"], melos: "heirmologic" } as const;

/**
 * The Attractions the courses describe, in the order a student meets them: the 1st Mode, the Zo of every Diatonic
 * Mode, the other Diatonic Modes, then the 3rd Mode and the Ajem. The Vou of the Grave Mode is left out: the courses
 * set it a half step below Ga, which the Enharmonic Scale of the Grave Mode already does, so it is no Attraction here.
 */
export const ATTRACTION_RULES = [
  rule("first-vou-up", FIRST, "Vou", "natural", FIRST_MODE_OVERVIEW, ["Pa Vou* Ga Di"]),
  rule("first-vou-down-to-pa", FIRST, "Vou", "lowered", FIRST_MODE_OVERVIEW, ["Ga Vou* Pa"], { slightly: true }),
  rule("first-vou-around-ga", FIRST, "Vou", "raised", FIRST_MODE_OVERVIEW, ["Ga Vou* Ga"], { slightly: true }),
  rule("plagal-first-vou-down-to-pa", { modes: ["plagal-first"] }, "Vou", "lowered", PLAGAL_FIRST_REVIEW, ["Ga Vou* Pa"], { disputed: true }),
  rule("diatonic-zo-turns-back", "diatonic", "Zo", "lowered", FIRST_MODE_OVERVIEW, ["Di Ke Zo* Ke"]),
  rule("diatonic-zo-up-to-ni", "diatonic", "Zo", "natural", FTHORES_INTRO, ["Ke Zo* Ni'"]),
  rule("diatonic-zo-down-from-ni", "diatonic", "Zo", "lowered", FTHORES_INTRO, ["Ni' Zo* Ke"]),
  rule("diatonic-zo-ends-on-zo", "diatonic", "Zo", "natural", FIRST_MODE_OVERVIEW, ["Ke Zo* Ke Zo*|"]),
  rule("diatonic-zo-ends-above", "diatonic", "Zo", "natural", FIRST_MODE_OVERVIEW, ["Ke Zo* Ni'|"]),
  rule("first-sticheraric-zo", { modes: ["first"], melos: "sticheraric" }, "Zo", "lowered", FIRST_MODE_OVERVIEW, ZO_EITHER_WAY),
  rule("fourth-pa-down-to-ni", FOURTH_LEGETOS, "Pa", "raised", FOURTH_REVIEW, ["Vou Pa* Ni", "Vou Pa* Vou"]),
  rule("fourth-pa-ends-on-pa", FOURTH_LEGETOS, "Pa", "natural", FOURTH_REVIEW, ["Ga Vou Pa*|"]),
  rule("plagal-fourth-pa-to-vou", { modes: ["plagal-fourth"] }, "Pa", "raised", MODAL_THEORY, ["Ni Pa* Vou|"]),
  rule("third-vou-to-ga", { modes: ["third"] }, "Vou", "raised", THIRD_OVERVIEW, ["Pa Vou* Ga"]),
  rule("third-zo", { modes: ["third"] }, "Zo", "lowered", THIRD_REVIEW, ZO_EITHER_WAY),
  rule("ajem-zo", "ajem", "Zo", "lowered", FTHORES_INTRO, ["Ke Zo* Ni'"]),

  // Boyer, Chapters 3-5 (ADR-0025): each situation with the sizes he gives for it. His hard Diatonic is our
  // Enharmonic, which already raises Vou by his 2 moria, so his Vou raised 4 is our 2 there.
  rule("boyer-plagal-fourth-zo-leads-to-ni", PLAGAL_FOURTH, "Zo", "raised", boyer("209"), ["Ni' Zo* Ni'|"], { moria: [2, 4] }),
  rule("boyer-plagal-fourth-pa-passing", PLAGAL_FOURTH, "Pa", "raised", boyer("209"), ["Ni Pa* Vou Ga"], { moria: [2] }),
  rule("boyer-plagal-fourth-pa-neighbor", PLAGAL_FOURTH, "Pa", "raised", boyer("209"), ["Vou Pa* Vou"], { moria: [4] }),
  rule("boyer-ga-leads-to-di", GA_LEADS_TO_DI, "Ga", "raised", boyer("209-210, 226, 242-243"), ["Vou Ga* Di|"], { moria: [2, 4] }),
  rule("boyer-ga-no-rest-on-di", GA_LEADS_TO_DI, "Ga", "natural", boyer("209-210, 226, 242-243"), ["Di Ga* Vou Pa|"]),
  rule("boyer-fourth-pa-passing", FOURTH_LEGETOS, "Pa", "raised", boyer("225"), ["Ni Pa* Vou"], { moria: [2, 4] }),
  rule("boyer-fourth-pa-from-above", FOURTH_LEGETOS, "Pa", "raised", boyer("225"), ["Ga Vou Pa* Vou|"], { moria: [4, 6] }),
  rule("boyer-fourth-ke-to-zo", FOURTH_LEGETOS, "Ke", "raised", boyer("227"), ["Di Ke* Zo|"], { moria: [2, 4] }),
  rule("boyer-fourth-ke-to-vou", FOURTH_LEGETOS, "Ke", "lowered", boyer("227"), ["Zo Ke* Di Ga Vou|"], { moria: [2] }),
  rule("boyer-first-vou-ends-on-ga", { modes: ["first"], melos: "heirmologic" }, "Vou", "raised", boyer("243"), ["Pa Vou* Ga|"], { moria: [2] }),
  rule("boyer-first-vou-leads-to-ga", { modes: ["first"], melos: "sticheraric" }, "Vou", "raised", boyer("255"), ["Ga Vou* Ga|"], { moria: [2, 4] }),
  rule("boyer-first-di-towards-ga", FIRST, "Di", "lowered", boyer("243, 256"), ["Ga Di* Ga|"], { moria: [2, 4, 6], disputed: true }),
  rule("boyer-plagal-first-ga-to-di", { modes: ["plagal-first"], melos: "sticheraric" }, "Ga", "raised", boyer("296"), ["Vou Ga* Di|"], { moria: [2, 4, 6] }),
  rule("boyer-third-vou-neighbor", THIRD, "Vou", "raised", boyer("335"), ["Ga Vou* Ga|"], { moria: [2] }),
  rule("boyer-third-di-passing", THIRD, "Di", "raised", boyer("336"), ["Ga Di* Ke|"], { moria: [2] }),
  rule("boyer-third-di-neighbor", THIRD, "Di", "raised", boyer("336"), ["Ke Di* Ke|"], { moria: [4] }),
  rule("boyer-third-pa-final", { modes: ["third"], melos: "sticheraric" }, "Pa", "raised", boyer("337"), ["Ni Pa* Vou Ga|"], { moria: [4] }),
  rule("boyer-grave-vou-final", GRAVE_ON_GA, "Vou", "raised", boyer("349"), ["Pa Vou* Ga|"], { moria: [2] }),
  rule("boyer-grave-pa-to-vou", GRAVE_ON_GA, "Pa", "raised", boyer("349"), ["Ni Pa* Vou Ga|"], { moria: [2, 4] }),
  rule("boyer-grave-di-to-ke", GRAVE_ON_GA, "Di", "raised", boyer("349"), ["Ga Di* Ke|"], { moria: [2, 4] }),
  rule("boyer-grave-zo-ke-passing", GRAVE_ON_ZO, "Ke", "raised", boyer("380"), ["Di Ke* Zo"], { moria: [4] }),
  rule("boyer-grave-zo-ke-neighbor", GRAVE_ON_ZO, "Ke", "raised", boyer("380"), ["Zo Ke* Zo|"], { moria: [4, 6] }),
  rule("boyer-grave-zo-di-towards-ga", GRAVE_ON_ZO, "Di", "lowered", boyer("381, 256"), ["Ga Di* Ga|"], { moria: [2, 4, 6] }),
  rule("boyer-second-ga-passing", SECOND_ON_DI, "Ga", "raised", boyer("422"), ["Vou Ga* Di Ke"], { moria: [2] }),
  rule("boyer-second-ga-to-di", SECOND_ON_DI, "Ga", "raised", boyer("422"), ["Vou Ga* Di|", "Di Ga* Di|"], { moria: [4, 6] }),
  rule("boyer-second-pa-neighbor", SECOND_ON_DI, "Pa", "raised", boyer("422"), ["Vou Pa* Vou"], { moria: [4] }),
  rule("boyer-second-pa-to-vou", SECOND_ON_DI, "Pa", "raised", boyer("422"), ["Ni Pa* Vou|"], { moria: [6] }),
  rule("boyer-second-ke-to-zo", SECOND_ON_DI, "Ke", "raised", boyer("422"), ["Di Ke* Zo|"], { moria: [2, 4] }),
  rule("boyer-second-zo-to-ni", SECOND_ON_DI, "Zo", "raised", boyer("422"), ["Ke Zo* Ni'|"], { moria: [2, 4] }),
  rule("boyer-plagal-second-ga-passing", PLAGAL_SECOND_ON_DI, "Ga", "raised", boyer("465"), ["Vou Ga* Di Ke"], { moria: [2] }),
  rule("boyer-plagal-second-ga-to-di", PLAGAL_SECOND_ON_DI, "Ga", "raised", boyer("465"), ["Vou Ga* Di|", "Di Ga* Di|"], { moria: [4, 6] }),
  rule("boyer-plagal-second-pa-neighbor", PLAGAL_SECOND_ON_DI, "Pa", "raised", boyer("465"), ["Vou Pa* Vou"], { moria: [4] }),
  rule("boyer-plagal-second-pa-to-vou", PLAGAL_SECOND_ON_DI, "Pa", "raised", boyer("465"), ["Ni Pa* Vou|"], { moria: [6, 8] }),
  rule("boyer-plagal-second-ke-to-zo", PLAGAL_SECOND_ON_DI, "Ke", "raised", boyer("465"), ["Di Ke* Zo|"], { moria: [2, 4] }),
  rule("boyer-plagal-second-ni-to-pa", PLAGAL_SECOND_ON_PA, "Ni", "raised", boyer("437"), ["Pa Ni* Pa|"], { moria: [4, 6] }),
  rule("boyer-plagal-second-ga-down", PLAGAL_SECOND_ON_PA, "Ga", "lowered", boyer("437"), ["Di Ga* Vou"], { moria: [2] }),
  rule("boyer-second-ni-to-pa", SECOND_ON_PA, "Ni", "raised", boyer("452"), ["Pa Ni* Pa|"], { moria: [4, 6] }),
  rule("boyer-second-ga-down", SECOND_ON_PA, "Ga", "lowered", boyer("452"), ["Di Ga* Vou"], { moria: [2] }),
] as const;

export type AttractionRuleId = (typeof ATTRACTION_RULES)[number]["id"];

/** Where the Deck as a whole comes from: the courses, then Boyer, retold. */
export const ATTRACTION_RULES_SOURCE = `${SCHOOL}, Octoëchos 201 and 203 and ByzB 103 courses, and ${BOYER}, Chapters 3-5, retold in our own words`;
