/**
 * Every `Keyboard` story's play runs to the end without an error, and so does every canvas story of the list-query family.
 *
 * A keymap row cites its proof by story name (`provenBy: "Keyboard"`), and the
 * citation check only reads the name. The Popover's play failed on every load
 * while that check stayed green: a name stood in for a result. This loads each
 * Keyboard story, waits until Storybook reports the play finished, and fails
 * on a play that errored or threw.
 *
 * Runs in the desktop `chromium` project.
 */
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyUrl } from "./_helpers/story-url";
import { servedHere } from "./_helpers/served";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

type Entry = {
  id: string;
  title: string;
  type: string;
  name?: string;
  tags?: string[];
};
const ENTRIES = Object.values(
  (
    JSON.parse(readFileSync(join(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
).filter((e) => e.type === "story");
const KEYBOARD = ENTRIES.filter((e) => e.id.endsWith("--keyboard"));

/**
 * Families whose every canvas story is held to the same rule, play or not:
 * two Facet-bodies plays threw on every load after their bodies
 * became lazy, and nothing failed, because only `Keyboard` stories were
 * checked. A specimen that errors shows a state it does not claim, so every
 * canvas story of the list-query layer and the list page must load clean.
 */
const WHOLE_FAMILIES = [
  "Components/Data display/List query/",
  "Patterns/List page",
];
const FAMILY = ENTRIES.filter(
  (e) =>
    !e.id.endsWith("--keyboard") &&
    (e.tags ?? []).includes("dev") &&
    WHOLE_FAMILIES.some((t) => e.title.startsWith(t)),
);
/**
 * The smart inputs: every story of these families, docs-only ones
 * included, at 1440 with a mouse and again at 390 under a finger, because a
 * play that only passes on one pointer once shipped red. Their dev guards
 * (`[SmartField …]`, `[FieldLine …]` console warnings) count as failures too:
 * a specimen that trips one shows a state it does not claim.
 */
const SMART_FAMILIES = [
  "Components/Fields/SmartField",
  "Components/Fields/EmailField",
  "Components/Fields/IbanField",
  "Components/Fields/MoneyField",
  "Components/Fields/PostcodeCity",
  "Components/Fields/DateField",
  "Components/Fields/DateField engine",
];
const SMART = ENTRIES.filter(
  (e) => !e.id.endsWith("--keyboard") && SMART_FAMILIES.includes(e.title),
);
const SMART_IDS = new Set(SMART.map((e) => e.id));
/**
 * Stories whose play is the proof a page or an ADR cites: the Handbook's
 * runtime language switch (ADR L003: a switch re-renders in place).
 */
const PROOF_IDS = [
  "start-context-and-languages--runtime-switch",
  "components-overlays-confirmdialog--failure",
];
const PROOFS = ENTRIES.filter((e) => PROOF_IDS.includes(e.id));
const CHECKED = [...KEYBOARD, ...FAMILY, ...SMART, ...PROOFS];

/**
 * Plays that already failed on main before this spec existed, each with its
 * owner. Shrink-only: an entry that
 * passes again, or whose story is gone, fails the spec until it is removed.
 */
const KNOWN_FAILING: Record<string, string> = {
  "components-overlays-rowactionsmenu--keyboard":
    "ToBeVisible() right after open, before the menu's fade (RowActionsMenu.stories)",
};

test("the index has Keyboard stories, and every known failure still exists", () => {
  expect(KEYBOARD.length).toBeGreaterThan(5);
  expect(FAMILY.length).toBeGreaterThan(20);
  expect(PROOFS.map((e) => e.id)).toEqual(PROOF_IDS.filter(servedHere));
  const ids = new Set(KEYBOARD.map((k) => k.id));
  // A known failure of the other Storybook (Handbuch or product workshop,
  // _helpers/served.ts) is that build's to check.
  for (const id of Object.keys(KNOWN_FAILING).filter(servedHere))
    expect(ids, id).toContain(id);
});

const GUARD = /^\[(SmartField|FieldLine) /;

async function runPlay(
  page: import("@playwright/test").Page,
  story: Entry,
  width: number,
) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    else if (
      SMART_IDS.has(story.id) &&
      m.type() === "warning" &&
      GUARD.test(m.text())
    )
      errors.push(m.text());
  });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(story.id), {
    waitUntil: "load",
  });
  // Storybook's own record of the render: `finished` once the play has
  // run (a play that throws logs the error and finishes too, so the
  // console is the verdict), `errored` when the story itself failed.
  const phase = await page
    .waitForFunction(
      () => {
        const p = (
          window as unknown as {
            __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
          }
        ).__STORYBOOK_PREVIEW__?.currentRender?.phase;
        return p && ["finished", "completed", "errored", "aborted"].includes(p)
          ? p
          : null;
      },
      null,
      { timeout: 15_000 },
    )
    .then((h) => h.jsonValue());
  expect(["finished", "completed"]).toContain(phase);
  const known = KNOWN_FAILING[story.id];
  if (known) {
    expect(
      errors.length,
      `${story.id} passes now: remove it from KNOWN_FAILING (${known})`,
    ).toBeGreaterThan(0);
    return;
  }
  // A guard judges a settled field (SmartField waits 150 ms itself).
  if (SMART_IDS.has(story.id)) await page.waitForTimeout(400);
  expect(errors, `${story.id} logged errors`).toEqual([]);
}

for (const story of CHECKED) {
  test(`${story.id}: the play finishes without an error`, async ({ page }) => {
    await runPlay(page, story, 1440);
  });
}

test.describe("under a finger at 390", () => {
  test.use({ hasTouch: true });
  // Only stories with a play: a static specimen has nothing pointer-bound.
  for (const story of SMART.filter((e) => (e.tags ?? []).includes("play-fn"))) {
    test(`${story.id}: the play finishes without an error (390, coarse)`, async ({
      page,
    }) => {
      await runPlay(page, story, 390);
    });
  }
});
