/**
 * The verdict of one stories file in axe-stories.spec.ts under KIT_MECHANICS:
 * one failure per story that threw or kept a
 * blocking violation, then the stale exemptions of the file's component,
 * judged only when every story finished.
 * Kept apart from the spec so its rules are pinned by a unit test
 * (tests/unit/kit-file-verdict.test.ts).
 */
export function fileFailures<S extends { id: string }>(opts: {
  stories: readonly S[];
  /** Per story id: the message of the throw that ended it. */
  thrown: ReadonlyMap<string, string>;
  /** The blocking violations of a story that finished. */
  blocking: (story: S) => string[];
  /**
   * The stale exemptions, or null where staleness is not judged (390, or
   * nothing declared). Called at most once, and not when a story threw: the
   * call records the G3 ledger's stale rows.
   */
  stale: (() => string[]) | null;
}): string[] {
  const failures: string[] = [];
  for (const story of opts.stories) {
    const error = opts.thrown.get(story.id);
    if (error !== undefined) {
      failures.push(`${story.id} did not finish\n${error}`);
      continue;
    }
    const blocking = opts.blocking(story);
    if (blocking.length > 0) {
      failures.push(`axe violations on ${story.id}\n${blocking.join("\n")}`);
    }
  }
  // A story that threw never reached its scans, so an exemption only it
  // fires reads as stale. Judge staleness only when every story finished,
  // as the flag-off per-title test did: it stops at the first throw (app#781).
  if (opts.stale && opts.thrown.size === 0) {
    const stale = opts.stale();
    if (stale.length > 0) {
      failures.push(`stale exemptions:\n  ${stale.join("\n  ")}`);
    }
  }
  return failures;
}
