import { setRecording } from "./audioSession";
import { detectPitch } from "./pitchDetection";
import { quietForSwitch } from "./webAudioOutput";

/** How often the voice is read: often enough to follow a sung line, rarely enough to spare a phone's battery. */
const READ_EVERY_MS = 50;
/** About 43 ms at 48 kHz: two periods of a bass's lowest note. */
const FRAME = 2048;
/** Time for the sound to fade before the phone switches it for the microphone, and for the switch to settle after. */
const BEFORE_SWITCH_MS = 30;
const AFTER_SWITCH_MS = 250;

const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

/** The microphone as Voice Check wants it; a device that cannot set these up gets its plain microphone. */
async function openMicrophone(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      // Echo cancellation off: on an iPhone it puts the sound in call mode, at the call's volume (far louder) and
      // ducked whenever the student sings. Tried on an iPhone without it, the microphone did not hear the Ison.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") throw error;
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

export interface Listening {
  stop(): void;
}

/**
 * Listens to the microphone and reports the pitch of the voice (null between notes) until stopped. Echo
 * cancellation, noise suppression and automatic gain are off: the first turns a phone's sound into a call, the
 * other two bend a held note. Rejects when the student refuses the microphone or the device has none.
 */
export async function listenToVoice(onPitch: (hz: number | null) => void): Promise<Listening> {
  // An iPhone switches its sound when the microphone opens, cutting the Ison with a click: fade it out first.
  const restore = quietForSwitch();
  // Made before the first await, while the tap that asked for it still counts as a gesture.
  const context = new AudioContext();
  await wait(BEFORE_SWITCH_MS);
  // An iPhone opens no microphone while the page only plays.
  setRecording(true);
  let stream: MediaStream;
  try {
    stream = await openMicrophone();
  } catch (error) {
    void context.close();
    setRecording(false);
    restore();
    throw error;
  }
  window.setTimeout(restore, AFTER_SWITCH_MS);
  await context.resume().catch(() => {});
  const analyser = context.createAnalyser();
  analyser.fftSize = FRAME;
  context.createMediaStreamSource(stream).connect(analyser);
  const frame = new Float32Array(FRAME);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(frame);
    onPitch(detectPitch(frame, context.sampleRate));
  }, READ_EVERY_MS);
  return {
    stop() {
      window.clearInterval(timer);
      // Switching back clicks too: fade out, let the phone switch, fade back in.
      const restoreAfterStop = quietForSwitch();
      window.setTimeout(() => {
        for (const track of stream.getTracks()) track.stop();
        void context.close();
        setRecording(false);
        window.setTimeout(restoreAfterStop, AFTER_SWITCH_MS);
      }, BEFORE_SWITCH_MS);
    },
  };
}
