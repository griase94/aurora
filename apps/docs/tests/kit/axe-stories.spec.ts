/**
 * axe over every story of the built Kit-Handbuch, in Light AND Dark, with the
 * `color-contrast` rule ON.
 *
 * WHY THIS EXISTS BESIDE tests/e2e/phase-8-axe-a11y.spec.ts: that one scans
 * assembled app screens and DISABLES `color-contrast` (its header explains
 * why — it scans oklch/color-mix surfaces axe misreads in that environment).
 * This one scans a single isolated specimen on a flat ground, where axe's
 * computed-style path is reliable, so contrast is the rule it is here FOR.
 * The two are complementary, not redundant: app screens catch structure,
 * specimens catch colour.
 *
 * WHAT IT DOES NOT COVER, stated because it is easy to assume otherwise:
 * axe has no rule for focus-ring visibility and no rule for whether a
 * radiogroup answers arrow keys. Both are behavioural. A gap of that kind
 * belongs in `parameters.kit.keymap` with a `provenBy` story that proves it in
 * a `play()`, and on the Status board — never as an exemption here, where it
 * would sit forever without anything able to retire it.
 *
 * THE EXEMPTION CONTRACT. A story may declare `parameters.kit.knownIssues`
 * (the `KitKnownIssue` type in `apps/docs/src/lib/kit/kit-parameters.ts`). An entry with
 * an `axeRule` excuses that rule ONLY for the nodes inside `axeScope.target`,
 * and only on the stories and themes its scope names — every other node of
 * the same rule still blocks (`judge` below). It must carry `date` (ISO),
 * `where` (a file:line, issue or PR) and that target, and this spec fails the
 * story if it does not — an undated or unscoped exemption is a silent skip
 * wearing a comment.
 * Entries WITHOUT an `axeRule` are documentation for the page and the
 * Status board, and are ignored here: that optional field is what keeps a gap
 * axe cannot see (a keyboard map, a focus ring) from being laundered into a
 * permanent excuse in a file nothing can retire.
 *
 * A Don't specimen that breaks a rule on purpose is the one other carve-out,
 * and it is narrower: see `scanStory` below.
 *
 * AND THE PART THAT KEEPS IT HONEST: an exemption that excuses no node in
 * its scope, in EITHER theme, turns the component RED. Borrowed from
 * phase-8-axe-a11y.spec.ts, and the campaign proved why it is needed — the
 * brief's own list of "known gaps" still named GateLine's keyboard and
 * Pagination's focus ring months after both were fixed. A list nothing can
 * retire rots into a permanent excuse.
 *
 * DETERMINISM: reduced motion is emulated so a transition mid-flight cannot
 * change a measured colour between runs, and the run does not retry
 * (apps/docs/playwright.kit.config.ts) — a contrast ratio that differs on a second
 * attempt is a finding, not a flake.
 */

import { expect, test, type Page, type TestInfo } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";
import { KIT_MECHANICS } from "./_helpers/mechanics";
import {
  StoryNavigator,
  type OpenedBy,
  type StartingStorage,
  type StorageState,
} from "./_helpers/preview";
import { record, RECORDING } from "./_helpers/ab-ledger";
import { fileFailures } from "./_helpers/file-verdict";
import {
  finishWebAnimations,
  watchSettle,
  type Settle,
} from "./_helpers/settle";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
const SHOT_DIR = "test-results/kit/shots";

/**
 * The two theme globals, as `addon-themes` registers them in
 * apps/docs/.storybook/preview.ts (`themes: { Light: "", Dark: "dark" }`). Hard-coded on
 * purpose, and then MEASURED below: if the global is ever renamed, the
 * `dark`-class assertion goes red instead of the Dark half silently scanning
 * the Light colours twice. Two things that must differ are compared, not merely
 * recorded side by side.
 */
const THEMES = [
  { global: "Light", label: "Light", expectDarkClass: false },
  { global: "Dark", label: "Dark", expectDarkClass: true },
] as const;

/**
 * The scan covers the WHOLE DOCUMENT, not `#storybook-root`.
 *
 * bits-ui portals overlay content to `document.body`, outside Storybook's
 * canvas element (measured). A scan scoped to the story root would
 * therefore have reported every dialog, popover, sheet and dropdown as clean
 * while never looking at a single node of it — the largest blind spot this
 * suite could have had, and invisible, because the trigger inside the root
 * still renders and still passes.
 *
 * The price of the wider scope is three page-structure rules that fire on every
 * story, because a specimen in an iframe is not a page. Exactly three, derived
 * by running both scopes over every story in both themes and diffing the rule
 * ids — 34 stories hit the first two, 26 the third, and NOTHING else appeared
 * that the scoped run did not already find. They are disabled by id rather than
 * by narrowing the scope, so a real finding anywhere in the document still
 * reaches us.
 */
const PAGE_SCOPE_RULES = [
  "landmark-one-main",
  "page-has-heading-one",
  "region",
] as const;

/**
 * Elements the STORY put on `document.body`, excluding Storybook's own
 * furniture. Measured on a real build; every one of these is chrome the preview
 * creates for itself, not specimen content.
 */
const STORYBOOK_BODY_CHROME = [
  "storybook-root",
  "storybook-docs",
  "storybook-highlights-root",
  "storybook-a11y-vision-filters",
];

/** Browser-side expression counting portaled specimen nodes. Kept as a string
 * because `page.evaluate(fn)` is unreliable under this repo's TS transform. */
const portaledIn = (
  doc: string,
): string => `[...${doc}.body.children].filter((el) => {
  if (${JSON.stringify(STORYBOOK_BODY_CHROME)}.includes(el.id)) return false;
  if (el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.tagName === "LINK") return false;
  if (typeof el.className === "string" && el.className.startsWith("sb-")) return false;
  return true;
}).length`;
const PORTALED_FN = portaledIn("document");
/**
 * Whether an overlay's open surface sits inside an OverlayFrame in the story
 * root: a framed specimen hands bits-ui a portal target inside its own frame
 * (`data-overlay-frame`), so nothing reaches `document.body` while the dialog
 * is open on screen. Anchored on the frame, so an inline listbox or menu
 * elsewhere in a story never counts as an open overlay.
 */
const FRAMED_OPEN_FN = `!!document.querySelector('#storybook-root [data-overlay-frame] :is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"])')`;

type StoryEntry = {
  id: string;
  title: string;
  name: string;
  type: string;
  importPath: string;
};

/** The slice of axe's result this spec reads. */
type AxeViolation = {
  id: string;
  impact?: string | null;
  help: string;
  helpUrl: string;
  nodes: Array<{ target: unknown[]; failureSummary?: string }>;
};
type AxeResults = { violations: AxeViolation[] };

/** `KitKnownIssue` as far as this spec needs it, validated at runtime. */
type KnownIssue = {
  axeRule?: unknown;
  axeScope?: { target?: unknown; stories?: unknown; themes?: unknown };
  kind?: unknown;
  what?: unknown;
  date?: unknown;
  where?: unknown;
};

/** A well-formed exemption, as the judge below uses it. */
type Exemption = {
  index: number;
  rule: string;
  target: string;
  stories: string[] | null;
  themes: string[] | null;
};

function exemptions(issues: KnownIssue[]): Exemption[] {
  return issues.flatMap((issue, index) =>
    typeof issue.axeRule === "string" &&
    typeof issue.axeScope?.target === "string"
      ? [
          {
            index,
            rule: issue.axeRule,
            target: issue.axeScope.target,
            stories: Array.isArray(issue.axeScope.stories)
              ? (issue.axeScope.stories as string[])
              : null,
            themes: Array.isArray(issue.axeScope.themes)
              ? (issue.axeScope.themes as string[])
              : null,
          },
        ]
      : [],
  );
}

function readIndex(): StoryEntry[] {
  const file = resolve(STATIC_DIR, "index.json");
  const raw = JSON.parse(readFileSync(file, "utf8")) as {
    entries: Record<string, StoryEntry>;
  };
  return Object.values(raw.entries).filter((e) => e.type === "story");
}

const STORIES = readIndex();

/** Every story of a component (its title), in index order. */
const BY_TITLE = new Map<string, StoryEntry[]>();
for (const story of STORIES) {
  BY_TITLE.set(story.title, [...(BY_TITLE.get(story.title) ?? []), story]);
}

/**
 * The 390 project (apps/docs/playwright.kit.config.ts). The same scan at phone
 * width finds what only a narrow viewport shows: a region that starts to
 * scroll, a control that wraps under another. Its findings are not
 * `parameters.kit.knownIssues` (those belong to the component pages and are
 * judged at desktop width), so they live in apps/docs/tests/kit/axe-390-known.json,
 * a list that can only shrink: an entry whose rule no longer fires on its
 * story, in either theme, fails with "remove this entry". Each entry names the
 * lane that owns the fix.
 */
type Known390 = {
  story: string;
  rule: string;
  owner: string;
  date: string;
  note: string;
  /** The project the finding shows in; omitted: chromium-390 only. */
  project?: "chromium" | "chromium-390";
};
const KNOWN_390: Known390[] = JSON.parse(
  readFileSync(new URL("./axe-390-known.json", import.meta.url), "utf8"),
) as Known390[];
const is390 = () => test.info().project.name === "chromium-390";

/**
 * How a story is reached under KIT_MECHANICS: the per-file navigator, the
 * story's stories file, and the storage its pass starts from (preview.ts).
 */
type Via = {
  nav: StoryNavigator;
  importPath: string;
  storage: StartingStorage;
};

/**
 * Open a story and refuse to continue unless it actually rendered.
 *
 * Storybook answers a broken or missing story with an error overlay and an
 * EMPTY `#storybook-root`, and axe over an empty root reports zero violations
 * — a green that means "nothing was measured". The signal is the class on
 * `<body>`, not the presence of `#error-message`: that element exists in every
 * preview document and is merely empty when all is well.
 *
 * With `via` (KIT_MECHANICS) the story is switched to in the current preview
 * document where preview.ts judges that safe; every guard below then runs
 * exactly as after a load. A switched story that fails a guard is opened once
 * more with a fresh load before anything is concluded, so a switch can cost
 * time but never a verdict.
 */
async function openStory(
  page: Page,
  id: string,
  themeGlobal: KitThemeGlobal,
  expectDark: boolean,
  via?: Via,
): Promise<boolean> {
  if (!via) return openStoryOnce(page, id, themeGlobal, expectDark);
  const by = await via.nav.show(id, via.importPath, themeGlobal, via.storage);
  if (by !== "channel") {
    return openStoryOnce(page, id, themeGlobal, expectDark, by);
  }
  try {
    return await openStoryOnce(page, id, themeGlobal, expectDark, by);
  } catch (error) {
    await via.nav.reload(
      id,
      via.importPath,
      themeGlobal,
      via.storage,
      `a guard failed after the switch: ${String(error).slice(0, 200)}`,
    );
    return openStoryOnce(page, id, themeGlobal, expectDark, "fallback");
  }
}

async function openStoryOnce(
  page: Page,
  id: string,
  themeGlobal: KitThemeGlobal,
  expectDark: boolean,
  openedBy?: OpenedBy,
): Promise<boolean> {
  if (openedBy === undefined) {
    if (RECORDING) await watchSettle(page);
    await page.goto(storyUrl(id, themeGlobal), { waitUntil: "load" });
  }
  // Portaled content counts here too, for the reason given at the assertion
  // below: a story that shows ONLY an open overlay (Patterns/Confirm renders
  // just an open ConfirmDialog) keeps `#storybook-root` empty for good, and
  // waiting for root children alone timed it out on every run.
  await page.waitForFunction(
    `(() => {
      const root = document.querySelector("#storybook-root");
      const failed = document.body.classList.contains("sb-show-errordisplay");
      return failed || (root && root.childElementCount > 0) || ${PORTALED_FN} > 0;
    })()`,
    undefined,
    { timeout: 20_000 },
  );

  // A story that PINS its theme (`globals={{ theme: "Dark" }}`, the "Nacht"
  // specimens) renders that theme whatever the URL asks for, so the other
  // pass would scan the same colours twice. Measured 21.10.2026: the Light
  // pass of such a story only passed while the decorator lost a race. The
  // caller skips the pass; the pinned theme's own pass still scans it.
  const pinned = (await page.evaluate(
    `window.__STORYBOOK_PREVIEW__?.currentRender?.story?.storyGlobals?.theme ?? null`,
  )) as string | null;
  if (pinned !== null && pinned !== themeGlobal) return false;

  // WAIT for the theme, never sample it. Measured on 2026-09-15: the
  // `withThemeByClassName` decorator puts `.dark` on <html> only AFTER the
  // first render, so reading the class the moment `#storybook-root` gains
  // children returns "" for BOTH themes. A spec that sampled instead of
  // waiting would have scanned the Dark pass in Light colours and printed
  // "Dark: no violations" — a green that measured the wrong thing twice.
  await page
    .waitForFunction(
      `document.documentElement.classList.contains("dark") === ${expectDark}`,
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => {
      throw new Error(
        `theme global "${themeGlobal}" never produced ${expectDark ? "a dark" : "a light"} <html> for ${id}. ` +
          `Either the addon-themes names in apps/docs/.storybook/preview.ts changed (they were { Light: "", Dark: "dark" }), ` +
          `or the decorator stopped writing the class. Both would make this spec scan one theme twice.`,
      );
    });

  const render = (await page.evaluate(`(() => {
    const root = document.querySelector("#storybook-root");
    return {
      failed: document.body.classList.contains("sb-show-errordisplay"),
      message: ((document.querySelector("#error-message") || {}).textContent || "").trim().slice(0, 300),
      children: root ? root.childElementCount : 0,
      portaled: ${PORTALED_FN},
      dataTheme: document.documentElement.getAttribute("data-theme"),
    };
  })()`)) as {
    failed: boolean;
    message: string;
    children: number;
    portaled: number;
    dataTheme: string | null;
  };

  expect(
    render.failed,
    `story ${id} did not render (${themeGlobal}): ${render.message}`,
  ).toBe(false);
  // Portaled content counts as rendered. A bits-ui overlay lives on
  // `document.body`, so a story that shows ONLY an open overlay has an empty
  // root and is perfectly healthy; insisting on root children would have turned
  // exactly the stories this scope change exists for into false reds.
  expect(
    render.children + render.portaled,
    `story ${id} rendered nothing at all (${themeGlobal}) — neither in #storybook-root nor portaled onto the body. axe over an empty document reports a green that measured nothing.`,
  ).toBeGreaterThan(0);
  expect(
    render.dataTheme,
    `story ${id}: <html> lost data-theme="aurora" — every Aurora token lives under that attribute, so the specimen is unstyled and any contrast number from it is meaningless`,
  ).toBe("aurora");

  await page.evaluate(`document.fonts.ready`);

  // FREEZE every transition and animation before anything is measured.
  // `reducedMotion: "reduce"` only disables the `motion-safe:` branches; the
  // base class chain of `button.svelte` transitions `opacity` unconditionally,
  // and axe sampling mid-fade reported a disabled button at 2.94:1 on one run
  // and nothing at all on the next (measured 2026-09-15). An intermediate
  // colour is not a state the component ever rests in, so a finding about it
  // is noise and its absence is luck. Freezing makes both runs agree.
  if (openedBy === undefined) {
    await page.addStyleTag({ content: FREEZE_CSS });
  } else {
    // The same rule, marked so the navigator removes it before the next
    // story renders in this document (a fresh load never had it then).
    await page.evaluate(`(() => {
      const style = document.createElement("style");
      style.setAttribute("data-kit-freeze", "");
      style.textContent = ${JSON.stringify(FREEZE_CSS)};
      document.head.appendChild(style);
    })()`);
  }

  await settleStageFrames(page, expectDark);
  return true;
}

/** Whole apps side by side (LookCompare), loaded lazily: neither awaited nor
 * scanned here, because the single story each frame shows is scanned itself. */
const COMPARED_FRAME = "[data-look] iframe";

/** The Stage's specimen frames, by the URL frame.ts builds — not every iframe:
 * a PDF preview's frame is no story and has no theme to wait for. */
const STAGE_FRAME = `iframe[src^="iframe.html?"]:not(${COMPARED_FRAME})`;

const FREEZE_CSS =
  "*,*::before,*::after{transition:none !important;animation:none !important;}";

/**
 * Wait for the Stage's specimen frames, then freeze them too.
 *
 * Every Overview story renders a Stage, and a Stage renders the specimen in
 * same-origin iframes (apps/docs/src/lib/kit/handbuch/frame.ts). axe walks into those
 * frames, but everything above only waited for and froze the TOP document. In
 * Dark that measured colours no theme has: the Stage opens a Light frame,
 * swaps its src once the toolbar's `.dark` lands, and the new frame then
 * transitions from the light ground to the dark one — axe sampled a FilterChips
 * count at 1.58:1 and TogglePill at 2.68:1, greys halfway between the two
 * themes, on a different handful of Overview stories each run (measured 30.09
 * and 06.10, all Dark, all inside `iframe`). An intermediate colour is not a
 * state the component rests in, so the frames get the same treatment as the
 * page: wait until each one shows the theme its own URL asks for, then stop
 * its motion.
 */
async function settleStageFrames(
  page: Page,
  expectDark: boolean,
): Promise<void> {
  const outer = expectDark ? "Dark" : "Light";
  await page
    .waitForFunction(
      `(() => {
        const frames = [...document.querySelectorAll(${JSON.stringify(STAGE_FRAME)})];
        if (frames.length === 0) return true;
        // The theme entry of the frame's globals ("theme:Dark;a11y.manual:!true").
        const themeOf = (f) =>
          ((new URL(f.src, location.href).searchParams.get("globals") || "").match(/(?:^|;)(theme:[^;]+)/) || [])[1] || "";
        const settled = frames.every((f) => {
          const doc = f.contentDocument;
          if (!doc || doc.readyState !== "complete") return false;
          const root = doc.querySelector("#storybook-root");
          // A specimen that is an open overlay lives on the frame's body, not in
          // its root (Composites/Dialog, Patterns/Confirm).
          const rendered = (!!root && root.childElementCount > 0) || ${portaledIn("doc")} > 0;
          return doc.documentElement.classList.contains("dark") === /theme:Dark/.test(themeOf(f)) &&
            rendered;
        });
        // A Stage that follows the toolbar shows the outer theme in at least
        // one frame ("Both" shows one of each). Until it does, the src swap is
        // still pending and the frames above are the ones about to be replaced.
        return settled && frames.some((f) => themeOf(f) === "theme:${outer}");
      })()`,
      undefined,
      { timeout: 15_000 },
    )
    .catch(() => {
      throw new Error(
        `a Stage frame never settled on its theme (${outer} page) — axe would have measured a frame mid-load or mid-transition`,
      );
    });
  await page.evaluate(`Promise.all([...document.querySelectorAll(${JSON.stringify(STAGE_FRAME)})].map((f) => {
    const doc = f.contentDocument;
    if (!doc) return null;
    const style = doc.createElement("style");
    style.textContent = ${JSON.stringify(FREEZE_CSS)};
    doc.head.appendChild(style);
    return doc.fonts.ready.then(() => null);
  }))`);
}

/** Read this story's own `parameters.kit.knownIssues` out of the preview. */
async function readKnownIssues(page: Page, id: string): Promise<KnownIssue[]> {
  const raw = (await page.evaluate(`(async () => {
    const preview = window.__STORYBOOK_PREVIEW__;
    if (!preview || !preview.storyStore) return { ok: false, reason: "no __STORYBOOK_PREVIEW__.storyStore" };
    try {
      const story = await preview.storyStore.loadStory({ storyId: ${JSON.stringify(id)} });
      const kit = (story.parameters || {}).kit || {};
      return { ok: true, issues: kit.knownIssues || [] };
    } catch (e) {
      return { ok: false, reason: String((e && e.message) || e) };
    }
  })()`)) as { ok: boolean; reason?: string; issues?: KnownIssue[] };

  expect(
    raw.ok,
    `could not read parameters.kit for ${id}: ${raw.reason ?? "unknown"} — without it every exemption would silently become "no exemptions", which fails CLOSED here but would hide a real declaration`,
  ).toBe(true);
  return raw.issues ?? [];
}

/**
 * Run our scan once the preview's OTHER axe has let go of the shared global.
 *
 * `@storybook/addon-a11y` bundles its own axe-core and runs it on every story
 * render. It and `@axe-core/playwright` both reach `window.axe`, and a scan
 * begun while the addon's is in flight dies with "Axe is already running" —
 * under four workers that hit three of seven stories per run, a different three
 * each time (measured 2026-09-15). Neither lever closes it: deleting
 * `window.axe` loses, because the addon re-assigns it when its own run starts;
 * `globals=a11y.manual:true` in the URL reaches the store as the STRING "true"
 * and the addon runs anyway (both measured). The boolean form `!true` does
 * reach it (app#586): `storyUrl` opens every story and frameUrl every Stage frame
 * in manual mode, so the addon no longer scans under this spec. A Stage's own
 * footer readout still runs axe inside its first frame (`runAxeHere` in
 * apps/docs/src/lib/kit/handbuch/frame.ts), and our scan walks into that frame.
 *
 * So the wait is explicit. Note what is NOT being retried: the MEASUREMENT runs
 * exactly once and its result is final. Only acquiring a lock on a global this
 * process does not own is attempted more than once, which is why a non-matching
 * error is rethrown immediately instead of being swallowed by a blanket catch.
 */
async function scanWhenAxeIsFree(
  page: Page,
  configure: (builder: AxeBuilder) => AxeBuilder = (b) => b,
): Promise<AxeResults> {
  const ATTEMPTS = 12;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return (await configure(
        new AxeBuilder({ page })
          .disableRules([...PAGE_SCOPE_RULES])
          .exclude(COMPARED_FRAME),
      ).analyze()) as AxeResults;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/Axe is already running/.test(message) || attempt === ATTEMPTS) {
        throw error;
      }
      await page.waitForTimeout(200);
    }
  }
  throw new Error("unreachable");
}

/**
 * The attribute the DoDont block puts on a Don't specimen that breaks an axe
 * rule ON PURPOSE (apps/docs/src/lib/kit/handbuch/DoDont.svelte, prop `badBreaks`).
 */
const DONT_BREAKS = "data-kit-dont-breaks";

/**
 * Scan a story, keeping a deliberate mistake out of the verdict — and only that.
 *
 * Some Don'ts exist to SHOW a contrast failure: DocSheet's Don't writes theme
 * ink on the always-white paper, readable in Light and gone in Dark, and that
 * vanishing line is the lesson. Scanned like everything else it is a finding
 * nobody can fix without deleting the lesson. So a Don't that names the rule it
 * breaks (`badBreaks`) is scanned on its own: that rule MUST still fire there
 * in one theme at least (a Don't that no longer breaks it teaches nothing and
 * the declaration has to go, same as a stale exemption), and every OTHER rule
 * still counts. The rest of the story is scanned with the Don't excluded, so
 * nothing outside it is excused. Whether the rule fired is reported here and
 * judged by the caller, across BOTH themes.
 */
type StoryScan = {
  violations: AxeViolation[];
  dontProblems: string[];
  dontDeclared: string[];
  dontFired: string[];
  /** What the settle step saw (finishWebAnimations), for the ledger. */
  settle: Settle;
};

async function scanStory(page: Page, onNeed = false): Promise<StoryScan> {
  const first = await scanStoryOnce(page, onNeed);
  // A smart field's line fades its text in and out on script timers (a
  // refusal reason goes back to the hint after a few seconds). A contrast
  // finding on that text is final only if it survives the line going quiet,
  // so it gets one more look after a pause; any other finding stands at once.
  const onLine = (v: AxeViolation) =>
    v.nodes.some((n) => JSON.stringify(n.target).includes(".smart-line-text"));
  if (!first.violations.some(onLine)) return first;
  await page.waitForTimeout(1_500);
  return scanStoryOnce(page, onNeed);
}

async function scanStoryOnce(page: Page, onNeed: boolean): Promise<StoryScan> {
  const settle = await finishWebAnimations(page, onNeed);
  const declared = [
    ...new Set(
      (await page.evaluate(
        `[...document.querySelectorAll("[${DONT_BREAKS}]")].map((el) => el.getAttribute("${DONT_BREAKS}") || "")`,
      )) as string[],
    ),
  ];
  if (declared.length === 0) {
    const all = await scanWhenAxeIsFree(page);
    return {
      violations: all.violations,
      dontProblems: [],
      dontDeclared: [],
      dontFired: [],
      settle,
    };
  }

  const outside = await scanWhenAxeIsFree(page, (b) =>
    b.exclude(`[${DONT_BREAKS}]`),
  );
  const dontProblems: string[] = [];
  const dontFired: string[] = [];
  for (const rule of declared) {
    const inside = await scanWhenAxeIsFree(page, (b) =>
      b.include(`[${DONT_BREAKS}="${rule}"]`),
    );
    if (inside.violations.some((v) => v.id === rule)) dontFired.push(rule);
    const other = inside.violations.filter((v) => v.id !== rule);
    if (other.length > 0) {
      dontProblems.push(
        `inside the Don't specimen:\n${formatViolations(other)}`,
      );
    }
  }
  return {
    violations: outside.violations,
    dontProblems,
    dontDeclared: declared,
    dontFired,
    settle,
  };
}

/**
 * Which axe nodes match a selector, the node or one of its ancestors. A node's
 * target is a selector path: one entry per document, so a node inside a Stage
 * frame reads ["iframe", "<selector inside it>"].
 */
async function nodesMatching(
  page: Page,
  targets: unknown[][],
  selector: string,
): Promise<boolean[]> {
  const fn = `(([targets, selector]) => targets.map((path) => {
    let doc = document;
    let el = null;
    for (let i = 0; i < path.length; i += 1) {
      if (typeof path[i] !== "string" || !doc) return false;
      el = doc.querySelector(path[i]);
      if (!el) return false;
      if (i < path.length - 1) doc = el.contentDocument;
    }
    return !!(el && el.closest(selector));
  }))`;
  return (await page.evaluate(
    `${fn}(${JSON.stringify([targets, selector])})`,
  )) as boolean[];
}

/**
 * Split a scan into what blocks and what a scoped exemption excuses.
 *
 * An exemption applies to its rule, on its stories, in its themes, and there
 * only to the NODES inside its target. Everything else of the same rule on
 * the same page still blocks — which is the whole difference to the rule-id
 * set this replaced (review of app#437): one tint variant used to switch contrast
 * off for all sixteen Button stories in both themes.
 */
async function judge(
  page: Page,
  story: StoryEntry,
  theme: string,
  issues: KnownIssue[],
  violations: AxeViolation[],
): Promise<{ blocking: AxeViolation[]; excusedBy: Set<number> }> {
  const applicable = exemptions(issues).filter(
    (e) =>
      (e.stories === null || e.stories.includes(story.name)) &&
      (e.themes === null || e.themes.includes(theme)),
  );
  const blocking: AxeViolation[] = [];
  const excusedBy = new Set<number>();
  for (const v of violations) {
    let left = v.nodes;
    for (const e of applicable.filter((x) => x.rule === v.id)) {
      if (left.length === 0) break;
      const hit = await nodesMatching(
        page,
        left.map((n) => n.target),
        e.target,
      );
      if (hit.some(Boolean)) excusedBy.add(e.index);
      left = left.filter((_, i) => !hit[i]);
    }
    if (left.length > 0) blocking.push({ ...v, nodes: left });
  }
  return { blocking, excusedBy };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * An exemption is only an exemption if it says when it was granted and points
 * at the evidence. Anything less is a silent skip.
 */
function assertWellFormed(
  id: string,
  issues: KnownIssue[],
  names: string[],
): void {
  const broken: string[] = [];
  for (const [i, issue] of issues.entries()) {
    const where = `${id} knownIssues[${i}]`;
    if (typeof issue.what !== "string" || issue.what.trim() === "") {
      broken.push(`${where}: missing \`what\``);
    }
    if (typeof issue.date !== "string" || !ISO_DATE.test(issue.date)) {
      broken.push(`${where}: \`date\` must be an ISO date (YYYY-MM-DD)`);
    }
    if (typeof issue.where !== "string" || issue.where.trim() === "") {
      broken.push(`${where}: \`where\` must point at a file:line, issue or PR`);
    }
    if (
      issue.kind !== undefined &&
      issue.kind !== "gap" &&
      issue.kind !== "note"
    ) {
      broken.push(`${where}: \`kind\` is "gap" or "note"`);
    }
    if (issue.axeRule === undefined) continue; // documentation-only entry
    if (issue.kind === "note") {
      broken.push(
        `${where}: a note excuses nothing — drop \`axeRule\` or make it a gap`,
      );
    }
    if (typeof issue.axeRule !== "string" || issue.axeRule.trim() === "") {
      broken.push(`${where}: \`axeRule\` must be an axe rule id`);
    }
    // The scope is what keeps an exemption from being a blanket silence: the
    // entry sits on the META, so an unscoped rule id reached every story.
    const scope = issue.axeScope;
    if (typeof scope?.target !== "string" || scope.target.trim() === "") {
      broken.push(
        `${where}: \`axeRule\` needs \`axeScope.target\`, the selector of the faulty part — an unscoped rule turns the rule off for every story of the component`,
      );
    }
    if (
      scope?.stories !== undefined &&
      (!Array.isArray(scope.stories) ||
        scope.stories.some((n) => !names.includes(String(n))))
    ) {
      broken.push(
        `${where}: \`axeScope.stories\` names a story this page does not have (it has: ${names.join(", ")})`,
      );
    }
    if (
      scope?.themes !== undefined &&
      (!Array.isArray(scope.themes) ||
        scope.themes.some((t) => t !== "Light" && t !== "Dark"))
    ) {
      broken.push(`${where}: \`axeScope.themes\` holds "Light" and/or "Dark"`);
    }
  }
  expect(broken, `malformed knownIssues:\n${broken.join("\n")}`).toEqual([]);
}

function formatViolations(violations: AxeViolation[]): string {
  return violations
    .map((v) => {
      const nodes = v.nodes
        .slice(0, 4)
        .map(
          (n) =>
            `      ${JSON.stringify(n.target)}\n      ${(n.failureSummary ?? "").split("\n").slice(1).join(" ")}`,
        )
        .join("\n");
      return `  [${v.impact ?? "n/a"}] ${v.id} — ${v.help}\n    ${v.helpUrl}\n${nodes}`;
    })
    .join("\n");
}

/**
 * What one story collects over its passes (Light, Dark) before its verdict:
 * the blocking findings, the Don't rules declared and seen firing, and the
 * 390 list's entries with the rules they were seen excusing.
 */
type Verdict = {
  blocking: string[];
  dontDeclared: Set<string>;
  dontFired: Set<string>;
  known390: Known390[];
  fired390: Set<string>;
};

function openVerdict(story: StoryEntry): Verdict {
  const project = test.info().project.name;
  return {
    blocking: [],
    // A Don't breaks its rule in at least one theme, not necessarily both:
    // DocSheet's theme ink only vanishes in Dark. Judged after both passes.
    dontDeclared: new Set(),
    dontFired: new Set(),
    known390: KNOWN_390.filter(
      (k) => k.story === story.id && (k.project ?? "chromium-390") === project,
    ),
    fired390: new Set(),
  };
}

/**
 * One theme's scan of an opened story: read and check its declarations,
 * scan, judge, and add what blocks to the story's verdict. Returns the
 * exemptions it saw excusing a node (for the stale check) and the issues.
 */
async function scanPass(
  page: Page,
  story: StoryEntry,
  theme: (typeof THEMES)[number],
  verdict: Verdict,
  onNeed: boolean,
): Promise<{ excusedBy: Set<number>; issues: KnownIssue[] }> {
  const project = test.info().project.name;
  const declared = await readKnownIssues(page, story.id);
  assertWellFormed(
    story.id,
    declared,
    (BY_TITLE.get(story.title) ?? []).map((s) => s.name),
  );

  const results = await scanStory(page, onNeed);

  const { blocking: judged, excusedBy } = await judge(
    page,
    story,
    theme.label,
    declared,
    results.violations,
  );
  const unexempt = judged.filter((v) => {
    if (!verdict.known390.some((k) => k.rule === v.id)) return true;
    verdict.fired390.add(v.id);
    return false;
  });
  if (unexempt.length > 0) {
    verdict.blocking.push(`${theme.label}:\n${formatViolations(unexempt)}`);
  }
  for (const problem of results.dontProblems) {
    verdict.blocking.push(`${theme.label}: ${problem}`);
  }
  for (const rule of results.dontDeclared) verdict.dontDeclared.add(rule);
  for (const rule of results.dontFired) verdict.dontFired.add(rule);

  // The G3 ledger (ab-ledger.ts): what this pass saw, rule by rule.
  record({
    kind: "story-scanned",
    project,
    id: story.id,
    pass: theme.label,
    rule: "",
    value: results.violations.map((v) => v.id).sort(),
  });
  for (const v of results.violations) {
    const left = judged.find((j) => j.id === v.id);
    record({
      kind: "story-axe",
      project,
      id: story.id,
      pass: theme.label,
      rule: v.id,
      value: {
        nodes: v.nodes.length,
        judged: left ? left.nodes.length : 0,
        known390: verdict.known390.some((k) => k.rule === v.id),
      },
      info: v.nodes.map((n) => n.target),
    });
  }
  for (const rule of results.dontDeclared) {
    record({
      kind: "story-dont",
      project,
      id: story.id,
      pass: theme.label,
      rule,
      value: {
        fired: results.dontFired.includes(rule),
        problems: results.dontProblems.length,
      },
    });
  }
  record({
    kind: "settle",
    project,
    id: story.id,
    pass: theme.label,
    rule: "",
    value: results.settle,
  });
  return { excusedBy, issues: declared };
}

/** A pass the story's pinned theme skipped, so both arms account for it. */
function recordSkipped(story: StoryEntry, theme: string): void {
  record({
    kind: "story-skipped",
    project: test.info().project.name,
    id: story.id,
    pass: theme,
    rule: "",
    value: "pinned theme",
  });
}

/** The story's verdict after every pass: what blocks it, in order. */
function closeVerdict(story: StoryEntry, verdict: Verdict): string[] {
  const project = test.info().project.name;
  const blocking = [...verdict.blocking];
  for (const k of verdict.known390) {
    if (!verdict.fired390.has(k.rule)) {
      blocking.push(
        `apps/docs/tests/kit/axe-390-known.json lists "${k.rule}" for ${story.id} (${project}), but it no longer fires in either theme — remove the entry (the list only shrinks)`,
      );
    }
  }
  for (const rule of verdict.dontDeclared) {
    if (!verdict.dontFired.has(rule)) {
      blocking.push(
        `the Don't specimen declares badBreaks="${rule}" but axe finds no ${rule} in it in either theme — it no longer shows the mistake; fix the specimen or drop the declaration`,
      );
    }
  }
  record({
    kind: "story-verdict",
    project,
    id: story.id,
    pass: "",
    rule: "",
    value: blocking.length === 0 ? "green" : "red",
  });
  return blocking;
}

/** The exemptions of a component that excused nothing anywhere. */
function staleExemptions(
  title: string,
  declared: Exemption[],
  fired: Set<number>,
): string[] {
  const stale = declared.filter((e) => !fired.has(e.index));
  for (const e of declared) {
    record({
      kind: "stale-exemption",
      project: test.info().project.name,
      id: title,
      pass: "",
      rule: String(e.index),
      value: fired.has(e.index) ? "fires" : "stale",
    });
  }
  return stale.map(
    (e) =>
      `${title}: knownIssues[${e.index}] exempts "${e.rule}" on ${e.target}, but nothing there produces it in its scope — the gap is fixed (or the selector moved); update the entry`,
  );
}

// A viewport PNG of every story in both themes, for a human browsing the
// run. Nothing in CI or in the repo reads them, and on a full run they are
// thousands of files per lane, so they are opt-in: KIT_SHOTS=1.
const SHOTS = process.env["KIT_SHOTS"] === "1";

async function shoot(
  page: Page,
  info: TestInfo,
  id: string,
  themeLabel: string,
): Promise<void> {
  if (!SHOTS) return;
  const suffix =
    info.project.name === "chromium" ? "" : `--${info.project.name}`;
  const file = join(
    SHOT_DIR,
    `${id}--${themeLabel.toLowerCase()}${suffix}.png`,
  );
  mkdirSync(dirname(file), { recursive: true });
  // The VIEWPORT, not the story root: an overlay portaled onto the body sits
  // outside `#storybook-root`, and an element screenshot would hand back a
  // picture of the trigger while the thing under test was off-frame.
  await page.screenshot({ path: file }).catch((e: unknown) => {
    info.annotations.push({
      type: "no-screenshot",
      description: `${id} @${themeLabel}: ${String(e)}`,
    });
  });
}

test.describe("Kit-Handbuch — axe over every story, Light and Dark", () => {
  test("the built index contains stories at all", () => {
    // The whole suite is generated from index.json. An empty or malformed index
    // would produce zero tests and a green run — the one failure mode a
    // generated suite cannot report on itself.
    expect(
      STORIES.length,
      `${STATIC_DIR}/index.json declares no stories — did \`pnpm kit:build\` run?`,
    ).toBeGreaterThan(0);
  });

  /**
   * An overlay family must have at least one story that renders it OPEN.
   *
   * bits-ui portals its content onto `document.body`. The corollary: a story
   * whose overlay is closed by default shows axe an empty frame, and empty
   * frames pass. A whole Dialog family
   * could therefore be green without a single line of its content ever having
   * been examined.
   *
   * The signal for "this is an overlay family" is a `PartTree` story, which the
   * brief requires of every bits-ui family. That needs no new field in
   * `parameters.kit` and it activates on its own the moment L2 and L3 land
   * those pages.
   *
   * It announces when it is inert rather than passing quietly — a check that
   * silently applies to nothing is the failure mode this whole file argues
   * against.
   */
  test("every bits-ui family shows its overlay open in at least one story", async ({
    page,
  }, info) => {
    const families = [
      ...new Set(
        STORIES.filter((s) => /part[- ]?tree/i.test(s.name)).map(
          (s) => s.title,
        ),
      ),
    ];

    if (families.length === 0) {
      info.annotations.push({
        type: "inert",
        description:
          "No PartTree story exists in this build, so no bits-ui family is identifiable yet. This check applies to nothing and says so instead of passing quietly.",
      });
      return;
    }

    const closed: string[] = [];
    for (const title of families) {
      const inFamily = STORIES.filter((s) => s.title === title);
      let anyOpen = false;
      for (const story of inFamily) {
        await openStory(
          page,
          story.id,
          THEMES[0].global,
          THEMES[0].expectDarkClass,
        );
        const portaled = (await page.evaluate(PORTALED_FN)) as number;
        // A framed specimen (OverlayFrame) portals its open surface into a
        // frame inside the story, where axe reads it like any other markup.
        const framed = (await page.evaluate(FRAMED_OPEN_FN)) as boolean;
        if (portaled > 0 || framed) {
          anyOpen = true;
          break;
        }
      }
      if (!anyOpen) closed.push(title);
    }

    expect(
      closed,
      `these families have a PartTree story but no story that renders their overlay open, portaled or framed — it is closed in every specimen, so axe examined none of it:\n  ${closed.join("\n  ")}`,
    ).toEqual([]);
  });

  /**
   * Stale-exemption check, per COMPONENT rather than per story.
   *
   * A rule listed in `parameters.kit.knownIssues` must actually produce a
   * violation somewhere in its component — in some story, in some theme. If it
   * produces none anywhere, the gap is fixed and the exemption has to go, which
   * is the whole reason this file distrusts exemption lists: the campaign began
   * with two "known gaps" that had been repaired months earlier and were still
   * being carried.
   *
   * Per component, not per story, because `parameters.kit` is declared on the
   * META and therefore reaches every story of that component. The Button's
   * `destructive` gap shows in exactly one of its sixteen stories; judging each
   * story separately called the other fifteen stale and reddened them all.
   */

  // One test per component rather than one for the whole site: the single
  // test walked every story of every exempting component in sequence and hit
  // the 30 s test timeout before it reached a verdict (06.10, ten components
  // exempt a rule). Split, the workers share it, and a component with sixteen
  // stories gets the time thirty-two scans take.
  //
  // Under KIT_MECHANICS the per-file test below judges staleness from the
  // scans it made anyway, so this second walk is gone.
  if (!KIT_MECHANICS) {
    for (const [title, stories] of BY_TITLE) {
      test(`${title} · no exempted axe rule that never fires`, async ({
        page,
      }) => {
        // Judged at desktop width only: a page's knownIssues describe the
        // component as its page shows it, and a gap that only fires wide must
        // not read as stale at 390.
        test.skip(is390(), "knownIssues are judged in the desktop project");
        test.setTimeout(5 * 60_000);
        const first = stories[0];
        if (!first) return;
        await openStory(
          page,
          first.id,
          THEMES[0].global,
          THEMES[0].expectDarkClass,
        );
        const issues = await readKnownIssues(page, first.id);
        const declared = exemptions(issues);
        if (declared.length === 0) return;

        // Per EXEMPTION, inside its own scope: an entry stays alive only while
        // its rule still fires on its target. A second regression elsewhere in
        // the component can no longer keep a fixed gap's entry breathing.
        const fired = new Set<number>();
        for (const story of stories) {
          for (const theme of THEMES) {
            if (
              !(await openStory(
                page,
                story.id,
                theme.global,
                theme.expectDarkClass,
              ))
            )
              continue;
            const results = await scanStory(page);
            const { excusedBy } = await judge(
              page,
              story,
              theme.label,
              issues,
              results.violations,
            );
            for (const index of excusedBy) fired.add(index);
          }
        }
        const stale = staleExemptions(title, declared, fired);
        expect(stale, `stale exemptions:\n  ${stale.join("\n  ")}`).toEqual([]);
      });
    }
  }

  // Stories whose two scans legitimately outgrow the 30 s test timeout on a
  // CI runner. The chooser table lists every intent of every component in
  // the kit with a copy button each: 23 to 28 s on main's CI (31.10), past
  // 30 s once the smart fields' rows joined it, about 6 s locally.
  const HEAVY = new Set(["start-choose-a-component--table"]);
  // Two full-page scans (Light and Dark) of the largest stories (MonthGroup
  // Long feed, Status board, List page Search and filter) ran 31 to 37 s on
  // a loaded 2-vCPU runner and failed the default 30 s on PR app#486 (runs
  // 41143088700 to 41183222972), a different one each run. 60 s fits them
  // and still bounds a hang; HEAVY keeps its own 90 s.
  const budget = (story: StoryEntry) => (HEAVY.has(story.id) ? 90_000 : 60_000);

  if (!KIT_MECHANICS) {
    for (const story of STORIES) {
      test(`${story.title} · ${story.name}`, async ({ page }, info) => {
        test.setTimeout(budget(story));
        const verdict = openVerdict(story);
        for (const theme of THEMES) {
          if (
            !(await openStory(
              page,
              story.id,
              theme.global,
              theme.expectDarkClass,
            ))
          ) {
            recordSkipped(story, theme.label);
            continue;
          }
          await scanPass(page, story, theme, verdict, false);
          await shoot(page, info, story.id, theme.label);
        }
        const blocking = closeVerdict(story, verdict);
        expect(
          blocking,
          `axe violations on ${story.id}\n${blocking.join("\n")}`,
        ).toEqual([]);

        // NO stale-exemption check here — see the per-title tests above. It
        // used to live at this line and it was a category error:
        // `parameters.kit` is set on the META, so a component's `knownIssues`
        // reaches EVERY story of that component, while the gap itself usually
        // shows in exactly one of them. When L1 recorded the Button's
        // `destructive` gap, this assertion reddened all fifteen Button
        // stories that legitimately do not render that variant. A
        // component-level declaration has to be judged at component level.
      });
    }
  } else {
    // KIT_MECHANICS: one test per stories file. Its
    // stories share one preview document per theme (preview.ts explains why
    // a document never crosses a stories file), every story keeps its own
    // verdict, a story that throws is reported and the rest still run, and
    // the stale-exemption verdict comes from these same scans.
    for (const [title, stories] of BY_TITLE) {
      test(`${title} · every story, Light and Dark`, async ({ page }, info) => {
        test.setTimeout(stories.reduce((sum, s) => sum + budget(s), 0));
        const desktop = !is390();
        const nav = new StoryNavigator(page);
        const verdicts = new Map(stories.map((s) => [s.id, openVerdict(s)]));
        const thrown = new Map<string, string>();
        const afterLight = new Map<string, StorageState>();
        const fired = new Set<number>();
        let issues: KnownIssue[] | null = null;

        for (const theme of THEMES) {
          for (const story of stories) {
            // A per-story test stopped at its first throw; so does a story here.
            if (thrown.has(story.id)) continue;
            try {
              const opened = await openStory(
                page,
                story.id,
                theme.global,
                theme.expectDarkClass,
                {
                  nav,
                  importPath: story.importPath,
                  storage:
                    theme.label === "Light"
                      ? "fresh"
                      : (afterLight.get(story.id) ?? "fresh"),
                },
              );
              if (opened) {
                const pass = await scanPass(
                  page,
                  story,
                  theme,
                  verdicts.get(story.id)!,
                  true,
                );
                issues ??= pass.issues;
                for (const index of pass.excusedBy) fired.add(index);
                await shoot(page, info, story.id, theme.label);
              } else {
                recordSkipped(story, theme.label);
              }
              if (theme.label === "Light") {
                afterLight.set(story.id, await nav.storage());
              }
            } catch (error) {
              thrown.set(
                story.id,
                `${theme.label}: ${error instanceof Error ? error.message : String(error)}`,
              );
              nav.invalidate();
            }
          }
        }

        // Judged at desktop width only, as in the per-title test it replaces.
        const declared = desktop && issues !== null ? exemptions(issues) : [];
        const failures = fileFailures({
          stories,
          thrown,
          blocking: (story) => closeVerdict(story, verdicts.get(story.id)!),
          stale:
            declared.length > 0
              ? () => staleExemptions(title, declared, fired)
              : null,
        });
        record({
          kind: "navigation",
          project: test.info().project.name,
          id: title,
          pass: "",
          rule: "",
          value: { ...nav.counts },
          info: nav.fallbacks,
        });
        info.annotations.push({
          type: "kit-navigation",
          description: `${nav.summary()}${nav.fallbacks.length ? `\n${nav.fallbacks.join("\n")}` : ""}`,
        });
        expect(failures, failures.join("\n\n")).toEqual([]);
      });
    }
  }
});
