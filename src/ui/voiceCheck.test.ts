import { describe, expect, it } from "vitest";
import { listeningState } from "./voiceCheck";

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
