// Blink check for the face camera. The antispoof and liveness scores alone let a printed photo and a
// phone screen through (T10), and a still picture cannot blink. The face must open, close and open
// its eyes again before a capture is accepted.

// Same limit Human uses for its own blink gesture (lid gap divided by eye width)
export const EYE_CLOSED_BELOW = 0.2;
// A gap between the two limits, so a half-open eye does not flicker between states
export const EYE_OPEN_ABOVE = 0.25;
// How long a blink stays valid. Short, so the face cannot be swapped for a photo after it.
export const BLINK_VALID_MS = 10_000;

type Point = readonly (number | undefined)[]; // [x, y, z] from the face mesh

// How open the more open eye is, or null if the mesh is too short. Uses the same mesh points as
// Human's blink gesture, so both eyes must be closed for the value to drop below EYE_CLOSED_BELOW.
export function eyeOpenness(mesh: Point[] | undefined): number | null {
  if (!mesh || mesh.length < 451) return null;
  const gap = (a: number, b: number) => Math.abs((mesh[a][1] ?? 0) - (mesh[b][1] ?? 0));
  const width = gap(443, 450);
  const widthRight = gap(223, 230);
  if (width === 0 || widthRight === 0) return null;
  return Math.max(gap(374, 386) / width, gap(145, 159) / widthRight);
}

export type BlinkState = {
  wasOpen: boolean; // eyes have been seen open
  closedSeen: boolean; // then seen closed
  blinkedAt: number | null; // and then open again: a blink, at this time (ms)
};

export const NO_BLINK: BlinkState = { wasOpen: false, closedSeen: false, blinkedAt: null };

// Feed one frame. Pass null when no face is in view, which starts over.
export function nextBlinkState(state: BlinkState, openness: number | null, now: number): BlinkState {
  if (openness === null) return NO_BLINK;
  if (openness >= EYE_OPEN_ABOVE) {
    if (state.closedSeen) return { wasOpen: true, closedSeen: false, blinkedAt: now };
    return state.wasOpen ? state : { ...state, wasOpen: true };
  }
  // Eyes that were never seen open (a photo of a face with closed eyes) do not start a blink
  if (openness < EYE_CLOSED_BELOW && state.wasOpen) return { ...state, closedSeen: true };
  return state;
}

export function blinkConfirmed(state: BlinkState, now: number): boolean {
  return state.blinkedAt !== null && now - state.blinkedAt <= BLINK_VALID_MS;
}
