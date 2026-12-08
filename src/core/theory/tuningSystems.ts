import type { ModeId, ModeVariantKey } from "./modeVariants";

/**
 * Tuning Systems as sourced data (ADR-0001).
 * No interval size may be hard-coded anywhere else; code reads it from here.
 */

export type DegreeName = "Ni" | "Pa" | "Vou" | "Ga" | "Di" | "Ke" | "Zo";

export const DEGREE_NAMES: readonly DegreeName[] = ["Ni", "Pa", "Vou", "Ga", "Di", "Ke", "Zo"];

export const GENUS_IDS = ["diatonic", "soft-chromatic", "hard-chromatic", "enharmonic"] as const;

export type GenusId = (typeof GENUS_IDS)[number];

export type TuningSystemId = "pmc-1881";

export type ReviewStatus = "unreviewed" | "reviewed";

export interface SourcedValue<T> {
  value: T;
  source: string;
  reviewStatus: ReviewStatus;
}

/**
 * How a Genus spaces the Degrees: a cycle of intervals in moria that repeats up and down the Scale,
 * starting on a given Degree. Ni is always at 0 moria. A cycle need not span an octave: the chromatic
 * Genera repeat a tetrachord plus a tone (42 moria), the Enharmonic every three Degrees (30 moria),
 * so their upper Ni can differ from an octave above Ni.
 */
export interface IntervalCycle {
  /** The Degree whose interval to the next Degree up is `intervals[0]`, in the octave of Ni. */
  from: DegreeName;
  intervals: readonly number[];
}

/** A Degree raised or lowered towards a neighbouring Dominant Degree. */
export const ATTRACTION_IDS = [
  "ni-raised",
  "pa-raised",
  "vou-lowered",
  "vou-raised",
  "ga-lowered",
  "ga-raised",
  "di-lowered",
  "di-raised",
  "ke-lowered",
  "ke-raised",
  "zo-lowered",
  "zo-raised",
] as const;
export type AttractionId = (typeof ATTRACTION_IDS)[number];

export interface Attraction {
  id: AttractionId;
  genus: GenusId;
  /** The Degree that moves: the rule goes with the name, so it follows a Fthora that renames. */
  degree: DegreeName;
  /** Only in this octave, where the Genus does not repeat by the octave; else in every octave. */
  octave?: number;
  /** The sizes the source gives, in moria, smallest first; negative lowers. */
  sizes: readonly number[];
  /** No source gives the size: it is the project's assumption until a reviewer gives one (ADR-0016). */
  assumed: boolean;
  /** The Mode Variants the source names it in. */
  modes: readonly ModeVariantKey[];
}

export interface TuningSystem {
  id: TuningSystemId;
  name: string;
  /** Moria that make a frequency ratio of 2:1. */
  moriaPerOctave: number;
  genera: Record<GenusId, SourcedValue<IntervalCycle>>;
  /** Each one as one source gives it for some Mode Variants; the same move may come again for others. */
  attractions: readonly SourcedValue<Attraction>[];
}

/**
 * Trisagion School of Byzantine Music, "The Scales" chart. Values are read off the chart; Degrees beyond
 * its printed range follow the chart's own repeating pattern. Unreviewed until the project's reviewer
 * checks them.
 */
const TRISAGION_SCALES =
  "Trisagion School of Byzantine Music, \"The Scales\" chart (Free Resources, trisagionschool.org)";

/**
 * The course says Zo' (the Zo above Ke) is natural going up, 10 moria above Ke, and flat coming down, 6 moria
 * above Ke, in every Diatonic Mode. Other Attractions it describes (Vou in the 1st Mode, Pa in the Plagal 4th) are
 * "slight" and, by the school's own choice, given no size.
 */
const TRISAGION_OCTOECHOS_201 =
  'Trisagion School of Byzantine Music, Octoëchos 201: 1st Mode (2026), "1st Mode Sticheraric – Theoretical Overview", Melodic Attractions';

/** The size the courses leave unsaid ("slightly"), taken as 2 moria until a reviewer gives one (ADR-0016). */
const ASSUMED_MORIA = 2;
const ASSUMED = `; the course gives no size, ${ASSUMED_MORIA} moria is assumed`;
const TRISAGION_MODAL_THEORY =
  'Trisagion School of Byzantine Music, Octoëchos 201: 1st Mode (2026), "A Systematic Overview of Byzantine Modal Theory", Melodic Attractions (Pa towards Vou in the Plagal 4th Mode)';
const TRISAGION_OCTOECHOS_203 =
  'Trisagion School of Byzantine Music, Octoëchos 203: 3rd Mode (2026), "3rd Mode Theoretical Overview", Melodic Attractions (Vou towards Ga)';

/**
 * Boyer's lesson book gives, for each Mode, which Degree moves towards which and by how many moria (2, 4, 6 or 8
 * of the 1881 Scale), the size depending on the turn of the melody. We keep every size he gives (ADR-0024).
 */
const BOYER = 'John Michael Boyer, "Byzantine Chant: The Received Tradition. A Lesson Book", Melodic Attractions';
const boyer = (pages: string, what: string) => `${BOYER}, p. ${pages} (${what})`;

const H = (mode: ModeId): ModeVariantKey => ({ mode, melos: "heirmologic" });
const S = (mode: ModeId): ModeVariantKey => ({ mode, melos: "sticheraric" });
const both = (mode: ModeId): ModeVariantKey[] => [H(mode), S(mode)];
/**
 * The Diatonic Mode Variants Zo' falls in. Not the Grave Mode on the low Zo: Zo is its Base, and lowered it would
 * meet a raised Ke.
 */
const DIATONIC_MODES: ModeVariantKey[] = [...both("first"), ...both("fourth"), ...both("plagal-first"), ...both("plagal-fourth")];

/** An Attraction as a source gives it; a second source, if any, names the move without a size. */
function attraction(
  id: AttractionId,
  genus: GenusId,
  sizes: readonly number[],
  modes: readonly ModeVariantKey[],
  source: string,
  { assumed = false, octave }: { assumed?: boolean; octave?: number } = {},
  alsoIn?: string,
): SourcedValue<Attraction> {
  const degree = DEGREE_NAMES.find((name) => name.toLowerCase() === id.split("-")[0])!;
  return {
    value: { id, genus, degree, sizes, assumed, modes, ...(octave === undefined ? {} : { octave }) },
    source: alsoIn ? `${source}; also named in ${alsoIn}` : source,
    reviewStatus: "unreviewed",
  };
}

export const PMC_1881: TuningSystem = {
  id: "pmc-1881",
  name: "Patriarchal Music Committee 1881",
  moriaPerOctave: 72,
  genera: {
    diatonic: { value: { from: "Ni", intervals: [12, 10, 8, 12, 12, 10, 8] }, source: TRISAGION_SCALES, reviewStatus: "unreviewed" },
    "soft-chromatic": { value: { from: "Ni", intervals: [8, 14, 8, 12] }, source: TRISAGION_SCALES, reviewStatus: "unreviewed" },
    "hard-chromatic": { value: { from: "Pa", intervals: [6, 20, 4, 12] }, source: TRISAGION_SCALES, reviewStatus: "unreviewed" },
    enharmonic: { value: { from: "Ni", intervals: [12, 12, 6] }, source: TRISAGION_SCALES, reviewStatus: "unreviewed" },
  },
  attractions: [
    // Trisagion: Zo' flat by 4 moria in every Diatonic Mode; the others are slight and unsized (ADR-0008, ADR-0016).
    attraction("zo-lowered", "diatonic", [-4], DIATONIC_MODES, TRISAGION_OCTOECHOS_201),
    attraction("vou-lowered", "diatonic", [-ASSUMED_MORIA], [...both("first"), ...both("plagal-first")], `${TRISAGION_OCTOECHOS_201} (Vou towards Pa)${ASSUMED}`, { assumed: true }),
    // Boyer, Chapter Three: the soft-diatonic Modes.
    attraction("pa-raised", "diatonic", [2, 4], both("plagal-fourth"), boyer("209", "Plagal 4th: Pa towards Vou"), {}, TRISAGION_MODAL_THEORY),
    attraction("ga-raised", "diatonic", [2, 4], both("plagal-fourth"), boyer("209-210", "Plagal 4th: Ga towards Di")),
    attraction("zo-raised", "diatonic", [2, 4], both("plagal-fourth"), boyer("209", "Plagal 4th: Zo towards Ni")),
    attraction("pa-raised", "diatonic", [2, 4, 6], [H("fourth")], boyer("225", "4th Legetos: Pa towards Vou"), {}, TRISAGION_MODAL_THEORY),
    attraction("ga-raised", "diatonic", [2, 4], [H("fourth")], boyer("226", "4th Legetos: Ga towards Di")),
    attraction("ke-raised", "diatonic", [2, 4], [H("fourth")], boyer("227", "4th Legetos: Ke towards Zo', sized as in Agia, p. 201")),
    attraction("ke-lowered", "diatonic", [-2], [H("fourth")], boyer("227", "4th Legetos: Ke a fourth above Vou")),
    attraction("ga-raised", "diatonic", [2, 4], [H("first")], boyer("242-243", "1st Heirmologic: Ga towards Di")),
    attraction("vou-raised", "diatonic", [2], [H("first")], boyer("243", "1st Heirmologic: Vou towards Ga"), {}, `${TRISAGION_OCTOECHOS_201} (Vou towards Ga)`),
    attraction("di-lowered", "diatonic", [-2, -4, -6], [H("first")], boyer("243", "1st Heirmologic: Di towards Ga, sized as in the Sticheraric, p. 256")),
    attraction("vou-raised", "diatonic", [2, 4], [S("first")], boyer("255", "1st Sticheraric: Vou towards Ga"), {}, `${TRISAGION_OCTOECHOS_201} (Vou towards Ga)`),
    attraction("di-lowered", "diatonic", [-2, -4, -6], [S("first")], boyer("256", "1st Sticheraric: Di towards Ga")),
    attraction("ga-raised", "diatonic", [2, 4], [S("first")], boyer("256", "1st Sticheraric: Ga towards Di")),
    attraction("vou-raised", "diatonic", [2], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Vou towards Ga")),
    attraction("pa-raised", "diatonic", [2, 4], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Pa towards Vou")),
    attraction("di-lowered", "diatonic", [-2, -4], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Di towards Ga")),
    attraction("ga-raised", "diatonic", [2, 4, 6], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Ga towards Di")),
    attraction("ke-raised", "diatonic", [2, 4], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Ke towards Zo'")),
    attraction("ke-lowered", "diatonic", [-2], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Ke a fourth above Vou")),
    attraction("zo-raised", "diatonic", [2, 4], [S("fourth")], boyer("271", "4th Sticheraric on Pa: Zo' towards Ni'")),
    // Boyer, Chapter Four: the soft- and hard-diatonic Modes.
    attraction("ga-raised", "diatonic", [2, 4, 6], [S("plagal-first")], boyer("296", "Plagal 1st Sticheraric: Ga towards Di")),
    attraction("ke-raised", "diatonic", [4, 6], [S("grave")], boyer("380", "Grave on Zo: Ke towards Zo")),
    attraction("di-lowered", "diatonic", [-2, -4, -6], [S("grave")], boyer("381", "Grave on Zo: Di towards Ga, sized as in the 1st Mode, p. 256")),
    // Boyer's hard-diatonic Scale is our Enharmonic: his Vou raised by 2 is already in it, so his 4 is our 2.
    attraction("pa-raised", "enharmonic", [2, 4], [...both("third"), H("grave")], boyer("337, 349", "3rd and Grave: Pa towards Vou"), { octave: 0 }),
    attraction("vou-raised", "enharmonic", [2], [...both("third"), H("grave")], boyer("335, 349", "3rd and Grave: Vou towards Ga, his 4 moria from the soft Diatonic"), { octave: 0 }, TRISAGION_OCTOECHOS_203),
    attraction("di-raised", "enharmonic", [2, 4], [...both("third"), H("grave")], boyer("336, 349", "3rd and Grave: Di towards Ke"), { octave: 0 }),
    // Boyer, Chapter Five: the chromatic Modes.
    attraction("pa-raised", "soft-chromatic", [4, 6], [S("second")], boyer("422", "2nd Sticheraric on Di: Pa towards Vou"), { octave: 0 }),
    attraction("ga-raised", "soft-chromatic", [2, 4, 6], [S("second")], boyer("422", "2nd Sticheraric on Di: Ga towards Di"), { octave: 0 }),
    attraction("ke-raised", "soft-chromatic", [2, 4], [S("second")], boyer("422", "2nd Sticheraric on Di: Ke towards Zo'"), { octave: 0 }),
    attraction("zo-raised", "soft-chromatic", [2, 4], [S("second")], boyer("422", "2nd Sticheraric on Di: Zo' towards Ni'"), { octave: 0 }),
    attraction("pa-raised", "soft-chromatic", [4, 6, 8], [H("plagal-second")], boyer("465", "Plagal 2nd Heirmologic on Di: Pa towards Vou"), { octave: 0 }),
    attraction("ga-raised", "soft-chromatic", [2, 4, 6], [H("plagal-second")], boyer("465", "Plagal 2nd Heirmologic on Di: Ga towards Di"), { octave: 0 }),
    attraction("ke-raised", "soft-chromatic", [2, 4], [H("plagal-second")], boyer("465", "Plagal 2nd Heirmologic on Di: Ke towards Zo'"), { octave: 0 }),
    attraction("ni-raised", "hard-chromatic", [2, 4, 6], [S("plagal-second"), H("second")], boyer("437, 452", "Plagal 2nd and 2nd on Pa: Ni towards Pa"), { octave: 0 }),
    attraction("ga-lowered", "hard-chromatic", [-2], [S("plagal-second"), H("second")], boyer("437, 452", "Plagal 2nd and 2nd on Pa: Ga 6 moria below Di coming down"), { octave: 0 }),
  ],
};
