/** One component folder's share of the list family's fit sweep. */
export type FamilyStories = {
  /** The folder under `ui/` the stories belong to. */
  folder: string;
  /** Story ids. */
  stories: string[];
  /**
   * Problems that stand today, by `<variant>:<pointer>:<story id>`: each is a
   * problem as the sweep words it with its numbers as `N`. The case fails on a
   * problem that is not listed and on a listed one that no longer occurs. The records are the truth of
   * the Linux CI container: elsewhere a mismatch is only reported (sweep.ts).
   */
  known: Record<string, string[]>;
  /**
   * Problems that come and go between runs of the same case, by the same key,
   * each with the issue that tracks the cause. Only the named problem is let
   * through; the case's other problems are still held to `known`.
   */
  unstable?: Record<string, { problem: string; issue: string }[]>;
};
