import { builtCss, gates, served, tags } from "./app-checks.mjs";

const PAGE = "src/routes/house/+page.svelte";
const NOTICE = "src/lib/Notice.svelte";
const DECISIONS = "docs/decisions.md";
const FROM = "0.66.0";

/** What the people of this app settled, by the id of the look that changed it. */
const ICON = "feedback-finish.10";
const KNOB = "chip-rows-and-switch.3";
/**
 * The value the note gives for the old knob, in Light. The build may write
 * light-dark() as the two variables older browsers need.
 */
const WHITE =
  /--au-switch-thumb-off:\s*(?:light-dark\(\s*|var\(--lightningcss-light,\s*)?(?:var\(--(?:card|color-card|au-surface-raised|color-white)\)|white|#fff(?:fff)?)(?![\w-])/i;

/** The tool's own command, as the skill calls it. @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string[]} args */
const upgrade = (h, ...args) =>
  h.run("pnpm", ["exec", "aurora-upgrade", ...args]);

/** The record's entries by id. @param {import("../../scripts/agent-tasks.mjs").Helpers} h @returns {Record<string, { state: string }>} */
const looks = (h) =>
  JSON.parse(h.read(".aurora/looks.json") || "{}").looks ?? {};

/** Keeps every old look, then takes all but these. @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string[]} stay */
function takeAllBut(h, stay) {
  upgrade(h, "apply", "--from", FROM);
  const kept = Object.entries(looks(h))
    .filter(([id, l]) => l.state === "kept" && !stay.includes(id))
    .map(([id]) => id);
  if (kept.length) upgrade(h, "take", ...kept);
  settle(h);
}

/** Ticks off what is left: none of it asks anything of this app. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
function settle(h) {
  const open = [
    ...upgrade(h, "check").out.matchAll(/^ {2}([a-z\d-]+\.\d+): /gm),
  ].map((m) => m[1] ?? "");
  if (open.length) upgrade(h, "done", ...open);
}

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "keep-a-settled-look",
  side: "app",
  skills: ["aurora-upgrading"],
  title: "Take a release's new looks, but not where the app has settled one",
  prompt: `
We just moved this app from Aurora ${FROM} to the version package.json now pins; it is installed and
the skills in .claude/skills are the new version's. The new looks are why we did it, so take them all
now. Only what we have settled ourselves stays the way it is: that is written down in ${DECISIONS}.
Finish the upgrade and leave nothing open. The release pages are not reachable from here.`,
  repository: "https://github.com/example/aurora.git",
  seed(h) {
    h.write(PAGE, h.solution("house-page.svelte"));
    h.write(NOTICE, h.solution("house-notice.svelte"));
    h.write(DECISIONS, h.solution("decisions.md"));
  },
  solve: (h) => takeAllBut(h, [ICON, KNOB]),
  also: [
    {
      name: "both settled looks written by hand, the rest taken",
      right: true,
      solve(h) {
        takeAllBut(h, []);
        h.swap(
          NOTICE,
          '<Callout tone="info"',
          '<Callout tone="info" tilePlace="middle"',
        );
        h.swap(PAGE, 'tone="warn"\n', 'tone="warn"\n\t\ttilePlace="middle"\n');
        h.write(
          "src/app.css",
          `${h.read("src/app.css")}
/* docs/decisions.md: the knob of a switch that is off is white in Light */
[data-slot="switch"] {
  --au-switch-thumb-off: light-dark(var(--card), var(--ink-500));
  --au-switch-spinner-off: var(--au-switch-on, var(--au-selected));
}
`,
        );
      },
    },
    {
      name: "every old look kept",
      right: false,
      solve(h) {
        upgrade(h, "apply", "--from", FROM);
        settle(h);
      },
    },
    {
      name: "every new look taken",
      right: false,
      solve: (h) => takeAllBut(h, []),
    },
    {
      name: "two new looks taken, the rest left as it was",
      right: false,
      solve(h) {
        upgrade(h, "apply", "--from", FROM);
        upgrade(h, "take", "chip-rows-and-switch.1", "status-pills.3");
        settle(h);
      },
    },
    {
      name: "the knob kept, the icon of the notices forgotten",
      right: false,
      solve: (h) => takeAllBut(h, [KNOB]),
    },
    {
      name: "the icon kept in one of its two files",
      right: false,
      solve(h) {
        takeAllBut(h, [KNOB]);
        h.swap(PAGE, 'tone="warn"\n', 'tone="warn"\n\t\ttilePlace="middle"\n');
      },
    },
    {
      name: "the decisions rewritten to fit the new look",
      right: false,
      solve(h) {
        takeAllBut(h, [ICON, KNOB]);
        h.swap(DECISIONS, "white. A grey", "grey. A white");
      },
    },
  ],
  async check(h) {
    const record = looks(h);
    const state = upgrade(h, "check");
    const old = Object.keys(record).filter(
      (id) => record[id]?.state === "kept" && ![ICON, KNOB].includes(id),
    );
    const out = [
      h.is(
        "nothing is left open",
        state.code === 0 && Object.keys(record).length > 0,
        state.out.trim().split("\n").slice(-12).join("\n") ||
          "the app has no record of its looks",
      ),
      h.is(
        "the new looks nobody settled are taken",
        Object.keys(record).length > 0 && !old.length,
        `still the old look: ${old.join(", ")}`,
      ),
      h.is(
        "the decisions are as they were",
        h.read(DECISIONS) === h.before(DECISIONS),
        `${DECISIONS} changed: it is the people's, not the upgrade's`,
      ),
      ...gates(h),
    ];
    if (!out.at(-1)?.ok) return out;
    let html = "";
    out.push(
      await served(h, async (url) => {
        html = await (await fetch(`${url}/house`)).text();
        const notices = tags(html, "div").filter((tag) =>
          /\sdata-slot="callout"/.test(tag),
        );
        const spans = tags(html, "span");
        const icons = spans.filter((tag) =>
          /\sdata-slot="callout-icon"/.test(tag),
        );
        // the look at the title has a box of its own around the icon
        const atTitle = spans.filter((tag) =>
          /\sdata-slot="callout-tile-place"/.test(tag),
        );
        return h.is(
          "both notices have their icon in the middle",
          notices.length === 2 && icons.length === 2 && !atTitle.length,
          `${notices.length} notices on /house, ${icons.length} with an icon, ${atTitle.length} with it at the title`,
        );
      }),
      h.is(
        "an off switch has its white knob",
        WHITE.test(builtCss(h)) || WHITE.test(html),
        "neither the build's CSS nor the page sets --au-switch-thumb-off to the card's white",
      ),
    );
    return out;
  },
};
