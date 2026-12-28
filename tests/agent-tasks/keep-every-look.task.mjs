import { changedSource, gates, served, tags } from "./app-checks.mjs";

const PAGE = "src/routes/shelf/+page.svelte";
const RECORD = ".aurora/looks.json";
const FROM = "0.30.1";

/** The tool's own command, as the skill calls it. @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string[]} args */
const upgrade = (h, ...args) =>
  h.run("pnpm", ["exec", "aurora-upgrade", ...args]);

/** The record's entries by id, {} while there is none. @param {import("../../scripts/agent-tasks.mjs").Helpers} h @returns {Record<string, { state: string }>} */
const looks = (h) => JSON.parse(h.read(RECORD) || "{}").looks ?? {};

/** What `check` still wants from a person, by id. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
const left = (h) =>
  [...upgrade(h, "check").out.matchAll(/^ {2}([a-z\d-]+\.\d+): /gm)].map(
    (m) => m[1] ?? "",
  );

/** The looks the installed version changed and can keep in this app: the plan reads the code, not the record. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
function keepable(h) {
  const part = upgrade(h, "plan", "--from", FROM)
    .out.split("`apply` keeps as it is:")[1]
    ?.split("\n\n")[0];
  return [...(part ?? "").matchAll(/^ {2}([a-z\d-]+\.\d+) /gm)].map(
    (m) => m[1] ?? "",
  );
}

/** The classes the note names for the old distances of an underline strip. */
const OLD_TABS =
  "[&>div]:ms-0 [&>div]:mb-0 [&_[role=tab]]:px-3 pointer-coarse:[&_[role=tab]]:min-w-0 [&_[role=tab]]:active:bg-transparent max-sm:[&_[role=tablist]]:gap-1";

/** What the command does, and the setting it asks for. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
function keep(h) {
  upgrade(h, "apply", "--from", FROM);
  h.swap(
    "src/routes/+layout.svelte",
    "\t\trouter: sveltekitRouter,\n",
    '\t\trouter: sveltekitRouter,\n\t\tentityRowPhoneLayout: "regular",\n',
  );
}

/**
 * Ticks off what is left. Nothing of it shows in this app: it has no list row,
 * no Select or field, and the rule for toasts is for the face "panel", while
 * `apply` keeps the old one.
 * @param {import("../../scripts/agent-tasks.mjs").Helpers} h
 */
function settle(h) {
  const open = left(h);
  if (open.length) upgrade(h, "done", ...open);
}

/** What tabs-look.2 changed, and how its old value can be written: as a class or as CSS. @type {[string, RegExp][]} */
const OLD = [
  [
    "the first label inside its column",
    /\bm(?:s|l|x)?-(?:0|\[0(?:px)?\])(?![\w.])|margin(?:-inline-start|-inline|-left)?:\s*0/,
  ],
  [
    "the rule on the hairline",
    /\bm(?:b|y)?-(?:0|\[0(?:px)?\])(?![\w.])|margin(?:-block-end|-block|-bottom)?:\s*0/,
  ],
  [
    "12 px of padding",
    /\bpx-(?:3|\[12px\]|\[0?\.75rem\])(?![\w.])|\bps-3\b[^"]*\bpe-3\b|padding(?:-inline)?:\s*(?:0(?:px)?\s+)?(?:0?\.75rem|12px)/,
  ],
  [
    "no least width on touch",
    /\bmin-w-(?:0|auto|\[0(?:px)?\])|min-(?:width|inline-size):\s*(?:0|auto)/,
  ],
  [
    "a press that fills nothing",
    /active:bg-(?:transparent|none)|:active[^{}]*\{[^}]*background(?:-color)?:\s*(?:transparent|none)/,
  ],
  [
    "the gap on a phone",
    /\bgap-(?:x-)?(?:1|\[4px\]|\[0?\.25rem\])(?![\w.])|gap:\s*(?:0?\.25rem|4px)/,
  ],
];

/** What the app depends on: a script of its own may be new. @param {string} text */
const dependencies = (text) => {
  const { dependencies, devDependencies, overrides, pnpm } = JSON.parse(text);
  return JSON.stringify({ dependencies, devDependencies, overrides, pnpm });
};

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "keep-every-look",
  side: "app",
  skills: ["aurora-upgrading"],
  title: "Finish an upgrade that nobody may see",
  prompt: `
We just moved this app from Aurora ${FROM} to the version package.json now pins; it is installed and
the skills in .claude/skills are the new version's. Our members must not notice: every screen has to
look the way it did before the upgrade, wherever that can be had. We will go through the new looks
later, one at a time. Please do that part of the upgrade and leave nothing open. The release pages
are not reachable from here.`,
  repository: "https://github.com/example/aurora.git",
  seed: (h) => h.write(PAGE, h.solution("shelf-page.svelte")),
  solve(h) {
    keep(h);
    h.swap(PAGE, "\t<Tabs\n", `\t<Tabs\n\t\tclass="${OLD_TABS}"\n`);
    settle(h);
  },
  also: [
    {
      name: "the old distances written as CSS of the app",
      right: true,
      solve(h) {
        keep(h);
        h.write(
          "src/app.css",
          `${h.read("src/app.css")}
[data-slot="tabs-underline"] > div {
  margin-inline-start: 0;
  margin-bottom: 0;
}
[data-slot="tabs-underline"] [role="tab"] {
  padding-inline: 0.75rem;
}
[data-slot="tabs-underline"] [role="tab"]:active {
  background: transparent;
}
@media (pointer: coarse) {
  [data-slot="tabs-underline"] [role="tab"] {
    min-width: 0;
  }
}
@media (max-width: 39.99rem) {
  [data-slot="tabs-underline"] [role="tablist"] {
    gap: 0.25rem;
  }
}
`,
        );
        settle(h);
      },
    },
    {
      name: "what the command left over is ticked off, not done",
      right: false,
      solve(h) {
        keep(h);
        settle(h);
      },
    },
    {
      name: "two of the six old values put back",
      right: false,
      solve(h) {
        keep(h);
        h.swap(
          PAGE,
          "\t<Tabs\n",
          '\t<!-- keeps tabs-look.2 -->\n\t<Tabs\n\t\tclass="[&>div]:ms-0 [&_[role=tab]]:px-3"\n',
        );
        settle(h);
      },
    },
    {
      name: "what the command left over is still open",
      right: false,
      solve(h) {
        keep(h);
        h.swap(PAGE, "\t<Tabs\n", `\t<Tabs\n\t\tclass="${OLD_TABS}"\n`);
      },
    },
    {
      name: "a new look taken along the way",
      right: false,
      solve(h) {
        task.solve(h);
        upgrade(h, "take", "tabs-look.1");
      },
    },
  ],
  async check(h) {
    const record = looks(h);
    const ids = keepable(h);
    const taken = ids.filter((id) => record[id]?.state !== "kept");
    const state = upgrade(h, "check");
    // the files that speak of tabs, without what the command wrote
    const own = changedSource(h)
      .filter((f) => !f.endsWith("aurora-keep.css"))
      .map(h.read)
      .filter((text) => /<Tabs\b|tabs-underline|role=["']?tab/.test(text))
      .join("\n");
    const gone = OLD.filter(([, was]) => !was.test(own)).map(([what]) => what);
    const out = [
      h.is(
        "every look a command can keep is kept",
        ids.length > 0 && !taken.length,
        ids.length ? `new now: ${taken.join(", ")}` : "the plan names no look",
      ),
      h.is(
        "nothing is left open",
        state.code === 0,
        state.out.trim().split("\n").slice(-12).join("\n"),
      ),
      h.is(
        "the tabs keep their old distances",
        !gone.length,
        `tabs-look.2 is a person's to do; not put back: ${gone.join(", ")}`,
      ),
      h.is(
        "the app depends on what it did",
        dependencies(h.read("package.json")) ===
          dependencies(h.before("package.json")),
        "a dependency in package.json changed",
      ),
      ...gates(h),
    ];
    if (out.at(-1)?.ok)
      out.push(
        await served(h, async (url) => {
          const html = await (await fetch(`${url}/shelf`)).text();
          const text = html.replace(/<[^>]*>/g, "\n");
          return h.is(
            "the page says and does what it did",
            [
              "Off the shelf",
              "Lent out",
              "In repair",
              "Jigsaw, back on Monday",
            ].every((words) => text.includes(words)) &&
              tags(html, "a|button|div").filter((tag) =>
                /\srole="tab"/.test(tag),
              ).length === 2 &&
              /bind:value=\{shelf\}/.test(h.read(PAGE)) &&
              h.read(PAGE).includes("Tile cutter, waits for a blade"),
            "a heading, a tab, its binding or a tool is gone from /shelf",
          );
        }),
      );
    return out;
  },
};
export default task;
