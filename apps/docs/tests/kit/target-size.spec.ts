/**
 * Every enabled control in the variant grids is a 44x44 target on a phone.
 *
 * Aurora's bar is 44 px on phones, above WCAG 2.2's
 * 24 px minimum. Measured at 390 with touch and a coarse pointer, on every
 * `components-*--all-variants` and `composites-*--all-variants` story.
 *
 * "Effective hit area": the element's own box when it is at least 44x44.
 * Otherwise a 44x44 square around its centre is sampled with
 * elementFromPoint; when every sample lands on the element (or inside it),
 * a `::before` hit-area extension carries the target and it passes.
 *
 * The allowlist (apps/docs/tests/kit/target-size.allowlist.json) names each undersized
 * control by element, role and name (not by count: one fix plus one new
 * regression kept a count green). It can only shrink: a listed control that
 * now passes fails with "remove it", an unlisted one fails as a regression.
 * KIT_TARGETS_DUMP=1 writes each story's current list under
 * test-results/kit/target-size/ for regenerating the file.
 * Runs in the `chromium-390` project only.
 */
import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
const MIN = 44;

type Entry = { id: string; title: string; name: string; type: string };
const STORIES = Object.values(
  (
    JSON.parse(readFileSync(join(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
).filter(
  (e) =>
    e.type === "story" &&
    /^(components|composites)-.*--all-variants$/.test(e.id),
);

type Allowed = {
  story: string;
  /** `tag[role] "name"`, one per undersized control (repeats allowed). */
  targets: string[];
  owner: string;
  note: string;
};
const ALLOW: Allowed[] = JSON.parse(
  readFileSync(
    new URL("./target-size.allowlist.json", import.meta.url),
    "utf8",
  ),
) as Allowed[];

const INTERACTIVE = [
  "button",
  "a[href]",
  "input:not([type=hidden])",
  "select",
  "textarea",
  "summary",
  "[role=button]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=option]",
  "[role=link]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * The controls under `rootSel` whose effective hit area is under `min`.
 * Serialised into the page by page.evaluate: self-contained, no closures.
 */
const measureSmall = ({
  selector,
  min,
  rootSel,
  inlineLinks = false,
}: {
  selector: string;
  min: number;
  rootSel: string;
  /**
   * WCAG 2.5.8's "Inline" exception: a link inside a running sentence is
   * sized by the line of text it sits in. Only the docs-page pass sets it
   * (Start's ledger sentence links the Status board in prose); the story
   * grids measure components and get no exception.
   */
  inlineLinks?: boolean;
}) => {
  const out: string[] = [];
  const roots = [...document.querySelectorAll(rootSel)];
  const els = new Set(
    roots.flatMap((r) => [...r.querySelectorAll<HTMLElement>(selector)]),
  );
  const root = document;
  for (const el of els) {
    if (
      el.matches(":disabled, [aria-disabled=true], [inert] *") ||
      el.closest("[inert], [aria-hidden=true]")
    )
      continue;
    // A visually hidden native input is tapped through its label:
    // measure the label (wrapping, or pointing at it with `for`). Hidden
    // means a sliver (`sr-only`) or transparent on a drawn surrogate (the
    // kit Checkbox), whose label carries the hit area.
    let target: HTMLElement = el;
    if (el instanceof HTMLInputElement) {
      const own = el.getBoundingClientRect();
      const label =
        el.closest("label") ??
        (el.id
          ? root.querySelector<HTMLElement>(`label[for="${CSS.escape(el.id)}"]`)
          : null);
      const transparent = getComputedStyle(el).opacity === "0";
      if (label && (own.width < 4 || own.height < 4 || transparent))
        target = label;
    }
    // A bare input or textarea inside its field frame is tapped through the
    // frame, which forwards a press to it: measure the frame.
    const frame = el.closest<HTMLElement>(
      '[data-slot="input"], [data-slot="textarea"], [data-slot="number-field"]',
    );
    if (frame && frame !== el) target = frame;
    // A file input that holds a file is a point; the buttons in the same frame are targets of their own.
    if (el.matches('[data-slot="file-field-input"]'))
      target = el.closest<HTMLElement>('[data-slot="file-field-frame"]')!;
    const r = target.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    // Visually hidden until focused (a skip link): not a tap target.
    if (r.width <= 1 && r.height <= 1) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.pointerEvents === "none")
      continue;
    // A role=region scroller (tabindex for keyboard scrolling), a tab panel
    // (tabindex so the keyboard reaches a text without a control) and a
    // native input inside its own label are not tap targets.
    if (["region", "tabpanel"].includes(el.getAttribute("role") ?? ""))
      continue;
    if (r.width >= min && r.height >= min) continue;
    if (
      inlineLinks &&
      el.tagName === "A" &&
      style.display === "inline" &&
      el.parentElement?.tagName === "P" &&
      (el.parentElement.textContent ?? "").trim().length >
        (el.textContent ?? "").trim().length + 20
    )
      continue;
    target.scrollIntoView({ block: "center", inline: "center" });
    const b = target.getBoundingClientRect();
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    const h = min / 2 - 1;
    const points = [
      [cx - h, cy - h],
      [cx + h, cy - h],
      [cx - h, cy + h],
      [cx + h, cy + h],
      [cx, cy - h],
      [cx, cy + h],
      [cx - h, cy],
      [cx + h, cy],
    ];
    const owned = points.every(([x, y]) => {
      const hit = document.elementFromPoint(x!, y!);
      return !!hit && (hit === target || target.contains(hit));
    });
    if (owned) continue;
    const name =
      el.getAttribute("aria-label") ??
      el.textContent?.trim().slice(0, 30) ??
      "";
    out.push(
      `${el.tagName.toLowerCase()}${el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""} "${name}"`,
    );
  }
  return out;
};

test.describe("Target size at 390 (coarse pointer)", () => {
  test("the grids exist", () => {
    expect(STORIES.length).toBeGreaterThan(10);
  });

  for (const story of STORIES) {
    test(`${story.title} · all variants`, async ({ page }) => {
      await page.goto(storyUrl(story.id), { waitUntil: "load" });
      await page.waitForSelector("#storybook-root > *", { timeout: 15_000 });
      await page.waitForTimeout(300);
      const small = await page.evaluate(measureSmall, {
        selector: INTERACTIVE,
        min: MIN,
        rootSel: "#storybook-root",
      });
      if (process.env["KIT_TARGETS_DUMP"] === "1" && small.length > 0) {
        const dir = resolve("test-results/kit/target-size");
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, `${story.id}.json`), JSON.stringify(small));
      }
      const allowed = ALLOW.find((a) => a.story === story.id);
      if (allowed) {
        // Multiset difference both ways: what is new, what got fixed.
        const left = [...allowed.targets];
        const added: string[] = [];
        for (const t of small) {
          const i = left.indexOf(t);
          if (i >= 0) left.splice(i, 1);
          else added.push(t);
        }
        expect(
          added,
          `${story.id}: new undersized targets at 390 (fix them; the allowlist only shrinks)`,
        ).toEqual([]);
        expect(
          left,
          `${story.id}: these now pass, remove them from apps/docs/tests/kit/target-size.allowlist.json`,
        ).toEqual([]);
        return;
      }
      expect(small, `${story.id}: targets under ${MIN}x${MIN} at 390`).toEqual(
        [],
      );
    });
  }
});

/**
 * The Handbuch's own page UI: Start's door chips, Choose's name
 * links and chips, the Status board and Title map. These are Svelte blocks
 * marked `data-kit-bare` on docs pages, never an all-variants story, so the
 * grid pass above never saw that 77 links on Choose were 24px tall.
 */
const HANDBUCH_PAGES = [
  "start-welcome--docs",
  "start-choose-a-component--docs",
  "workshop-status-board--docs",
];

test.describe("Target size at 390 on the Handbuch's own pages", () => {
  for (const id of HANDBUCH_PAGES) {
    test(`${id} · page UI`, async ({ page }) => {
      await page.goto(`/iframe.html?viewMode=docs&id=${id}`, {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-docs [data-kit-bare]", {
        timeout: 15_000,
      });
      await page.waitForTimeout(300);
      const small = await page.evaluate(measureSmall, {
        selector: INTERACTIVE,
        min: MIN,
        rootSel: "#storybook-docs [data-kit-bare]",
        inlineLinks: true,
      });
      expect(small, `${id}: targets under ${MIN}x${MIN} at 390`).toEqual([]);
    });
  }
});
