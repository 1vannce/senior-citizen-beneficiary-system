// Blink check for the face camera. The antispoof and liveness scores alone let a printed photo and a
// phone screen through (T10), and a still picture cannot blink. The face must open, close and open
// its eyes again before a capture is accepted.
//
// How far the eyes are open differs by person and by glasses, so the check compares each frame with
// that person's own open value. Measured on a real webcam with glasses: open about 0.32, closed
// about 0.24, so a fixed "closed" limit of 0.2 never fired.

// Closed means below this share of the person's open value
export const EYE_CLOSED_RATIO = 0.85;
// Open again means at or above this share
export const EYE_OPEN_RATIO = 0.92;
// Below this the eyes were never seen open (a photo with closed eyes), so no blink can start
export const MIN_OPEN_VALUE = 0.15;
// The remembered open value fades a little each frame, so one noisy high frame does not stick
export const OPEN_VALUE_DECAY = 0.97;
// How long a blink stays valid. Short, so the face cannot be swapped for a photo after it.
export const BLINK_VALID_MS = 10_000;

type Point = readonly (number | undefined)[]; // [x, y, z] from the face mesh

// How open the more open eye is (lid gap divided by eye width), or null if the mesh is too short.
// Uses the same mesh points as Human's blink gesture, so both eyes must close to lower the value.
export function eyeOpenness(mesh: Point[] | undefined): number | null {
  if (!mesh || mesh.length < 451) return null;
  const gap = (a: number, b: number) => Math.abs((mesh[a][1] ?? 0) - (mesh[b][1] ?? 0));
  const width = gap(443, 450);
  const widthRight = gap(223, 230);
  if (width === 0 || widthRight === 0) return null;
  return Math.max(gap(374, 386) / width, gap(145, 159) / widthRight);
}

export type BlinkState = {
  openValue: number; // this person's open value, from the frames so far
  closedSeen: boolean; // eyes have closed since they were seen open
  blinkedAt: number | null; // and then opened again: a blink, at this time (ms)
};

export const NO_BLINK: BlinkState = { openValue: 0, closedSeen: false, blinkedAt: null };

// Feed one frame. Pass null when no face is in view, which starts over.
export function nextBlinkState(state: BlinkState, openness: number | null, now: number): BlinkState {
  if (openness === null) return NO_BLINK;
  const openValue = Math.max(openness, state.openValue * OPEN_VALUE_DECAY);
  const next = { ...state, openValue };
  if (openValue < MIN_OPEN_VALUE) return next;
  if (openness < openValue * EYE_CLOSED_RATIO) return { ...next, closedSeen: true };
  if (openness >= openValue * EYE_OPEN_RATIO && state.closedSeen) return { ...next, closedSeen: false, blinkedAt: now };
  return next;
}

// True when the eyes are open in this frame, judged against the person's own open value
export function eyesOpen(state: BlinkState, openness: number | null): boolean {
  return openness !== null && state.openValue >= MIN_OPEN_VALUE && openness >= state.openValue * EYE_OPEN_RATIO;
}

export function blinkConfirmed(state: BlinkState, now: number): boolean {
  return state.blinkedAt !== null && now - state.blinkedAt <= BLINK_VALID_MS;
}
