/**
 * Every docs page of the built Handbuch, all of its page checks on the loads
 * they can share (the default mechanics, `_helpers/mechanics.ts`).
 *
 * With `KIT_MECHANICS=0`, three specs load each page on their own: docs-axe (Light
 * and Dark, in both projects), links (Light, desktop) and docs-390 (Light,
 * Dark and forced colours, at 390): eight loads of the same page. Their
 * checks only read the page, so they can share a load, and here they do, in
 * five:
 *
 *   project       load              checks
 *   chromium      Light             links and citations, axe
 *   chromium      Dark              axe
 *   chromium-390  Light             width and clipping, axe
 *   chromium-390  Dark              width and clipping, axe
 *   chromium-390  forced colours    width and clipping
 *
 * The checks are the same code as in those specs (_helpers/docs-checks.ts,
 * _helpers/docs-links.ts), and so are the known lists and their "remove this
 * entry" verdicts. The 390 axe pass stays: a table that scrolls only at 390
 * (`scrollable-region-focusable`) is a finding of that width.
 *
 * Within a load the cheap read-only checks run first, at the moment their
 * own spec measured (right after the page settled), and axe after them.
 */
import { expect, test } from "@playwright/test";
import {
  docs390Problems,
  docsStructureProblems,
  judgeDocsAxe,
  KNOWN_DOCS_AXE,
  measureDocs390,
  openDocsPage,
  recordDocs390,
  scanDocsAxe,
  staleDocsKnown,
  watchAxeRequests,
} from "./_helpers/docs-checks";
import { checkDocLinks, DOCS, harvestLinks } from "./_helpers/docs-links";
import { KIT_MECHANICS } from "./_helpers/mechanics";
import { record } from "./_helpers/ab-ledger";

type Pass = {
  theme: "Light" | "Dark";
  /** Emulated forced colours; undefined leaves the media untouched. */
  forced?: boolean;
  axe: boolean;
  links: boolean;
  width: boolean;
};

const DESKTOP: Pass[] = [
  { theme: "Light", axe: true, links: true, width: false },
  { theme: "Dark", axe: true, links: false, width: false },
];
const PHONE: Pass[] = [
  { theme: "Light", forced: false, axe: true, links: false, width: true },
  { theme: "Dark", forced: false, axe: true, links: false, width: true },
  { theme: "Light", forced: true, axe: false, links: false, width: true },
];

test.describe("Handbuch docs pages: axe, links and 390 on shared loads", () => {
  // Desktop: two loads, two axe runs, the link probes (docs-axe gave its two
  // loads 90 s, links its one 90 s). Phone: three loads and two axe runs
  // (docs-390 gave its three loads 150 s, docs-axe its two 90 s).
  test.describe.configure({ timeout: 180_000 });
  if (!KIT_MECHANICS) return;
  // One test per docs page of the built index.json (DOCS): the kit selection
  // (scripts/ci-select/suites/kit.ts, kitSpecShape) reads "index.json" here
  // as an index-driven spec and keeps only the selected pages' tests.
  for (const doc of DOCS) {
    test(`${doc.title} · docs page checks`, async ({ page }, info) => {
      const project = test.info().project.name;
      const phone = project === "chromium-390";
      const known = KNOWN_DOCS_AXE.filter(
        (k) => k.doc === doc.id && (!k.project || k.project === project),
      );
      const fired = new Set<string>();
      const axeRequests = watchAxeRequests(page);
      const structure: string[] = [];
      const axeFailures: string[] = [];
      const wide: string[] = [];
      let broken: string[] = [];

      for (const pass of phone ? PHONE : DESKTOP) {
        const label = pass.forced
          ? `${pass.theme}, forced colours`
          : pass.theme;
        await openDocsPage(page, doc.id, pass.theme, pass.forced);
        if (pass.links || (phone && pass.theme === "Light" && !pass.forced)) {
          structure.push(
            ...(await docsStructureProblems(page, doc.id, axeRequests)),
          );
        }
        if (pass.links) {
          broken = await checkDocLinks(await harvestLinks(page), info);
          record({
            kind: "docs-links",
            project,
            id: doc.id,
            pass: pass.theme,
            rule: "",
            value: broken,
          });
        }
        if (pass.width) {
          const problems = docs390Problems(label, await measureDocs390(page));
          recordDocs390(doc.id, project, label, problems);
          wide.push(...problems);
        }
        if (pass.axe) {
          axeFailures.push(
            ...judgeDocsAxe(
              doc.id,
              project,
              pass.theme,
              await scanDocsAxe(page),
              known,
              fired,
            ),
          );
        }
      }

      // The three specs' verdicts, each with its own message.
      expect
        .soft(
          broken,
          `broken links or citations on ${doc.title} (${doc.id}):\n  ${broken.join("\n  ")}`,
        )
        .toEqual([]);
      expect.soft(structure, `${doc.id}: page structure`).toEqual([]);
      expect
        .soft(
          wide,
          `${doc.id} is wider than the phone, cuts text, lets an overlay cover it or has a runaway argstable row`,
        )
        .toEqual([]);
      expect
        .soft(axeFailures, `${doc.id}: axe outside the stories`)
        .toEqual([]);
      // Judged only on a page axe passed, as docs-axe.spec.ts did: its first
      // assertion ended the test before this one.
      if (axeFailures.length === 0) {
        expect(
          staleDocsKnown(doc.id, project, known, fired),
          "Fixed: remove this entry from apps/docs/tests/kit/docs-axe-known.json",
        ).toEqual([]);
      }
    });
  }
});
