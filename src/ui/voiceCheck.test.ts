import { describe, expect, it } from "vitest";
import { listeningState, onAppleTouchDevice, shouldSpeak, spokenKey } from "./voiceCheck";

describe("Voice Check says where it stands", () => {
  it("listens for a first note once the microphone is open", () => {
    expect(listeningState(0, null)).toBe("listening");
    expect(listeningState(5900, null)).toBe("listening");
  });

  it("says it hears nothing when no note has come for six seconds", () => {
    expect(listeningState(6000, null)).toBe("silent");
  });

  it("hears the voice after a note, through the pauses between phrases", () => {
    expect(listeningState(20000, 0)).toBe("hearing");
    expect(listeningState(20000, 5000)).toBe("hearing");
  });

  it("says it hears nothing again when the voice has been gone for six seconds", () => {
    expect(listeningState(20000, 6000)).toBe("silent");
  });
});

describe("onAppleTouchDevice", () => {
  it("knows an iPhone, and an iPad that calls itself a Mac, but not a Mac or an Android phone", () => {
    const iPhone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
    const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
    expect(onAppleTouchDevice({ userAgent: iPhone, maxTouchPoints: 5 })).toBe(true);
    expect(onAppleTouchDevice({ userAgent: mac, maxTouchPoints: 5 })).toBe(true);
    expect(onAppleTouchDevice({ userAgent: mac, maxTouchPoints: 0 })).toBe(false);
    expect(onAppleTouchDevice({ userAgent: android, maxTouchPoints: 5 })).toBe(false);
  });
});

describe("spoken Voice Check readings", () => {
  it("are keyed by the nearest Degree and whole moria off it", () => {
    expect(spokenKey({ moria: 40.4, degreeId: "Pa", offMoria: 2.4 })).toBe("Pa:2");
    expect(spokenKey({ moria: 38.3, degreeId: "Pa", offMoria: 0.3 })).toBe("Pa:0");
  });

  it("speak a new reading once it has held, and not more often than every two seconds", () => {
    expect(shouldSpeak("Pa:0", 1000, null, -Infinity, 1500)).toBe(false); // held only 0.5 s
    expect(shouldSpeak("Pa:0", 1000, null, -Infinity, 1700)).toBe(true);
    expect(shouldSpeak("Pa:0", 1000, "Pa:0", 1700, 9000)).toBe(false); // already said
    expect(shouldSpeak("Pa:2", 2000, "Pa:0", 1700, 2800)).toBe(false); // said 1.1 s ago
    expect(shouldSpeak("Pa:2", 2000, "Pa:0", 1700, 3700)).toBe(true);
  });
});
