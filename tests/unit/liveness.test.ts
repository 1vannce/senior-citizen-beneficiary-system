import { describe, expect, it } from "vitest";
import { BLINK_VALID_MS, NO_BLINK, blinkConfirmed, eyeOpenness, nextBlinkState } from "@/lib/liveness";

// A mesh where each eye has a lid gap of `gap` and a width of 10, so openness is gap / 10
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

const OPEN = 0.4;
const CLOSED = 0.1;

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
  const run = (frames: (number | null)[]) => frames.reduce((s, v, i) => nextBlinkState(s, v, i * 200), NO_BLINK);

  it("confirms open, closed, open", () => {
    const state = run([OPEN, OPEN, CLOSED, OPEN]);
    expect(blinkConfirmed(state, 800)).toBe(true);
  });

  it("does not confirm eyes that stay open, like a photo", () => {
    expect(blinkConfirmed(run([OPEN, OPEN, OPEN, OPEN]), 800)).toBe(false);
  });

  it("does not confirm eyes that stay closed", () => {
    expect(blinkConfirmed(run([CLOSED, CLOSED, CLOSED]), 600)).toBe(false);
  });

  it("does not start a blink from eyes never seen open", () => {
    expect(blinkConfirmed(run([CLOSED, OPEN]), 200)).toBe(false);
  });

  it("ignores half-open eyes between the two limits", () => {
    expect(blinkConfirmed(run([OPEN, 0.22, OPEN]), 400)).toBe(false);
  });

  it("starts over when the face leaves the view", () => {
    expect(blinkConfirmed(run([OPEN, CLOSED, null, OPEN]), 600)).toBe(false);
  });

  it("expires after the valid time", () => {
    const state = run([OPEN, CLOSED, OPEN]);
    expect(blinkConfirmed(state, 400 + BLINK_VALID_MS)).toBe(true);
    expect(blinkConfirmed(state, 400 + BLINK_VALID_MS + 1)).toBe(false);
  });
});
