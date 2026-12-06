import { describe, expect, it } from "vitest";
import { BLINK_VALID_MS, NO_BLINK, blinkConfirmed, eyeOpenness, eyesOpen, nextBlinkState } from "@/lib/liveness";

// A mesh where each eye has a lid gap of `leftGap` / `rightGap` and a width of 10
function mesh(leftGap: number, rightGap = leftGap) {
  const m = Array.from({ length: 478 }, () => [0, 0, 0]);
  m[374][1] = leftGap;
  m[386][1] = 0;
  m[443][1] = 10;
  m[450][1] = 0;
  m[145][1] = rightGap;
  m[159][1] = 0;
  m[223][1] = 10;
  m[230][1] = 0;
  return m;
}

// Values measured on a real webcam, with glasses: open about 0.32, closed about 0.24
const OPEN = 0.32;
const CLOSED = 0.24;

const run = (frames: (number | null)[]) => frames.reduce((s, v, i) => nextBlinkState(s, v, i * 200), NO_BLINK);

describe("eyeOpenness", () => {
  it("is the lid gap divided by the eye width", () => {
    expect(eyeOpenness(mesh(4))).toBeCloseTo(0.4);
  });

  it("follows the more open eye, so a wink is not a blink", () => {
    expect(eyeOpenness(mesh(1, 4))).toBeCloseTo(0.4);
  });

  it("is null without a full mesh", () => {
    expect(eyeOpenness(undefined)).toBeNull();
    expect(eyeOpenness([[0, 0, 0]])).toBeNull();
  });
});

describe("blink detection", () => {
  it("confirms open, closed, open", () => {
    expect(blinkConfirmed(run([OPEN, OPEN, CLOSED, OPEN]), 800)).toBe(true);
  });

  it("confirms the blink of a person whose eyes close only to 0.24 (the real webcam case)", () => {
    expect(blinkConfirmed(run([0.327, 0.321, 0.239, 0.239, 0.321]), 1000)).toBe(true);
  });

  it("confirms a blink for narrow eyes with small values", () => {
    expect(blinkConfirmed(run([0.2, 0.2, 0.1, 0.2]), 800)).toBe(true);
  });

  it("does not confirm eyes that stay open, with a little camera noise, like a photo", () => {
    expect(blinkConfirmed(run([0.32, 0.31, 0.33, 0.315, 0.325, 0.32]), 1200)).toBe(false);
  });

  it("does not confirm eyes that stay closed, like a photo with closed eyes", () => {
    expect(blinkConfirmed(run([0.1, 0.1, 0.11, 0.1]), 800)).toBe(false);
  });

  it("does not start a blink from eyes never seen open", () => {
    expect(blinkConfirmed(run([0.1, OPEN]), 200)).toBe(false);
  });

  it("starts over when the face leaves the view", () => {
    expect(blinkConfirmed(run([OPEN, CLOSED, null, OPEN]), 600)).toBe(false);
  });

  it("expires after the valid time", () => {
    const state = run([OPEN, CLOSED, OPEN]);
    expect(blinkConfirmed(state, 400 + BLINK_VALID_MS)).toBe(true);
    expect(blinkConfirmed(state, 400 + BLINK_VALID_MS + 1)).toBe(false);
  });

  it("recovers from one noisy high frame, because the open value fades", () => {
    // One frame reads 0.5, then the real open value is 0.32 again
    const frames = [OPEN, 0.5, ...Array(30).fill(OPEN), CLOSED, OPEN];
    expect(blinkConfirmed(run(frames), 10_000)).toBe(true);
  });
});

describe("eyesOpen", () => {
  it("is true for open eyes and false for closed eyes, against the person's own open value", () => {
    const state = run([OPEN, OPEN, CLOSED]);
    expect(eyesOpen(state, OPEN)).toBe(true);
    expect(eyesOpen(state, CLOSED)).toBe(false);
  });

  it("is false before any open eyes were seen or without a face", () => {
    expect(eyesOpen(NO_BLINK, 0.3)).toBe(false);
    expect(eyesOpen(run([OPEN]), null)).toBe(false);
  });
});
