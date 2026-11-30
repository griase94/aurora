// The kit's status ladder, once: kit:gen applies it to every target folder
// (apps/docs/scripts/kit-gen.ts, kit-status.json) and Atlas to each component
// of a folder that holds several (meta.ts). Two copies could drift, and the
// truth test, comparing Atlas with itself, would not see it.
//
//   no story → no test (beside it, a guard test, or a consuming app's test)
//   → fewer than three app callers → dated known gaps → stable
//
// Without a scanned app (kit-gen without KIT_APP_ROOT) the apps' callers and
// tests come from the adoption snapshot (apps/docs/data/adoption.json): the
// callers are already in `callers`, the tests in `consumerTests`.

/** App callers a component needs before it can read Stable. */
export const STABLE_CALLERS = 3;

export type LadderRung =
  | "noStory"
  | "noTest"
  | "fewCallers"
  | "gaps"
  | "local"
  | "full";

export interface LadderInput {
  hasStory: boolean;
  hasLocalTest: boolean;
  guards: readonly string[];
  /** A consuming app's tests that hold it, from the adoption snapshot (no paths). */
  consumerTests?: number;
  callers: number;
  /** Dated known gaps that are not notes. */
  gaps: number;
}

/** The first rung a component fails, or how it passed (a local test, or guards). */
export function ladderRung(r: LadderInput): LadderRung {
  const tested =
    r.hasLocalTest || r.guards.length > 0 || (r.consumerTests ?? 0) > 0;
  if (!r.hasStory) return "noStory";
  if (!tested) return "noTest";
  if (r.callers < STABLE_CALLERS) return "fewCallers";
  if (r.gaps > 0) return "gaps";
  return r.hasLocalTest ? "local" : "full";
}

/** The status a rung gives. */
export function ladderStatus(
  rung: LadderRung,
): "stable" | "gap" | "unverified" {
  return rung === "gaps"
    ? "gap"
    : rung === "local" || rung === "full"
      ? "stable"
      : "unverified";
}

/** A knownIssues entry the ladder counts: a dated gap, never a note. */
export function countsAsGap(k: { date?: string; kind?: string }): boolean {
  return /^\d{4}-\d{2}-\d{2}/.test(k.date ?? "") && k.kind !== "note";
}

/**
 * The status both public sites show: exactly
 * three words, as a text badge, the same in the Atlas and the Handbook.
 * Deprecated wins; a component that passes the whole ladder is Stable; one
 * with dated known gaps or missing evidence is Beta. The ladder's own rungs
 * (callers, guards, gaps) are the maintainer's view and stay internal.
 */
export type PublicStatus = "Stable" | "Beta" | "Deprecated";

export function publicStatus(
  status: "stable" | "gap" | "unverified",
  deprecated = false,
): PublicStatus {
  if (deprecated) return "Deprecated";
  return status === "stable" ? "Stable" : "Beta";
}
