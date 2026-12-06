import { beforeEach, describe, expect, it, vi } from "vitest";

// The server re-checks identity and eligibility itself, so the browser's word is never enough.
const mocks = vi.hoisted(() => ({
  matchFace: vi.fn(),
  evaluateEligibility: vi.fn(),
  create: vi.fn(),
  writeAudit: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ requireApiUser: async () => ({ user: { id: "u1", role: "STAFF" } }) }));
vi.mock("@/lib/beneficiaries", () => ({ matchFace: mocks.matchFace }));
vi.mock("@/lib/claims", () => ({ evaluateEligibility: mocks.evaluateEligibility }));
vi.mock("@/lib/audit", () => ({ writeAudit: mocks.writeAudit }));
vi.mock("@/lib/db", () => ({
  db: { $transaction: (fn: (tx: unknown) => unknown) => fn({ assistanceClaim: { create: mocks.create } }) },
}));

import { POST } from "@/app/api/assistance/route";

const embedding = Array.from({ length: 64 }, (_, i) => i / 64);
const call = async (body: object) => {
  const res = await POST(new Request("http://test/api/assistance", { method: "POST", body: JSON.stringify(body) }));
  if (!res) throw new Error("The route returned no response");
  return res;
};
const base = { beneficiaryId: "b1", programId: "p1", amountOrItems: "PHP 1,000" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.evaluateEligibility.mockResolvedValue({ program: { name: "Pension" }, result: { eligible: true } });
  mocks.create.mockResolvedValue({ id: "c1", releasedAt: new Date("2026-06-15T00:00:00Z") });
});

describe("POST /api/assistance identity check", () => {
  it("saves a claim when the face is a single match for this beneficiary", async () => {
    mocks.matchFace.mockResolvedValue({ status: "MATCH", best: { id: "b1", score: 0.9 } });
    const res = await call({ ...base, verificationMethod: "FACE", embedding });
    expect(res.status).toBe(201);
    expect(mocks.create).toHaveBeenCalledOnce();
  });
  it("refuses a face that matches a different beneficiary", async () => {
    mocks.matchFace.mockResolvedValue({ status: "MATCH", best: { id: "other", score: 0.9 } });
    const res = await call({ ...base, verificationMethod: "FACE", embedding });
    expect(res.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("refuses an ambiguous or missing match", async () => {
    mocks.matchFace.mockResolvedValue({ status: "AMBIGUOUS", best: { id: "b1", score: 0.9 }, others: [{ id: "x", score: 0.89 }] });
    expect((await call({ ...base, verificationMethod: "FACE", embedding })).status).toBe(403);
    mocks.matchFace.mockResolvedValue({ status: "NO_MATCH", best: null });
    expect((await call({ ...base, verificationMethod: "FACE", embedding })).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("refuses a face claim with no face data", async () => {
    expect((await call({ ...base, verificationMethod: "FACE" })).status).toBe(403);
    expect(mocks.matchFace).not.toHaveBeenCalled();
  });
  it("needs the ID check confirmed for a manual claim, and a name for a representative", async () => {
    expect((await call({ ...base, verificationMethod: "MANUAL_ID" })).status).toBe(403);
    expect((await call({ ...base, verificationMethod: "REPRESENTATIVE", idChecked: true })).status).toBe(400);
    expect((await call({ ...base, verificationMethod: "MANUAL_ID", idChecked: true })).status).toBe(201);
  });
});

describe("POST /api/assistance eligibility and limits", () => {
  it("saves nothing when the beneficiary is not eligible", async () => {
    mocks.evaluateEligibility.mockResolvedValue({ program: null, result: { eligible: false, code: "WITHIN_RESTRICTED_PERIOD", message: "Too soon" } });
    const res = await call({ ...base, verificationMethod: "MANUAL_ID", idChecked: true });
    expect(res.status).toBe(409);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("rejects text over the length limit", async () => {
    const res = await call({ ...base, amountOrItems: "x".repeat(201), verificationMethod: "MANUAL_ID", idChecked: true });
    expect(res.status).toBe(400);
  });
});
