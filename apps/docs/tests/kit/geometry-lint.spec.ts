/**
 * The geometry lint over every story of the Handbook: six widths, both themes.
 *
 * The rules and what they mean are in _helpers/geometry-lint.ts. Phones and
 * tablets (390, 744, 1024) run in `chromium-390`, where the pointer is a finger,
 * and with them 320, a page at 400 % zoom; the others (1440, 3440) run in
 * `chromium`. A story is opened once per project and then
 * resized, and its theme is flipped on the open page: a width is a resize for
 * a person too, and loading every story twelve times would cost an hour.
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
 * GEOMETRY_DUMP=<dir> writes every finding, excused or not, as JSON, and beside
 * it `<page>.broken.txt` where a story did not finish: its findings are missing.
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
  tags?: string[];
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
    [1440, 900],
    [3440, 1440],
  ],
  "chromium-390": [
    [320, 640],
    [390, 844],
    [744, 1133],
    [1024, 1366],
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
async function settled(page: Page, { id, tags }: Entry): Promise<void> {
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
  // A play may end on an empty page: a chip whose own key removed it.
  if (!tags?.includes("play-fn"))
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

/** A story that stands still ends here and not with the time of its whole page. */
const STORY_MS = 75_000;
class Hung extends Error {}

/** `work`, or {@link Hung} with the step it stood at. */
async function inTime<T>(work: Promise<T>, step: () => string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Hung(`stood still for ${STORY_MS / 1000} s, ${step()}`)),
      STORY_MS,
    );
  });
  // What the abandoned half still throws is nobody's error any more.
  work.catch(() => undefined);
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Every width of this project, in the open theme and then the other one. */
async function lintStory(
  page: Page,
  story: Entry,
  say: (step: string) => void,
): Promise<Seen[]> {
  const seen: Seen[] = [];
  const touch = test.info().project.name === "chromium-390";
  for (const [width, height] of widthsHere()) {
    await page.setViewportSize({ width, height });
    // A new width may start a movement of its own (a toast's stack).
    await finishWebAnimations(page, true);
    for (const theme of ["Light", "Dark"] as const) {
      say(`at ${width} ${theme}`);
      await page.evaluate(
        `document.documentElement.classList.toggle("dark", ${theme === "Dark"});
         window.scrollTo(0, 0);
         new Promise((done) => {
           setTimeout(done, 1000);
           setTimeout(() => requestAnimationFrame(() => done(null)), 60);
         })`,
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
      test.setTimeout(30_000 + stories.length * 40_000 + 3 * STORY_MS);
      let open = page;
      let nav = new StoryNavigator(open);
      const seen: Seen[] = [];
      const broken: string[] = [];
      const measure = async (story: Entry, say: (step: string) => void) => {
        const [first] = widthsHere();
        await open.setViewportSize({ width: first![0], height: first![1] });
        await nav.show(story.id, story.importPath, "Light", "fresh");
        await settled(open, story);
        return lintStory(open, story, say);
      };
      for (const story of stories) {
        // A story that stands still is opened once more, on a page of its own:
        // a browser that lost its beat is no fault, a story that hangs twice is.
        for (const again of [false, true]) {
          let step = "while it opened";
          try {
            const found = measure(story, (now) => (step = now));
            seen.push(...(await inTime(found, () => step)));
            break;
          } catch (error) {
            const why = `${story.id} did not finish: ${String(error)}`;
            nav.invalidate();
            if (error instanceof Hung) {
              open = await page.context().newPage();
              // From a page of the site the navigator empties the storage that
              // the abandoned story left; from a blank one it does not.
              await open.goto("/index.json");
              nav = new StoryNavigator(open);
              if (!again) {
                console.log(`::warning title=Geometry::${why}; opened again`);
                continue;
              }
            }
            broken.push(why);
            break;
          }
        }
      }
      if (DUMP) {
        mkdirSync(DUMP, { recursive: true });
        const name = `${stories[0]!.id.split("--")[0]}.${test.info().project.name}.json`;
        writeFileSync(join(DUMP, name), JSON.stringify(seen, null, 1));
        if (broken.length)
          writeFileSync(
            join(DUMP, name.replace(/json$/, "broken.txt")),
            broken.join("\n"),
          );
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
