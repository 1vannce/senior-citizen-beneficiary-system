import { describe, expect, it } from "vitest";
import { isLocked } from "@/lib/lockout";
import { LOCKOUT_MINUTES } from "@/lib/constants";

describe("isLocked", () => {
  const now = new Date("2026-06-15T10:00:00Z");
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  it("is not locked when there is no lock", () => {
    expect(isLocked(null, now)).toBe(false);
  });
  it("stays locked inside the lock time", () => {
    expect(isLocked(minutesAgo(LOCKOUT_MINUTES - 1), now)).toBe(true);
  });
  it("lets the account in again once the lock time has passed", () => {
    expect(isLocked(minutesAgo(LOCKOUT_MINUTES), now)).toBe(false);
  });
});
