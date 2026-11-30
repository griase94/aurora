/**
 * The docs-page checks of the Handbuch (axe outside the stories, the 390
 * width and clipping measurements), shared by docs-axe.spec.ts,
 * docs-390.spec.ts and, under KIT_MECHANICS, docs-pages.spec.ts: one copy of
 * each check, so both arms of an A/B comparison of the two mechanics run
 * the identical code.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { record } from "./ab-ledger";

/** An entry of apps/docs/tests/kit/docs-axe-known.json (docs-axe.spec.ts). */
export type KnownDocsAxe = {
  doc: string;
  rule: string;
  owner: string;
  date: string;
  note: string;
  /** Omitted: both projects. */
  project?: "chromium" | "chromium-390";
};
export const KNOWN_DOCS_AXE: KnownDocsAxe[] = JSON.parse(
  readFileSync(new URL("../docs-axe-known.json", import.meta.url), "utf8"),
) as KnownDocsAxe[];

/** Rules a docs iframe cannot meet: it is a fragment of the manager's page. */
const PAGE_SCOPE_RULES = [
  "landmark-one-main",
  "page-has-heading-one",
  "region",
];

/** The slice of axe's result the docs checks read. */
export type DocsViolation = {
  id: string;
  nodes: Array<{ target: unknown[]; failureSummary?: string }>;
};

/**
 * Open a docs page in a theme and wait until it is measurable: content
 * painted, the theme's class on <html>, fonts loaded, preview.ts's scroll
 * regions marked. `forcedColors` is emulated only when given (docs-390
 * emulates it on every pass; docs-axe never touched it).
 *
 * A page that cannot render fails at once with `docs page <id> did not
 * render: <message>`, as the links check (docs-links.ts openDocs) always
 * said, not after the 40 s wait for content that never comes (app#781): a page
 * that throws, and an id the build does not have, both end in Storybook's
 * error display. A page error that does not reach the error display (a
 * story that throws after the page rendered) fails it too: every docs page
 * of the build is opened here, so a page that throws cannot pass.
 */
export async function openDocsPage(
  page: Page,
  id: string,
  theme: "Light" | "Dark",
  forcedColors?: boolean,
): Promise<void> {
  if (forcedColors !== undefined) {
    await page.emulateMedia({ forcedColors: forcedColors ? "active" : "none" });
  }
  const pageErrors: string[] = [];
  const onError = (e: Error) => pageErrors.push(e.message);
  page.on("pageerror", onError);
  await page.goto(
    `/iframe.html?viewMode=docs&id=${encodeURIComponent(id)}&globals=theme:${theme}`,
    { waitUntil: "load" },
  );
  // The smart-field pages render dozens of live fields: on a CI runner
  // their first paint took over 15 s with the other worker busy (31.10),
  // while the whole test took 21 to 37 s when it passed.
  await page.waitForFunction(
    `document.body.classList.contains("sb-show-errordisplay") ||
      document.querySelector("#storybook-docs .sbdocs-content") !== null`,
    undefined,
    { timeout: 40_000 },
  );
  const state = (await page.evaluate(`(() => ({
    failed: document.body.classList.contains("sb-show-errordisplay"),
    message: ((document.querySelector("#error-message") || {}).textContent || "").trim().slice(0, 300),
  }))()`)) as { failed: boolean; message: string };
  expect(state.failed, `docs page ${id} did not render: ${state.message}`).toBe(
    false,
  );
  // Content is in the document; wait for it to be visible, as before.
  await page.waitForSelector("#storybook-docs .sbdocs-content", {
    timeout: 40_000,
  });
  // The theme decorator writes .dark after the first render: wait for
  // it, or the Dark pass measures Light colours (axe-stories openStory).
  await page.waitForFunction(
    `document.documentElement.classList.contains("dark") === ${theme === "Dark"}`,
    undefined,
    { timeout: 10_000 },
  );
  await page.evaluate(() => document.fonts.ready);
  // preview.ts marks scroll regions on the next frame after a mutation.
  await page.waitForTimeout(250);
  page.off("pageerror", onError);
  expect(pageErrors, `docs page ${id} threw`).toEqual([]);
}

/** axe over the docs document, outside its stories and vendor widgets. */
export async function scanDocsAxe(page: Page): Promise<DocsViolation[]> {
  const results = await new AxeBuilder({ page })
    .include("#storybook-docs")
    .exclude(".docs-story")
    // An iframe inside an inline <Story> is a document of its own: the
    // Mail page's frames embed whole mails, each with its own h1, and
    // axe merged them into the page's heading outline (heading-order
    // after ReceiptMail and SignInMail). Only the embedded documents
    // are left out; the inline story's own markup is checked like any
    // other part of the page, and axe-stories checks the mails in
    // story mode.
    .exclude(".sb-story iframe")
    // Storybook's own control widgets in the API table: the object
    // editor (react-editable-json-tree renders <li> without a list)
    // and the radio controls (inputs labelled by a sibling). Vendor
    // markup this repo cannot change without forking the addon.
    .exclude(".rejt-tree")
    .exclude('.docblock-argstable input[id^="control-"]')
    .disableRules(PAGE_SCOPE_RULES)
    .analyze();
  return results.violations as DocsViolation[];
}

/** An argstable row taller than this at 390 is a runaway (see the check). */
export const TALL_ROW_PX = 2000;

export type Docs390Measure = {
  sw: number;
  culprits: string[];
  cut: string[];
  loose: string[];
  tall: string[];
};

/**
 * Measure the docs page now open at phone width: its scrollWidth and the
 * elements that push it, text a Canvas cuts, an overlay outside its frame,
 * and runaway argstable rows.
 */
export async function measureDocs390(page: Page): Promise<Docs390Measure> {
  return page.evaluate((TALL_ROW_PX) => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    const culprits: string[] = [];
    if (sw > vw) {
      for (const el of document.querySelectorAll("#storybook-docs *")) {
        const r = el.getBoundingClientRect();
        if (r.right <= vw + 1 || r.width === 0) continue;
        let p = el.parentElement;
        let clipped = false;
        while (p && p.id !== "storybook-docs") {
          if (
            ["auto", "scroll", "hidden", "clip"].includes(
              getComputedStyle(p).overflowX,
            )
          ) {
            clipped = true;
            break;
          }
          p = p.parentElement;
        }
        if (!clipped)
          culprits.push(
            `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} → ${Math.round(r.right)}px`,
          );
        if (culprits.length >= 5) break;
      }
    }
    // A Canvas clips what overruns it (Storybook's `.sbdocs-preview`
    // is overflow:hidden), so a wrapper that keeps its content height
    // while gaining padding cuts the last line silently: round 2
    // measured 82 of 97 pages losing 2-16px of text at 390, with the
    // width check green. Text whose nearest clipping box is the
    // preview itself must end inside it; a scroll region inside the
    // Canvas (a capped code block) hides on purpose and is skipped.
    const cut: string[] = [];
    for (const preview of document.querySelectorAll<HTMLElement>(
      "#storybook-docs .sbdocs-preview",
    )) {
      const edge = preview.getBoundingClientRect().bottom;
      const walker = document.createTreeWalker(preview, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.trim()) continue;
        let p = n.parentElement;
        let clipper: Element | null = null;
        while (p && p !== preview) {
          const o = getComputedStyle(p);
          if (["auto", "scroll", "hidden", "clip"].includes(o.overflowY)) {
            clipper = p;
            break;
          }
          p = p.parentElement;
        }
        if (clipper) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        if (r.height === 0) continue;
        if (r.bottom > edge + 1) {
          cut.push(
            `"${n.textContent.trim().slice(0, 40)}" ends ${Math.round(r.bottom - edge)}px below its Canvas`,
          );
          break;
        }
      }
      if (cut.length >= 3) break;
    }
    // A live dialog or sheet on a docs page must sit in an OverlayFrame
    // (contain: layout paint), or its fixed scrim covers the whole page
    // (Patterns/Confirm).
    const loose: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      '#storybook-docs :is([data-slot="dialog-overlay"], [data-slot="sheet-overlay"], [data-slot="dialog-content"], [data-slot="sheet-content"])',
    )) {
      if (getComputedStyle(el).position !== "fixed") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const frame = el.closest("[data-overlay-frame]");
      const name = el.getAttribute("data-slot");
      if (!frame) {
        loose.push(`${name} outside an OverlayFrame`);
        continue;
      }
      const f = frame.getBoundingClientRect();
      if (r.width > f.width + 1 || r.height > f.height + 1)
        loose.push(
          `${name} ${Math.round(r.width)}x${Math.round(r.height)} is larger than its frame ${Math.round(f.width)}x${Math.round(f.height)}`,
        );
      if (loose.length >= 3) break;
    }
    // A Controls or API table row is one prop: a DOM union rendered as
    // a radio group (autocomplete's ~440 AutoFill tokens) once made one
    // row 16,000 px tall and the chapters after it unreachable. A long
    // JSDoc note in the narrow description column legitimately runs to
    // about 1,200 px at 390 (Button's `loading`, BescheinigungDocument's
    // `preview`), so the bar sits at 2,000 px: a runaway, not prose.
    const tall: string[] = [];
    for (const tr of document.querySelectorAll<HTMLElement>(
      "#storybook-docs .docblock-argstable tbody tr",
    )) {
      const h = tr.getBoundingClientRect().height;
      if (h > TALL_ROW_PX)
        tall.push(
          `"${(tr.querySelector("td")?.textContent ?? "").trim().slice(0, 30)}" is ${Math.round(h)}px tall`,
        );
      if (tall.length >= 3) break;
    }
    return { sw, culprits, cut, loose, tall };
  }, TALL_ROW_PX);
}

/** What the measurement says is wrong, one line per kind, for pass `pass`. */
export function docs390Problems(
  pass: string,
  measured: Docs390Measure,
): string[] {
  const wide: string[] = [];
  if (measured.tall.length > 0) {
    wide.push(
      `${pass}: an argstable row is taller than ${TALL_ROW_PX}px\n    ${measured.tall.join("\n    ")}`,
    );
  }
  if (measured.sw > 390) {
    wide.push(
      `${pass}: scrollWidth ${measured.sw}\n    ${measured.culprits.join("\n    ")}`,
    );
  }
  if (measured.loose.length > 0) {
    wide.push(
      `${pass}: overlay covers the page\n    ${measured.loose.join("\n    ")}`,
    );
  }
  if (measured.cut.length > 0) {
    wide.push(`${pass}: clipped text\n    ${measured.cut.join("\n    ")}`);
  }
  return wide;
}

/**
 * The docs-axe verdict of one pass: every violation not on the page's known
 * list is a failure line; `fired` collects the rules seen, for the "remove
 * this entry" check after all passes. Writes the pass to the G3 ledger.
 */
export function judgeDocsAxe(
  docId: string,
  project: string,
  theme: string,
  violations: DocsViolation[],
  known: KnownDocsAxe[],
  fired: Set<string>,
): string[] {
  const failures: string[] = [];
  record({
    kind: "docs-scanned",
    project,
    id: docId,
    pass: theme,
    rule: "",
    value: violations.map((v) => v.id).sort(),
  });
  for (const v of violations) {
    fired.add(v.id);
    const isKnown = known.some((k) => k.rule === v.id);
    record({
      kind: "docs-axe",
      project,
      id: docId,
      pass: theme,
      rule: v.id,
      value: { nodes: v.nodes.length, known: isKnown },
      info: v.nodes.map((n) => n.target),
    });
    if (isKnown) continue;
    failures.push(
      `${theme}: ${v.id} (${v.nodes.length}) ${v.nodes
        .slice(0, 3)
        .map(
          (n) =>
            `${n.target.join(" ")}: ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`,
        )
        .join(" | ")}`,
    );
  }
  return failures;
}

/** The page's known-list entries that fired in no pass: "remove this entry". */
export function staleDocsKnown(
  docId: string,
  project: string,
  known: KnownDocsAxe[],
  fired: Set<string>,
): string[] {
  const stale = known
    .filter((k) => !fired.has(k.rule))
    .map((k) => `${k.doc} ${k.rule}`);
  record({
    kind: "docs-known-stale",
    project,
    id: docId,
    pass: "",
    rule: "",
    value: stale,
  });
  return stale;
}

/** The 390 verdict of one pass, written to the G3 ledger. */
export function recordDocs390(
  docId: string,
  project: string,
  pass: string,
  problems: string[],
): void {
  record({
    kind: "docs-width",
    project,
    id: docId,
    pass,
    rule: "",
    value: problems,
  });
}

/**
 * The page-structure checks of a docs page: what
 * its blocks and its Stages are allowed to cost a reader, read off one load.
 *
 *  - No request for the axe library: it runs on request only (a Stage's
 *    button), never to a reader who just opens a page.
 *  - No Stage frame: an iframe `iframe.html?` is a whole second preview, and
 *    a Stage mounts one only when the reader asks for a width or an overlay.
 *  - An inline Stage stays inside its own box, at any width.
 *  - Ids are unique in the document, the stories included: a label's `for`
 *    reaches the first element with that id, whichever story it belongs to.
 *    Pages that still repeat a story's ids are listed in
 *    `KNOWN_DUPLICATE_IDS` with the count they have today; the list only
 *    shrinks, and a page not on it has none.
 */
export const KNOWN_DUPLICATE_IDS: Record<string, number> = {
  // Specimen ids that several stories of one page write by hand (a snippet
  // shared by the Overview, the Playground and a variant). Measured 2026-11-13;
  // the inline Stage adds one more copy on the pages that share its
  // snippet. The fix is an id per story, page by page.
  "components-data-display-list-query-facet-bodies--docs": 12,
  "components-data-display-list-query-overview--docs": 1,
  "components-data-display-list-query-queryrow--docs": 7,
  "components-data-display-list-query-viewtabs--docs": 18,
  "components-fields-fieldgroup--docs": 8,
  "components-fields-ibanfield--docs": 2,
  "components-fields-postcodecity--docs": 21,
  "components-choice-tabs--docs": 4,
  "patterns-entry-page--docs": 7,
  "patterns-form--docs": 8,
  "patterns-list-page--docs": 4,
};

/** Start watching for axe requests before the page is opened. */
export function watchAxeRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/(^|\/)axe[-.]/.test(path.slice(path.lastIndexOf("/") + 1)))
      seen.push(path);
  });
  return seen;
}

export async function docsStructureProblems(
  page: Page,
  docId: string,
  axeRequests: string[],
): Promise<string[]> {
  const problems: string[] = [];
  if (axeRequests.length > 0)
    problems.push(
      `a reader's page load requested the axe library: ${axeRequests.join(", ")}`,
    );
  const read = await page.evaluate(() => {
    const counts = new Map<string, number>();
    for (const el of document.querySelectorAll("[id]")) {
      // The a11y addon's vision-filter SVGs are in the document once per
      // rendered story: vendor markup, not a page's ids.
      if (el.id.startsWith("storybook-a11y-")) continue;
      counts.set(el.id, (counts.get(el.id) ?? 0) + 1);
    }
    const stages = [
      ...document.querySelectorAll<HTMLElement>("[data-kit-stage-inline]"),
    ].map((inline) => {
      const stage = inline.closest<HTMLElement>("[data-kit-block=stage]");
      const edge = stage?.getBoundingClientRect().right ?? 0;
      return inline.getBoundingClientRect().right - edge;
    });
    return {
      frames: document.querySelectorAll('iframe[src^="iframe.html?"]').length,
      duplicates: [...counts].filter(([, n]) => n > 1).map(([id]) => id),
      overhang: Math.max(0, ...stages),
    };
  });
  if (read.frames > 0)
    problems.push(`${read.frames} Stage frame(s) mounted on load`);
  if (read.overhang > 1)
    problems.push(
      `an inline Stage sticks out of its box by ${Math.round(read.overhang)} px`,
    );
  const allowed = KNOWN_DUPLICATE_IDS[docId] ?? 0;
  if (read.duplicates.length > allowed)
    problems.push(
      `${read.duplicates.length} duplicated ids (allowed ${allowed}): ${read.duplicates.slice(0, 8).join(", ")}`,
    );
  if (read.duplicates.length < allowed)
    problems.push(
      `only ${read.duplicates.length} duplicated ids: lower KNOWN_DUPLICATE_IDS["${docId}"] to ${read.duplicates.length}`,
    );
  return problems;
}
