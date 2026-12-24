/**
 * The geometry lint over every story of the Handbook: five widths, both themes.
 *
 * The rules and what they mean are in _helpers/geometry-lint.ts. Phone widths
 * (320, 390) run in `chromium-390`, where the pointer is a finger; the others
 * (768, 1440, 3440) in `chromium`. A story is opened once per project and then
 * resized, and its theme is flipped on the open page: a width is a resize for
 * a person too, and loading every story ten times would cost an hour.
 *
 * THE LIST. geometry-lint.known/<page>.json names what is excused, one entry
 * per faulty part with a reason: either `allow` (right as it is) or `known` (a
 * fault with an owner, waiting for its fix). An entry whose finding is gone
 * fails with "remove it", so the list only shrinks. There is no switch that
 * turns a rule off for a story.
 *
 * WHERE IT RUNS. The tag `@geometry` keeps it out of the shards of a pull
 * request (run-kit-tests.sh): it opens every story and is meant for the night.
 * Name it and it runs: `pnpm kit:test geometry-lint.spec.ts -g
 * "Components/Feedback/Toast"`. In the run of a pull request what it finds is
 * a warning: two open pull requests then never wait for each other over a line
 * of the list. A pull request that changes this file measures every eighth page:
 * the whole sweep takes longer than its job may.
 *
 * GEOMETRY_DUMP=<dir> writes every finding, excused or not, as JSON.
 */
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GEOMETRY_RULES,
  lintGeometry,
  type GeometryFinding,
} from "./_helpers/geometry-lint";
import {
  judgeGeometry,
  readExcuses,
  type Seen,
} from "./_helpers/geometry-verdict";
import { StoryNavigator } from "./_helpers/preview";
import { finishWebAnimations } from "./_helpers/settle";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
const DUMP = process.env["GEOMETRY_DUMP"];
const REPORT_ONLY = process.env["GITHUB_EVENT_NAME"] === "pull_request";

type Entry = {
  id: string;
  title: string;
  name: string;
  type: string;
  importPath: string;
};
const STORIES = Object.values(
  (
    JSON.parse(readFileSync(resolve(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
).filter((e) => e.type === "story");
const BY_TITLE = new Map<string, Entry[]>();
for (const story of STORIES)
  BY_TITLE.set(story.title, [...(BY_TITLE.get(story.title) ?? []), story]);

const EXCUSES = readExcuses(
  fileURLToPath(new URL("./geometry-lint.known", import.meta.url)),
);

const WIDTHS: Record<string, Array<[number, number]>> = {
  chromium: [
    [768, 1024],
    [1440, 900],
    [3440, 1440],
  ],
  "chromium-390": [
    [320, 640],
    [390, 844],
  ],
};

/** The widths of the running project; one without any would measure nothing. */
function widthsHere(): Array<[number, number]> {
  const widths = WIDTHS[test.info().project.name];
  if (!widths) throw new Error(`no widths for ${test.info().project.name}`);
  return widths;
}

const FREEZE =
  "*,*::before,*::after{transition:none !important;animation:none !important;}";

/** The story on the page is drawn, its play has run, nothing moves. */
async function settled(page: Page, id: string): Promise<void> {
  await page.waitForFunction(
    `(() => {
      if (document.body.classList.contains("sb-show-errordisplay")) return true;
      const render = window.__STORYBOOK_PREVIEW__?.currentRender;
      return !!render && render.id === ${JSON.stringify(id)} &&
        ["completed", "finished", "afterEach", "errored", "aborted"].includes(render.phase);
    })()`,
    undefined,
    { timeout: 20_000 },
  );
  // An empty document has no faults: what did not draw is no green.
  const drawn = (await page.evaluate(`({
    failed: document.body.classList.contains("sb-show-errordisplay"),
    phase: window.__STORYBOOK_PREVIEW__?.currentRender?.phase,
    parts: [
      ...document.querySelectorAll("#storybook-root *"),
      ...[...document.body.children].filter((el) =>
        !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName) && !/^storybook-/.test(el.id) &&
        !el.matches("[data-slot=announcer], [data-bits-announcer]") &&
        !(typeof el.className === "string" && el.className.startsWith("sb-")))
        .flatMap((el) => [el, ...el.querySelectorAll("*")]),
    ].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).length,
    theme: document.documentElement.getAttribute("data-theme"),
  })`)) as { failed: boolean; phase?: string; parts: number; theme: string };
  expect(drawn.failed, `story ${id} did not render`).toBe(false);
  expect(drawn.phase, `the play of ${id} failed`).not.toMatch(
    /errored|aborted/,
  );
  expect(drawn.parts, `story ${id} drew nothing`).toBeGreaterThan(0);
  expect(drawn.theme, `story ${id} lost Aurora's tokens`).toBe("aurora");
  await page.evaluate(`document.fonts.ready.then(() => {
    const style = document.createElement("style");
    style.setAttribute("data-kit-freeze", "");
    style.textContent = ${JSON.stringify(FREEZE)};
    document.head.appendChild(style);
  })`);
  await finishWebAnimations(page, true);
}

/** Every width of this project, in the open theme and then the other one. */
async function lintStory(page: Page, story: Entry): Promise<Seen[]> {
  const seen: Seen[] = [];
  const touch = test.info().project.name === "chromium-390";
  for (const [width, height] of widthsHere()) {
    await page.setViewportSize({ width, height });
    // A new width may start a movement of its own (a toast's stack).
    await finishWebAnimations(page, true);
    for (const theme of ["Light", "Dark"] as const) {
      await page.evaluate(
        `document.documentElement.classList.toggle("dark", ${theme === "Dark"});
         window.scrollTo(0, 0);
         new Promise((done) => setTimeout(() => requestAnimationFrame(() => done(null)), 60))`,
      );
      const found: GeometryFinding[] = await page.evaluate(lintGeometry, {
        touch,
      });
      for (const f of found) seen.push({ ...f, story: story.id, width, theme });
    }
  }
  return seen;
}

test.describe("Geometry of every story", { tag: "@geometry" }, () => {
  test("the built index contains stories at all", () => {
    expect(STORIES.length).toBeGreaterThan(0);
  });

  test("every entry of the list names a story and a width of this sweep", () => {
    const widths = Object.values(WIDTHS).flatMap((all) => all.map(([w]) => w));
    const lost = EXCUSES.filter(
      (e) =>
        !STORIES.some((s) =>
          e.story.endsWith("--*")
            ? s.id.startsWith(e.story.slice(0, -1))
            : s.id === e.story,
        ) || e.widths?.some((w) => !widths.includes(w)),
    );
    expect(lost.map((e) => `${e.story} ${e.widths ?? ""}`)).toEqual([]);
  });

  const pages = [...BY_TITLE].filter((_, i) => !REPORT_ONLY || i % 8 === 0);
  for (const [title, stories] of pages) {
    test(`${title} · geometry at every width`, async ({ page }) => {
      test.setTimeout(30_000 + stories.length * 30_000);
      const nav = new StoryNavigator(page);
      const seen: Seen[] = [];
      const broken: string[] = [];
      for (const story of stories) {
        try {
          const [first] = widthsHere();
          await page.setViewportSize({ width: first![0], height: first![1] });
          await nav.show(story.id, story.importPath, "Light", "fresh");
          await settled(page, story.id);
          seen.push(...(await lintStory(page, story)));
        } catch (error) {
          broken.push(`${story.id} did not finish: ${String(error)}`);
          nav.invalidate();
        }
      }
      if (DUMP) {
        mkdirSync(DUMP, { recursive: true });
        const name = `${stories[0]!.id.split("--")[0]}.${test.info().project.name}.json`;
        writeFileSync(join(DUMP, name), JSON.stringify(seen, null, 1));
      }
      const verdict = judgeGeometry({
        seen,
        excuses: EXCUSES,
        stories: broken.length ? [] : stories.map((s) => s.id),
        widths: widthsHere().map(([w]) => w),
      });
      const faults = verdict.faults.map(
        (f) =>
          `${f.story} [${f.rule}] ${GEOMETRY_RULES[f.rule]}\n    ${f.target}: ${f.detail} (${f.where})`,
      );
      const told = REPORT_ONLY ? [...faults, ...verdict.stale] : [];
      // One annotation per page: GitHub shows only the first few of a step.
      if (told.length)
        console.log(
          `::warning title=Geometry::${told.map((l) => l.replace(/\n\s*/g, " ")).join("%0A")}`,
        );
      // A story that never finished is no finding: that fails everywhere.
      const failures = [...broken, ...faults, ...verdict.stale].filter(
        (line) => !told.includes(line),
      );
      expect(failures, failures.join("\n")).toEqual([]);
    });
  }
});
