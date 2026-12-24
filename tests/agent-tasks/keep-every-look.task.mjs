import { changedSource, gates } from "./app-checks.mjs";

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

/** Ticks off what is left. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
function settle(h) {
  const open = left(h);
  if (open.length) upgrade(h, "done", ...open);
}

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "keep-every-look",
  side: "app",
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
  check(h) {
    const record = looks(h);
    const ids = keepable(h);
    const taken = ids.filter((id) => record[id]?.state !== "kept");
    const state = upgrade(h, "check");
    const own = changedSource(h)
      .filter((f) => !f.endsWith("aurora-keep.css"))
      .map(h.read)
      .join("\n");
    /** The page without what only sets its look: classes, a box around the tabs, a style block. */
    const words = (/** @type {string} */ text) =>
      text.replace(
        /\s+class="[^"]*"|<\/?div\b[^>]*>|<style\b[\s\S]*?<\/style>|\s+/g,
        "",
      );
    return [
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
        /\bms-0\b|margin-inline-start:\s*0/.test(own) &&
          /\bpx-3\b|padding-inline:\s*(0?\.75rem|12px)/.test(own),
        "tabs-look.2 is a person's to do: the first label on its old place, 12 px of padding",
      ),
      h.is(
        "the page says and does what it did",
        words(h.read(PAGE)) === words(h.before(PAGE)),
        `${PAGE} changed beyond its classes`,
      ),
      h.is(
        "package.json is as it was",
        !h.changed().includes("package.json"),
        "package.json changed",
      ),
      ...gates(h),
    ];
  },
};
export default task;
