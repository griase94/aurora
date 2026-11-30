/**
 * The name a Playwright test goes by in a `--test-list` line and in the
 * shard timings: `[project] › file › describe › title`. Its own module
 * so the timings reporter, which every Playwright config loads, does not pull
 * in the dealer (tests/_helpers/shard.ts) and the selection engine behind it.
 */

/** One test as `playwright test --list --reporter=json` reports it. */
export type ListedTest = { project: string; file: string; titles: string[] };

/**
 * The key a test's duration is stored under: its `--test-list` line, built
 * without shard.ts's check for a `›` in a title, so such a test still has a
 * timing.
 */
export function timingKey(t: ListedTest): string {
  return [`[${t.project}]`, t.file, ...t.titles].join(" › ");
}
