import type { PlayingSound } from "./AudioOutput";
import isonChoirUrl from "../assets/ison/ison-choir.m4a?url";

/**
 * The Ison's voice: a seven-voice male choir built live from Web Audio nodes singing the Degree, with a recorded bass
 * choir an octave below it. It holds as long as the student wants, on any pitch.
 *
 * - The bass choir is a recording looped seamlessly: a low male choir on D2. Its slow wander of about 20 cents was
 *   steadied to within 2 and its slow swells of about 3 dB evened out, with a two-second crossfade where the loop
 *   joins. It always sounds one octave below the Degree: raised by whole octaves with its vowel kept (see
 *   `bassVoicing`), then played at most half an octave faster or slower. It was once moved by octaves the other way,
 *   to stay near where it was sung, and the Ison fell an octave as the Degrees rose past G#3; then, only played
 *   faster, it had to fade out above the upper Ni and left the built choir alone there. Only below about G#2 and
 *   above about A5 does it still fade out (see `bassWeight`).
 * - The built choir always sings the Degree itself: quietly over the bass where the recording sounds, at full level
 *   where it does not, and alone until the recording has loaded (a moment after the first touch) or where the
 *   browser cannot decode it.
 * - Seven built male glottal voices sing in unison across the stereo field (with subtle arrival-time offsets and
 *   independent harmonic phases), each with a faint tremor and a light breath of its own, through stereo male "o"
 *   formant resonators (F1, F2, F3) and a soft low-pass filter. Both choirs then share a light stone room.
 * - It holds level. The built voices were once detuned and drifting around the pitch, with a swept stereo chorus
 *   after them; voices a few cents apart beat against each other and the sweeping delay combed the sound, so the
 *   Ison swelled and sank by 12 to 15 dB every few seconds. In unison, without the chorus, they move by under 1 dB;
 *   the recording's slow swells were evened out before it was looped.
 * - It is evened out by a limiter of its own at the end of its voice, and its volume comes after that, so the volume
 *   is heard in full and nothing else that sounds can press it down (see `webAudioOutput.ts`).
 * - Starting from silence swells in gently over 1.5 s; switching directly from one Degree to another while the
 *   Ison is already sounding crossfades in 80 ms so the pitch changes cleanly right on the beat even at quick tempi.
 */

/** The recorded bass choir's pitch (D2), and where its loop lies in the file, in seconds. */
const CHOIR_HZ = 73.416;
const CHOIR_SAMPLE_RATE = 48000;
/** The loop is 808384 samples long; the file repeats its first quarter second after it, so the loop can start inside. */
const CHOIR_LOOP_START_S = 0.125;
const CHOIR_LOOP_S = 808384 / CHOIR_SAMPLE_RATE;
/** Levels against the built choir alone, so the two together sound as loud as the built choir used to. */
const CHOIR_GAIN = 1.0;
const DOUBLING_GAIN = 0.33;

let choir: AudioBuffer | null = null;
let choirLoading = false;

/** Fetches and decodes the recorded bass choir once; the Ison uses it from then on, on every context. */
export function loadIsonChoir(ctx: BaseAudioContext) {
  if (choir || choirLoading || typeof fetch !== "function") return;
  choirLoading = true;
  fetch(isonChoirUrl)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
    // The callback form, which older Safari needs; newer browsers also return a promise.
    .then((bytes) => new Promise<AudioBuffer>((resolve, reject) => void ctx.decodeAudioData(bytes, resolve, reject)))
    .then((buffer) => {
      choir = buffer;
    })
    .catch(() => {
      // Stays with the built choir alone; a later context may try again.
      choirLoading = false;
    });
}

/**
 * The recording raised by octaves with its vowel kept, so it stays a sung voice high up instead of turning thin and
 * quick as it does when only played faster. Added to itself delayed by a half (or each quarter) of its period, only
 * every second (or fourth) harmonic survives: the pitch rises one (or two) octaves while those harmonics keep the
 * strengths the singers' vowel gave them. Each step up keeps less of the sound (4.1 and 9.4 dB less, measured offline),
 * so it is raised back by that much.
 */
const BASS_MAX_OCTAVES_UP = 2;
const OCTAVE_UP_GAINS = [1, 1.6, 2.9] as const;

/** How the recording sounds one octave below `frequency`: raised by whole octaves, then played a little faster or slower. */
export function bassVoicing(frequency: number): { octavesUp: number; rate: number; share: number } {
  const target = frequency / 2;
  const octavesUp = Math.min(BASS_MAX_OCTAVES_UP, Math.max(0, Math.round(Math.log2(target / CHOIR_HZ))));
  const rate = target / (CHOIR_HZ * 2 ** octavesUp);
  return { octavesUp, rate, share: bassWeight(rate) };
}

/**
 * How much of the recording to use at a playback rate: all of it within about half an octave of where it was sung,
 * fading out further away (gone an octave up or a little more down), where the voices would sound too small or too
 * thick. It is never moved by an octave to stay in range, so the Ison always rises and falls with the Degree.
 */
const BASS_FULL_SEMITONES = [-6, 6.5] as const;
const BASS_GONE_SEMITONES = [-14, 12] as const;
export function bassWeight(rate: number): number {
  const st = 12 * Math.log2(rate);
  const [fullLow, fullHigh] = BASS_FULL_SEMITONES;
  const [goneLow, goneHigh] = BASS_GONE_SEMITONES;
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

  // The built choir sings the Degree; the recording, where it is in range, sings an octave below it.
  const recorded = choir;
  if (!recorded) loadIsonChoir(ctx);
  return singIson(ctx, frequency, recorded, volume, start, legato, destination, sources);
}

function singIson(
  ctx: BaseAudioContext,
  frequency: number,
  recorded: AudioBuffer | null,
  volume: number,
  start: number,
  legato: boolean,
  destination: AudioNode,
  sources: AudioScheduledSourceNode[],
): PlayingSound {
  const reg = frequency > 250 ? 1 + Math.min(0.14, (frequency - 250) / 1400) : 1;
  const f1 = (325 + VOWEL * 220) * reg;
  const f2 = (600 + VOWEL * 390) * reg;
  const f3 = (2200 + VOWEL * 320) * reg;
  const velvetHz = 680 * Math.pow(4200 / 680, BRIGHTNESS);
  const f3GainVal = 0.015 + BRIGHTNESS * BRIGHTNESS * 0.24;
  const centerLevel = 1.0 - WIDTH * 0.42;
  const outerLevel = WIDTH * 0.92;
  const roomWet = REVERB * 1.1;
  const roomDry = 1.0 - REVERB * 0.24;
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

  const choirs = ctx.createGain();

  const voicing = bassVoicing(frequency);
  const bassShare = recorded ? voicing.share : 0;
  // As the recording fades out, the built choir takes over its loudness.
  const built = ctx.createGain();
  built.gain.value = DOUBLING_GAIN + (1 - DOUBLING_GAIN) * (1 - bassShare);

  if (recorded && bassShare > 0) {
    const bass = ctx.createBufferSource();
    bass.buffer = recorded;
    bass.loop = true;
    bass.loopStart = CHOIR_LOOP_START_S;
    bass.loopEnd = CHOIR_LOOP_START_S + CHOIR_LOOP_S;
    bass.playbackRate.value = voicing.rate;
    const bassGain = ctx.createGain();
    bassGain.gain.value = CHOIR_GAIN * bassShare * OCTAVE_UP_GAINS[voicing.octavesUp]!;
    // Taps spread evenly over one period of the recording as played.
    const taps = 2 ** voicing.octavesUp;
    const periodS = 1 / (CHOIR_HZ * voicing.rate);
    for (let k = 0; k < taps; k++) {
      const tap = ctx.createGain();
      tap.gain.value = 1 / taps;
      if (k === 0) bass.connect(tap);
      else {
        const delay = ctx.createDelay(0.05);
        delay.delayTime.value = (k * periodS) / taps;
        bass.connect(delay).connect(tap);
      }
      tap.connect(bassGain);
    }
    bassGain.connect(choirs);
    bass.start(start, CHOIR_LOOP_START_S);
    sources.push(bass);
  }

  const swell = ctx.createGain();
  swell.gain.value = 0;
  swell.gain.setValueCurveAtTime(sCurve(0, OUTPUT_GAIN), start, legato ? LEGATO_CROSSFADE_S : SWELL_S);

  // The fade out has a gain of its own, so stopping never has to cut into the swell's curve.
  const envelope = ctx.createGain();
  envelope.gain.value = 1;

  tractOut.connect(warmthShelf).connect(velvetLP).connect(built).connect(choirs);
  choirs.connect(swell).connect(envelope);

  // Light stone room behind the choir.
  const preDelay = ctx.createDelay(0.1);
  preDelay.delayTime.value = 0.03;
  const reverb = ctx.createConvolver();
  reverb.buffer = room(ctx);
  const wetGain = ctx.createGain();
  wetGain.gain.value = roomWet;
  const dryBus = ctx.createGain();
  dryBus.gain.value = roomDry;

  const output = ctx.createGain();
  envelope.connect(dryBus).connect(output);
  envelope.connect(preDelay).connect(reverb).connect(wetGain).connect(output);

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
