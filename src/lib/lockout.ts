import { LOCKOUT_MINUTES } from "./constants";

// A lock lasts LOCKOUT_MINUTES, so a few wrong guesses cannot lock out the only admin for good.
// An Administrator can still unlock the account sooner.
export function isLocked(lockedAt: Date | null, now = new Date()): boolean {
  return !!lockedAt && now.getTime() - lockedAt.getTime() < LOCKOUT_MINUTES * 60_000;
}
