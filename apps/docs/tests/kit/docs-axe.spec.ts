/**
 * axe over every docs PAGE of the built Handbuch, Light and Dark.
 *
 * axe-stories.spec.ts scans every story in story mode, so a specimen is
 * covered. What it never saw is the page around the specimens: Storybook's
 * Markdown tables, the API table, the "Show code" and "Copy code" controls,
 * the prose and the table of contents. That is where round 1 measured
 * Markdown tables at 1.42:1 in Dark and the docs controls at 3.34:1 on about
 * 80 pages, with every spec green.
 *
 * Scope: the docs document minus `.docs-story` (each story is axe-stories'
 * business, at its own theme and width), minus Storybook's control widgets
 * (see the excludes), minus the page-level rules a docs iframe cannot meet by
 * construction. Runs in both projects, so the 390
 * phone width is scanned too.
 *
 * apps/docs/tests/kit/docs-axe-known.json holds what this pass found on pages another
 * lane owns. It can only shrink: an entry whose rule no longer fires on its
 * page, in any theme of the project it names, fails with "remove this entry".
 */
import { expect, test } from "@playwright/test";
import {
  docsStructureProblems,
  judgeDocsAxe,
  KNOWN_DOCS_AXE,
  openDocsPage,
  scanDocsAxe,
  staleDocsKnown,
  watchAxeRequests,
} from "./_helpers/docs-checks";
import { DOCS } from "./_helpers/docs-links";
import { KIT_MECHANICS } from "./_helpers/mechanics";

test.describe("Handbuch docs pages pass axe outside their stories", () => {
  // Two full axe runs per test (Light, then Dark): Components/Label took
  // 19s idle and timed out at the 30s default in a 4-worker run. One test
  // per page keeps the "remove this entry" check across both themes; the budget covers a CI runner slower than a laptop.
  test.describe.configure({ timeout: 90_000 });
  // Under KIT_MECHANICS docs-pages.spec.ts runs these passes on the loads it
  // shares with the links and 390 checks.
  if (KIT_MECHANICS) return;
  // One test per docs page of the built index.json (DOCS): the kit selection
  // (scripts/ci-select/suites/kit.ts, kitSpecShape) reads "index.json" here
  // as an index-driven spec and keeps only the selected pages' tests.
  for (const doc of DOCS) {
    test(`${doc.title}`, async ({ page }) => {
      const project = test.info().project.name;
      const known = KNOWN_DOCS_AXE.filter(
        (k) => k.doc === doc.id && (!k.project || k.project === project),
      );
      const fired = new Set<string>();
      const failures: string[] = [];
      const axeRequests = watchAxeRequests(page);
      const structure: string[] = [];
      for (const theme of ["Light", "Dark"] as const) {
        await openDocsPage(page, doc.id, theme);
        // Page structure (no axe download, no Stage frame, unique ids): one
        // load is enough; docs-pages.spec.ts does the same under KIT_MECHANICS.
        if (theme === "Light")
          structure.push(
            ...(await docsStructureProblems(page, doc.id, axeRequests)),
          );
        failures.push(
          ...judgeDocsAxe(
            doc.id,
            project,
            theme,
            await scanDocsAxe(page),
            known,
            fired,
          ),
        );
      }
      expect(structure, `${doc.id}: page structure`).toEqual([]);
      expect(failures, `${doc.id}: axe outside the stories`).toEqual([]);
      const stale = staleDocsKnown(doc.id, project, known, fired);
      expect(
        stale,
        "Fixed: remove this entry from apps/docs/tests/kit/docs-axe-known.json",
      ).toEqual([]);
    });
  }
});
