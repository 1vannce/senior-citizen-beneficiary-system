// Set by the webcam accuracy test (README, Face matching)
export const DEFAULT_THRESHOLD = 0.58;
// Two candidates this close to the top score are treated as ambiguous (alternate course 6b)
export const AMBIGUITY_MARGIN = 0.03;

export function getThreshold(): number {
  const v = Number(process.env.FACE_MATCH_THRESHOLD);
  return Number.isFinite(v) && v > 0 && v < 1 ? v : DEFAULT_THRESHOLD;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export type FaceCandidate = { id: string; embedding: number[] };
export type ScoredCandidate = { id: string; score: number };

export type MatchResult =
  | { status: "MATCH"; best: ScoredCandidate }
  | { status: "AMBIGUOUS"; best: ScoredCandidate; others: ScoredCandidate[] }
  | { status: "NO_MATCH"; best: ScoredCandidate | null };

export function findMatch(
  probe: number[],
  candidates: FaceCandidate[],
  threshold = getThreshold(),
): MatchResult {
  const scored = candidates
    .map((c) => ({ id: c.id, score: cosineSimilarity(probe, c.embedding) }))
    .sort((x, y) => y.score - x.score);
  const best = scored[0] ?? null;
  if (!best || best.score < threshold) return { status: "NO_MATCH", best };

  const others = scored
    .slice(1)
    .filter((s) => s.score >= threshold && best.score - s.score <= AMBIGUITY_MARGIN);
  if (others.length > 0) return { status: "AMBIGUOUS", best, others };
  return { status: "MATCH", best };
}

export type DuplicateFaceDecision = "SAVE" | "BLOCK" | "OVERRIDE";

// A face that matches another record blocks saving. Two different people can score above the threshold,
// so an Administrator may confirm a different person with a reason. Staff are always blocked.
export function duplicateFaceDecision(
  status: MatchResult["status"],
  role: string,
  overrideReason?: string | null,
): DuplicateFaceDecision {
  if (status === "NO_MATCH") return "SAVE";
  return role === "ADMIN" && !!overrideReason?.trim() ? "OVERRIDE" : "BLOCK";
}

// The change-log reason for an override: which record matched, how closely, and why it is a different person.
export function overrideAuditReason(matchedReferenceNo: string, score: number, reason: string) {
  return `Different person from ${matchedReferenceNo} (face score ${score.toFixed(3)}): ${reason.trim()}`;
}
