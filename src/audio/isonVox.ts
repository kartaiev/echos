import type { PlayingSound } from "./AudioOutput";
import isonBassUrl from "../assets/ison/ison-bass.m4a?url";
import isonChoirUrl from "../assets/ison/ison-choir.m4a?url";

/**
 * The Ison's voice: two recorded choirs looped, the bass an octave below the Degree and the choir on it. It holds as
 * long as the student wants, on any pitch.
 *
 * - Both are recordings looped seamlessly: a low male choir on D2 and a choir on E3. Each one's slow wander of pitch
 *   was steadied to within 2 cents and its slow swells of loudness evened out, with a two-second crossfade where the
 *   loop joins (`docs/ison-choir/makeloop.py`).
 * - Each is raised by whole octaves with its vowel kept, then played at most about half an octave faster or slower
 *   (see `voicing`), so the Ison always rises and falls with the Degree and stays a sung voice up to the top of the
 *   ladder. The bass was once moved by octaves the other way, to stay near where it was sung, and the Ison fell an
 *   octave as the Degrees rose past G#3.
 * - Until the recordings have loaded (a moment after the first touch), or where the browser cannot decode them, a
 *   seven-voice male choir built live from Web Audio nodes sings the Degree instead: glottal voices in unison across
 *   the stereo field through male "o" formant resonators and a soft low-pass filter. Its voices were once detuned and
 *   drifting with a swept chorus after them, and the Ison swelled and sank by 12 to 15 dB every few seconds; in
 *   unison they move by under 1 dB.
 * - The recordings carry the room they were sung in, and only the built choir is given a light stone room: a second
 *   room behind the recordings was far too much reverberation. Then it is evened out by a limiter of its own at the
 *   end of its voice. Its volume comes after that, so the volume is heard in full and nothing else that sounds can
 *   press it down (see `webAudioOutput.ts`).
 * - Starting from silence swells in gently over 1.5 s; switching directly from one Degree to another while the
 *   Ison is already sounding crossfades in 80 ms so the pitch changes cleanly right on the beat even at quick tempi.
 */

/**
 * A recorded loop: its pitch and where the loop lies in the file, in seconds. Each file repeats its first quarter
 * second after the loop, so the loop can start inside the file, away from the decoder's edges.
 */
interface Recording {
  url: string;
  hz: number;
  loopStartS: number;
  loopS: number;
  /** Raises it back by what each octave up takes away (measured offline): 1, 2 or 4 taps keep less of the sound. */
  octaveUpGains: readonly [number, number, number];
  /** Level in the mix, the two loops being first set equally loud. */
  gain: number;
  /** Where it sounds: an octave below the Degree (0.5) or on it (1). */
  ofDegree: number;
}

const SAMPLE_RATE = 48000;
const BASS: Recording = {
  url: isonBassUrl,
  hz: 73.416,
  loopStartS: 0.125,
  loopS: 808384 / SAMPLE_RATE,
  octaveUpGains: [1, 1.6, 2.9],
  gain: 0.7,
  ofDegree: 0.5,
};
const CHOIR: Recording = {
  url: isonChoirUrl,
  hz: 164.814,
  loopStartS: 0.125,
  loopS: 1099307 / SAMPLE_RATE,
  octaveUpGains: [1, 1.6, 2.35],
  // The choir loop is 3.3 dB quieter than the bass loop as recorded.
  gain: 1.46,
  ofDegree: 1,
};

const loaded = new Map<Recording, AudioBuffer>();
const loading = new Set<Recording>();

/** Fetches and decodes the recordings once; the Ison uses them from then on, on every context. */
export function loadIsonRecordings(ctx: BaseAudioContext) {
  for (const recording of [BASS, CHOIR]) load(ctx, recording);
}

function load(ctx: BaseAudioContext, recording: Recording) {
  if (loaded.has(recording) || loading.has(recording) || typeof fetch !== "function") return;
  loading.add(recording);
  fetch(recording.url)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
    // The callback form, which older Safari needs; newer browsers also return a promise.
    .then((bytes) => new Promise<AudioBuffer>((resolve, reject) => void ctx.decodeAudioData(bytes, resolve, reject)))
    .then((buffer) => {
      loaded.set(recording, buffer);
    })
    .catch(() => {
      // The built choir sings meanwhile; a later context may try again.
      loading.delete(recording);
    });
}

/**
 * The recording raised by octaves with its vowel kept, so it stays a sung voice high up instead of turning thin and
 * quick as it does when only played faster. Added to itself delayed by a half (or each quarter) of its period, only
 * every second (or fourth) harmonic survives: the pitch rises one (or two) octaves while those harmonics keep the
 * strengths the singers' vowel gave them.
 */
const MAX_OCTAVES_UP = 2;

/** How a recording sung at `recordedHz` sounds at `target`: raised by whole octaves, then played a little faster or slower. */
export function voicing(target: number, recordedHz: number): { octavesUp: number; rate: number; share: number } {
  const octavesUp = Math.min(MAX_OCTAVES_UP, Math.max(0, Math.round(Math.log2(target / recordedHz))));
  const rate = target / (recordedHz * 2 ** octavesUp);
  return { octavesUp, rate, share: recordingWeight(rate) };
}

/** The bass choir one octave below the Degree. */
export function bassVoicing(frequency: number) {
  return voicing(frequency * BASS.ofDegree, BASS.hz);
}

/** The choir on the Degree. */
export function choirVoicing(frequency: number) {
  return voicing(frequency * CHOIR.ofDegree, CHOIR.hz);
}

/**
 * How much of a recording to use at a playback rate: all of it within about half an octave of where it was sung,
 * fading out further away (gone an octave up or a little more down), where the voices would sound too small or too
 * thick. It is never moved by an octave to stay in range, so the Ison always rises and falls with the Degree.
 */
const FULL_SEMITONES = [-7.5, 6.5] as const;
const GONE_SEMITONES = [-14, 12] as const;
export function recordingWeight(rate: number): number {
  const st = 12 * Math.log2(rate);
  const [fullLow, fullHigh] = FULL_SEMITONES;
  const [goneLow, goneHigh] = GONE_SEMITONES;
  if (st < fullLow) return Math.max(0, (st - goneLow) / (fullLow - goneLow));
  if (st > fullHigh) return Math.max(0, (goneHigh - st) / (goneHigh - fullHigh));
  return 1;
}

/** Gentle swell from silence; fast legato crossfade when moving to another Degree while sounding. */
const SWELL_S = 1.5;
const RELEASE_S = 0.6;
const LEGATO_CROSSFADE_S = 0.08;
/** A new Ison started within this window after the last one stopped is treated as a Degree switch. */
const LEGATO_HANDOFF_MS = 120;

const CURVE_POINTS = 64;
const VOLUME_GLIDE_S = 0.05;
const TOP_HZ = 5600;
const ROOM_SECONDS = 3.3;
const ROOM_DARK_HZ = 1750;
/** Overall level, calibrated so the Ison blends warmly under the Degrees and metronome clicks. */
const OUTPUT_GAIN = 0.36;
/** The recorded choirs against the built one, so the Ison sounds as loud once they have loaded. */
const RECORDED_GAIN = 1;
/** Where the Ison's own leveler starts evening it out. */
const LEVEL_DB = -18;

// Tuned by ear (vowel=48, brightness=75, breath=0, width=99, reverb=22, warmth=0).
const VOWEL = 0.48;
const BRIGHTNESS = 0.75;
const WIDTH = 0.99;
const REVERB = 0.22;
const WARMTH = 0.0;

interface SingerSpec {
  pan: number;
  haasDelayS: number;
  level: number;
  tremorHz: number;
  tremorCents: number;
  breathRateHz: number;
  breathDepth: number;
  seed: number;
  isCenter?: boolean;
}

/** Seven male voices in unison, spread across the stereo field. */
const SINGERS: readonly SingerSpec[] = [
  { pan: -0.78, haasDelayS: 0.017, level: 0.82, tremorHz: 4.8, tremorCents: 0.38, breathRateHz: 0.095, breathDepth: 0.078, seed: 11 },
  { pan: -0.48, haasDelayS: 0.01, level: 0.92, tremorHz: 5.1, tremorCents: 0.35, breathRateHz: 0.135, breathDepth: 0.066, seed: 23 },
  { pan: -0.22, haasDelayS: 0.004, level: 1.0, tremorHz: 5.0, tremorCents: 0.3, breathRateHz: 0.165, breathDepth: 0.054, seed: 31 },
  { pan: 0, haasDelayS: 0, level: 1.0, tremorHz: 4.9, tremorCents: 0.25, breathRateHz: 0.115, breathDepth: 0.042, seed: 37, isCenter: true },
  { pan: 0.22, haasDelayS: 0.005, level: 1.0, tremorHz: 5.3, tremorCents: 0.3, breathRateHz: 0.145, breathDepth: 0.054, seed: 47 },
  { pan: 0.48, haasDelayS: 0.011, level: 0.92, tremorHz: 5.2, tremorCents: 0.35, breathRateHz: 0.125, breathDepth: 0.066, seed: 53 },
  { pan: 0.78, haasDelayS: 0.018, level: 0.82, tremorHz: 4.7, tremorCents: 0.38, breathRateHz: 0.105, breathDepth: 0.078, seed: 71 },
];

/** Remembers the Ison that just stopped so an immediate Degree switch crossfades cleanly in 80 ms. */
interface FadingVoice {
  ctx: BaseAudioContext;
  stoppedAtMs: number;
  shortenRelease: () => void;
}
let lastStopped: FadingVoice | null = null;

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/** Deterministic per-singer harmonic phase so voices blend without synthetic phasing sweeps. */
function harmonicPhase(seed: number, k: number): number {
  const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * Math.PI * 2;
}

/** Glottal flow derivative harmonics scaled to an RMS of 1. */
function glottalWave(ctx: BaseAudioContext, fundamentalHz: number, seed: number): PeriodicWave {
  const count = Math.max(2, Math.min(52, Math.floor(TOP_HZ / fundamentalHz)));
  const amps = new Float64Array(count);
  let sumSq = 0;
  for (let i = 0; i < count; i++) {
    const k = i + 1;
    const f = k * fundamentalHz;
    const chest = k <= 2 ? 1.28 - 0.12 * k : 1;
    const returnRoll = 1 / Math.sqrt(1 + (f / 2500) ** 2);
    const lowTrim = f < 70 ? 0.65 + (0.35 * f) / 70 : 1;
    const amp = (chest / k ** 1.28) * returnRoll * lowTrim;
    amps[i] = amp;
    sumSq += amp * amp;
  }
  const rms = Math.sqrt(sumSq / 2) || 1;
  const real = new Float32Array(count + 1);
  const imag = new Float32Array(count + 1);
  for (let i = 0; i < count; i++) {
    const k = i + 1;
    const norm = amps[i]! / rms;
    const phi = harmonicPhase(seed, k);
    real[k] = norm * Math.cos(phi);
    imag[k] = norm * Math.sin(phi);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
}

/** A slow sine that swings `param` by ±`depth` around its value. */
function sway(
  ctx: BaseAudioContext,
  param: AudioParam,
  rateHz: number,
  depth: number,
  at: number,
  nodes: AudioScheduledSourceNode[],
) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rateHz;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start(at);
  nodes.push(lfo);
}

/** A stone room: stereo early reflections and a warm darkened tail, made once per context. */
const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
function room(ctx: BaseAudioContext): AudioBuffer {
  let buffer = rooms.get(ctx);
  if (!buffer) {
    const sr = ctx.sampleRate;
    const length = Math.floor(ROOM_SECONDS * sr);
    buffer = ctx.createBuffer(2, length, sr);
    const decay = ROOM_SECONDS / 6.5;
    const smooth = Math.exp((-2 * Math.PI * ROOM_DARK_HZ) / sr);
    const tailFadeSamples = Math.floor(0.065 * sr);

    const earlyL: readonly [number, number][] = [
      [16, 0.24],
      [27, -0.21],
      [41, 0.18],
      [58, -0.15],
      [76, 0.12],
    ];
    const earlyR: readonly [number, number][] = [
      [19, 0.23],
      [32, -0.2],
      [46, 0.17],
      [64, -0.14],
      [84, 0.11],
    ];

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let a = 0;
      let b = 0;
      let c = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sr;
        const n = Math.random() * 2 - 1;
        a = smooth * a + (1 - smooth) * n;
        b = smooth * b + (1 - smooth) * a;
        c = 0.88 * c + 0.12 * b;
        const env = Math.exp(-t / decay) * Math.min(1, i / tailFadeSamples);
        data[i] = (0.45 * b + 0.55 * c) * env;
      }
      const reflections = ch === 0 ? earlyL : earlyR;
      for (const [ms, amp] of reflections) {
        const idx = Math.floor((ms / 1000) * sr);
        if (idx + 2 < length) {
          data[idx] = (data[idx] ?? 0) + amp * 0.25;
          data[idx + 1] = (data[idx + 1] ?? 0) + amp * 0.5;
          data[idx + 2] = (data[idx + 2] ?? 0) + amp * 0.25;
        }
      }
    }
    rooms.set(ctx, buffer);
  }
  return buffer;
}

/** A sine-squared curve from `from` to `to`: gentle at both ends. */
function sCurve(from: number, to: number): Float32Array {
  return Float32Array.from(
    { length: CURVE_POINTS },
    (_, i) => from + (to - from) * Math.sin(((i / (CURVE_POINTS - 1)) * Math.PI) / 2) ** 2,
  );
}

/** Routes a mono voice into a stereo ChannelMerger with constant-power panning (-1..+1). */
function connectPanned(ctx: BaseAudioContext, source: AudioNode, merger: ChannelMergerNode, pan: number, gainValue = 1) {
  const angle = ((pan + 1) * Math.PI) / 4;
  const left = ctx.createGain();
  const right = ctx.createGain();
  left.gain.value = Math.cos(angle) * gainValue;
  right.gain.value = Math.sin(angle) * gainValue;
  source.connect(left).connect(merger, 0, 0);
  source.connect(right).connect(merger, 0, 1);
}

/** The seven built male voices singing `frequency`, through their vocal tract: the Ison until the recordings load. */
function builtChoir(ctx: BaseAudioContext, frequency: number, start: number, sources: AudioScheduledSourceNode[]): AudioNode {
  const reg = frequency > 250 ? 1 + Math.min(0.14, (frequency - 250) / 1400) : 1;
  const f1 = (325 + VOWEL * 220) * reg;
  const f2 = (600 + VOWEL * 390) * reg;
  const f3 = (2200 + VOWEL * 320) * reg;
  const velvetHz = 680 * Math.pow(4200 / 680, BRIGHTNESS);
  const f3GainVal = 0.015 + BRIGHTNESS * BRIGHTNESS * 0.24;
  const centerLevel = 1.0 - WIDTH * 0.42;
  const outerLevel = WIDTH * 0.92;
  const chestShelfDb = -2.5 + WARMTH * 10.0;

  const centerBus = ctx.createChannelMerger(2);
  const outerBus = ctx.createChannelMerger(2);
  const centerGain = ctx.createGain();
  centerGain.gain.value = centerLevel;
  const outerGain = ctx.createGain();
  outerGain.gain.value = outerLevel;

  const outerNorm = 1 / Math.sqrt(SINGERS.filter((s) => !s.isCenter).reduce((s, v) => s + v.level * v.level, 0) || 1);

  for (const singer of SINGERS) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(glottalWave(ctx, frequency, singer.seed));
    osc.frequency.value = frequency;
    sway(ctx, osc.detune, singer.tremorHz, singer.tremorCents, start, sources);

    const voiceGain = ctx.createGain();
    const baseLevel = singer.isCenter ? 1 : singer.level * outerNorm;
    voiceGain.gain.value = baseLevel;
    sway(ctx, voiceGain.gain, singer.breathRateHz, baseLevel * singer.breathDepth, start, sources);

    let chainEnd: AudioNode = osc.connect(voiceGain);
    if (singer.haasDelayS > 0) {
      const haas = ctx.createDelay(0.05);
      haas.delayTime.value = singer.haasDelayS;
      chainEnd = chainEnd.connect(haas);
    }
    connectPanned(ctx, chainEnd, singer.isCenter ? centerBus : outerBus, singer.pan, 1);
    osc.start(start);
    sources.push(osc);
  }

  const choirSum = ctx.createGain();
  centerBus.connect(centerGain).connect(choirSum);
  outerBus.connect(outerGain).connect(choirSum);

  // Male "o" vocal tract: parallel chest path and F1, F2, F3 formant resonators.
  const tractOut = ctx.createGain();

  const chestPath = ctx.createBiquadFilter();
  chestPath.type = "lowpass";
  chestPath.frequency.value = 290;
  chestPath.Q.value = 0.6;
  const chestGain = ctx.createGain();
  chestGain.gain.value = 0.52;
  choirSum.connect(chestPath).connect(chestGain).connect(tractOut);

  const f1Filter = ctx.createBiquadFilter();
  f1Filter.type = "bandpass";
  f1Filter.frequency.value = f1;
  f1Filter.Q.value = 3.1;
  const f1Gain = ctx.createGain();
  f1Gain.gain.value = 1.45;
  choirSum.connect(f1Filter).connect(f1Gain).connect(tractOut);

  const f2Filter = ctx.createBiquadFilter();
  f2Filter.type = "bandpass";
  f2Filter.frequency.value = f2;
  f2Filter.Q.value = 3.6;
  const f2Gain = ctx.createGain();
  f2Gain.gain.value = 0.92;
  choirSum.connect(f2Filter).connect(f2Gain).connect(tractOut);

  const f3Filter = ctx.createBiquadFilter();
  f3Filter.type = "bandpass";
  f3Filter.frequency.value = f3;
  f3Filter.Q.value = 5.5;
  const f3Gain = ctx.createGain();
  f3Gain.gain.value = f3GainVal;
  choirSum.connect(f3Filter).connect(f3Gain).connect(tractOut);

  const warmthShelf = ctx.createBiquadFilter();
  warmthShelf.type = "lowshelf";
  warmthShelf.frequency.value = 280;
  warmthShelf.gain.value = chestShelfDb;

  const velvetLP = ctx.createBiquadFilter();
  velvetLP.type = "lowpass";
  velvetLP.frequency.value = velvetHz;
  velvetLP.Q.value = 0.55;
  sway(ctx, velvetLP.frequency, 0.14, 30, start, sources);
  tractOut.connect(warmthShelf).connect(velvetLP);
  return velvetLP;
}

/** The Ison's vox on a given context, at `frequency`, held until stopped, into `destination` (the speakers by default). */
export function playIsonVox(
  ctx: BaseAudioContext,
  frequency: number,
  volume: number,
  startMs = 0,
  destination: AudioNode = ctx.destination,
): PlayingSound {
  const start = ctx.currentTime + startMs / 1000;
  const sources: AudioScheduledSourceNode[] = [];

  // If the previous Ison stopped moments ago on this context, crossfade rapidly to the new Degree.
  let legato = false;
  if (lastStopped && lastStopped.ctx === ctx && nowMs() - lastStopped.stoppedAtMs <= LEGATO_HANDOFF_MS) {
    legato = true;
    lastStopped.shortenRelease();
  }
  lastStopped = null;

  const bass = loaded.get(BASS) ?? null;
  const choir = loaded.get(CHOIR) ?? null;
  if (!bass || !choir) loadIsonRecordings(ctx);
  return singIson(ctx, frequency, bass, choir, volume, start, legato, destination, sources);
}

/** A recorded loop at a voicing, raised by octaves through taps spread evenly over one period as played, into `into`. */
function recordedVoice(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  recording: Recording,
  { octavesUp, rate, share }: { octavesUp: number; rate: number; share: number },
  start: number,
  into: AudioNode,
  sources: AudioScheduledSourceNode[],
) {
  if (share <= 0) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = recording.loopStartS;
  source.loopEnd = recording.loopStartS + recording.loopS;
  source.playbackRate.value = rate;
  const level = ctx.createGain();
  level.gain.value = RECORDED_GAIN * recording.gain * share * recording.octaveUpGains[octavesUp]!;
  const taps = 2 ** octavesUp;
  const periodS = 1 / (recording.hz * rate);
  for (let k = 0; k < taps; k++) {
    const tap = ctx.createGain();
    tap.gain.value = 1 / taps;
    if (k === 0) source.connect(tap);
    else {
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = (k * periodS) / taps;
      source.connect(delay).connect(tap);
    }
    tap.connect(level);
  }
  level.connect(into);
  source.start(start, recording.loopStartS);
  sources.push(source);
}

function singIson(
  ctx: BaseAudioContext,
  frequency: number,
  bass: AudioBuffer | null,
  choir: AudioBuffer | null,
  volume: number,
  start: number,
  legato: boolean,
  destination: AudioNode,
  sources: AudioScheduledSourceNode[],
): PlayingSound {
  const voices = ctx.createGain();
  // The recorded choir sings the Degree; until it has loaded, the built one does.
  if (choir) recordedVoice(ctx, choir, CHOIR, choirVoicing(frequency), start, voices, sources);
  else builtChoir(ctx, frequency, start, sources).connect(voices);
  if (bass) recordedVoice(ctx, bass, BASS, bassVoicing(frequency), start, voices, sources);

  const swell = ctx.createGain();
  swell.gain.value = 0;
  swell.gain.setValueCurveAtTime(sCurve(0, OUTPUT_GAIN), start, legato ? LEGATO_CROSSFADE_S : SWELL_S);

  // The fade out has a gain of its own, so stopping never has to cut into the swell's curve.
  const envelope = ctx.createGain();
  envelope.gain.value = 1;

  voices.connect(swell).connect(envelope);

  const output = ctx.createGain();
  if (choir) {
    // The recordings carry the room they were sung in; a second room behind them was far too much reverberation.
    envelope.connect(output);
  } else {
    // Light stone room behind the built choir.
    const preDelay = ctx.createDelay(0.1);
    preDelay.delayTime.value = 0.03;
    const reverb = ctx.createConvolver();
    reverb.buffer = room(ctx);
    const wetGain = ctx.createGain();
    wetGain.gain.value = REVERB * 1.1;
    const dryBus = ctx.createGain();
    dryBus.gain.value = 1.0 - REVERB * 0.24;
    envelope.connect(dryBus).connect(output);
    envelope.connect(preDelay).connect(reverb).connect(wetGain).connect(output);
  }

  // The Ison is evened out on its own, then given its volume: it no longer shares a limiter with the Degrees, which
  // pressed it down whenever one sounded, and the volume, set after the limiting, is heard in full.
  const leveler = ctx.createDynamicsCompressor();
  leveler.threshold.value = LEVEL_DB;
  leveler.knee.value = 0;
  leveler.ratio.value = 20;
  leveler.attack.value = 0.001;
  leveler.release.value = 0.2;
  const loudness = ctx.createGain();
  loudness.gain.value = volume;
  output.connect(leveler).connect(loudness).connect(destination);

  let stopped = false;
  let disconnectTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      envelope.gain.cancelScheduledValues(now);
      envelope.gain.setValueCurveAtTime(sCurve(1, 0), now, RELEASE_S);
      for (const source of sources) source.stop(now + RELEASE_S);
      disconnectTimer = setTimeout(() => loudness.disconnect(), (RELEASE_S + ROOM_SECONDS + 0.2) * 1000);

      lastStopped = {
        ctx,
        stoppedAtMs: nowMs(),
        shortenRelease() {
          const t = ctx.currentTime;
          envelope.gain.cancelScheduledValues(t);
          envelope.gain.setValueCurveAtTime(sCurve(1, 0), t, LEGATO_CROSSFADE_S);
          if (disconnectTimer !== undefined) clearTimeout(disconnectTimer);
          disconnectTimer = setTimeout(() => loudness.disconnect(), (LEGATO_CROSSFADE_S + ROOM_SECONDS + 0.2) * 1000);
        },
      };
    },
    setVolume(next: number) {
      if (stopped) return;
      loudness.gain.setTargetAtTime(next, ctx.currentTime, VOLUME_GLIDE_S);
    },
  };
}
