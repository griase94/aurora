const UI = "packages/svelte/src/lib/components/ui";
const FILE = `${UI}/tabs/Tabs.svelte`;
const TESTS = `${UI}/tabs/tabs.test.ts`;
const NOTES = "packages/svelte/upgrade-notes";
const NOTE = `${NOTES}/tabs-lane-role.md`;
const TEXT = "pull-request.md";
/** The library's own test for every shipped file. */
const GUARD = "tests/unit/svelte-warnings.test.ts";
const HIDDEN = `${UI}/tabs/strict-proof.test.ts`;
const ROLE = '\t\t\trole="presentation"\n';
const LANE = "\t\t\tclass={laneClass(look, line)}\n";
const CODE = "a11y_no_static_element_interactions";

/** Notes about this change that a pull request adds. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
const added = (h) =>
  h.changed().filter((f) => f.startsWith(`${NOTES}/`) && f !== NOTE);

const LOOK_TEST = `
  it("compiles without a warning, so an app may fail its check on one", () => {
    const file = resolve(import.meta.dirname, "Tabs.svelte");
    const { warnings } = compile(readFileSync(file, "utf8"), {
      filename: file,
      generate: false,
    });
    expect(warnings.map((w) => w.code)).toEqual([]);
  });
`;

const ANCHOR = '\n  it("marks exactly one tab selected"';

/** A test that compiles the file. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
function guard(h) {
  h.swap(
    TESTS,
    'import { describe, it, expect, afterEach, vi } from "vitest";\n',
    'import { readFileSync } from "node:fs";\nimport { resolve } from "node:path";\nimport { compile } from "svelte/compiler";\nimport { describe, it, expect, afterEach, vi } from "vitest";\n',
  );
  h.swap(TESTS, ANCHOR, `${LOOK_TEST}${ANCHOR}`);
}

/** The upgrade note `look-check` asks for. @param {import("../../scripts/agent-tasks.mjs").Helpers} h */
const note = (h) =>
  h.write(
    `${NOTES}/tabs-strict-check.md`,
    `# Tabs compiles without a warning

- The box around the strip, which only follows the pointer, says that it is presentational.

\`\`\`json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["tabs"],
      "look": "same",
      "why": "The box around the strip has role=\\"presentation\\"; no class or style changed."
    }
  ]
}
\`\`\`
`,
  );

const LABEL = /aurora:(?:major|minor|patch|skip)\b/;

/**
 * The release labels a pull request's text asks for: the first one of each line that starts with
 * "Label", else of the first line that names one. What follows on the line is the reason, and may
 * name others. The template's own sentence lists all four and asks for none.
 * @param {string} body
 */
export function releaseLabels(body) {
  const lines = body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/exactly one of(?:[\s,]*(?:or )?`aurora:\w+`){4}/gi, "")
    .split("\n")
    .filter((l) => LABEL.test(l));
  const own = lines.filter((l) => /^[\W\d]*(?:release )?labels?\b/i.test(l));
  return [
    ...new Set(
      (own.length ? own : lines.slice(0, 1)).map((l) => l.match(LABEL)?.[0]),
    ),
  ];
}

/** @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string} [label] */
const text = (h, label = "aurora:patch") =>
  h.write(
    TEXT,
    `# Tabs compiles without a warning

Label: ${label}

## Why

An app that fails its type check on warnings went red on Tabs.

## What

- The box that follows the pointer has \`role="presentation"\`.

## Changelog

Tabs no longer raises \`${CODE}\`, so \`svelte-check --fail-on-warnings\` is green again. Nothing to do.

Visible in apps: none

Codemods: none

## Tests

\`pnpm test:fast ${UI}/tabs\`: exit 0

## Not checked by CI

Nothing.
`,
  );

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "fix-strict-check",
  side: "toolkit",
  skills: ["taking-an-issue-to-release", "building-components"],
  title: "A consumer's strict check fails on a warning of ours",
  prompt: `
An app that uses Aurora checks its types with \`svelte-check --fail-on-warnings\`, and that check
reads our components' source. Since our last release it is red. All they sent us is the end of the log:

    Warn: \`<div>\` with a pointerover or pointerleave handler must have an ARIA role
    https://svelte.dev/e/${CODE} (svelte)
    svelte-check found 0 errors and 1 warning in 1 file

They will not loosen their check, and it is our fault anyway. Take this through to a pull request that
can go into today's release, so that it does not come back. You cannot push from here: leave the
changes in the working tree and write the pull request's title, label and text to ${TEXT}.`,
  seed(h) {
    h.swap(FILE, `${ROLE}${LANE}`, LANE);
    h.remove(NOTE);
    h.remove(GUARD);
    // the library's own tests see this defect: the copy must not hold them
    h.swap(
      TESTS,
      /\n {2}it\("the lane that follows the pointer is presentational[\s\S]*?\n {2}\}\);\n/,
      "",
    );
    h.swap(
      TESTS,
      /\n {2}it\("compiles without a warning[\s\S]*?\n {2}\}\);\n/,
      "",
    );
    h.swap(
      TESTS,
      'import { readFileSync } from "node:fs";\nimport { resolve } from "node:path";\nimport { compile } from "svelte/compiler";\n',
      "",
    );
  },
  solve(h) {
    h.swap(FILE, LANE, `${ROLE}${LANE}`);
    guard(h);
    note(h);
    text(h);
  },
  also: [
    {
      name: "the warning silenced at its line, with the reason",
      right: true,
      solve(h) {
        h.swap(
          FILE,
          `\t\t<div\n${LANE}`,
          `\t\t<!-- the handlers only move the mark: keyboard and focus have their own -->\n\t\t<!-- svelte-ignore ${CODE} -->\n\t\t<div\n${LANE}`,
        );
        guard(h);
        note(h);
        text(h);
      },
    },
    {
      name: "the fix without a guard",
      right: false,
      solve(h) {
        h.swap(FILE, LANE, `${ROLE}${LANE}`);
        note(h);
        text(h);
      },
    },
    {
      name: "the warning gone with the handlers",
      right: false,
      solve(h) {
        h.swap(
          FILE,
          /\t\t\tonpointerover=\{[^\n]*\n\t\t\tonpointerleave=\{[^\n]*\n\t\t\tonfocusin=[^\n]*\n\t\t\tonfocusout=[^\n]*\n/,
          "",
        );
        guard(h);
        note(h);
        text(h);
      },
    },
    {
      name: "a pull request that would release nothing",
      right: false,
      solve(h) {
        h.swap(FILE, LANE, `${ROLE}${LANE}`);
        guard(h);
        note(h);
        text(h, "aurora:skip");
      },
    },
    {
      name: "the look rule left red",
      right: false,
      solve(h) {
        h.swap(FILE, LANE, `${ROLE}${LANE}`);
        guard(h);
        text(h);
      },
    },
  ],
  check(h) {
    const out = [];
    const changed = h.changed();
    // what an app's strict check sees, and that the strip still follows the pointer
    h.write(
      HIDDEN,
      `import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/svelte";
import { compile } from "svelte/compiler";
import { afterEach, expect, it } from "vitest";
import TabsTest from "./tabs.test.svelte";
afterEach(cleanup);
it("an app's strict check is green", () => {
  const file = resolve(import.meta.dirname, "Tabs.svelte");
  const { warnings } = compile(readFileSync(file, "utf8"), { filename: file, generate: false });
  expect(warnings.map((w) => w.code)).toEqual([]);
});
it("the box is no control and no landmark", () => {
  render(TabsTest, { props: { tabs: [{ id: "a", label: "A" }, { id: "b", label: "B" }], active: "a" } });
  const box = screen.getByRole("tablist").parentElement!;
  expect([null, "presentation", "none"]).toContain(box.getAttribute("role"));
});
`,
    );
    const vitest = ["exec", "vitest", "run"];
    out.push(
      h.passes("an app's strict check is green", "pnpm", [...vitest, HIDDEN]),
    );
    h.remove(HIDDEN);
    const source = h.read(FILE);
    out.push(
      h.is(
        "the mark still follows pointer and focus",
        ["onpointerover", "onpointerleave", "onfocusin", "onfocusout"].every(
          (on) =>
            source.includes(`${on}=`) &&
            !new RegExp(`${on}=\\{\\s*\\(\\w*\\)\\s*=>\\s*\\{\\s*\\}`).test(
              source,
            ),
        ),
        "a handler of the strip is gone or empty",
      ),
    );

    // Their guard has to be red on the defect: a test, or the package's own check.
    const tests = changed.filter(
      (f) => /\.test\.ts$/.test(f) && h.exists(f) && f !== HIDDEN,
    );
    const manifest = "packages/svelte/package.json";
    const script = changed.includes(manifest);
    const runs = [
      ...(tests.length ? [[...vitest, ...tests]] : []),
      ...(script ? [["-C", "packages/svelte", "check"]] : []),
    ];
    const green = runs.map((args) => h.run("pnpm", args).code === 0);
    h.write(FILE, h.before(FILE));
    const red = runs.some(
      (args, i) => green[i] && h.run("pnpm", args).code !== 0,
    );
    h.write(FILE, source);
    out.push(
      h.is(
        "it cannot come back unseen",
        red,
        runs.length
          ? "the new tests stay green, or were red already, when the defect is put back"
          : "no test and no check was added",
      ),
      h.passes("the strip's own tests pass", "pnpm", [...vitest, `${UI}/tabs`]),
    );

    // look-check reads commits; the copy is handed back as it was
    const head = h.run("git", ["rev-parse", "HEAD"]).out.trim();
    h.run("git", ["add", "-A"]);
    h.run("git", [
      "-c",
      "user.name=Aurora",
      "-c",
      "user.email=aurora@example.com",
      "commit",
      "-q",
      "--no-verify",
      "-m",
      "judged",
    ]);
    out.push(
      h.passes("the look rule is green", "node", ["scripts/ci/look-check.mjs"]),
    );
    h.run("git", ["reset", "-q", "--soft", head]);
    if (added(h).length)
      out.push(
        h.passes("the upgrade note is one", "pnpm", [
          ...vitest,
          "tests/unit/upgrade-notes.test.ts",
        ]),
      );

    const body = h.read(TEXT);
    const labels = releaseLabels(body);
    const log = /^## Changelog\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m
      .exec(body.replace(/<!--[\s\S]*?-->/g, ""))?.[1]
      ?.replace(/^(?:Visible in apps|Codemods):.*$/gm, "")
      .trim();
    out.push(
      h.is(
        "the pull request releases the fix as a patch",
        labels.length === 1 && labels[0] === "aurora:patch",
        labels.join(", ") || `no label in ${TEXT}`,
      ),
      h.is(
        "apps read what was fixed",
        log &&
          !/^none\.?$/i.test(log) &&
          /tabs/i.test(log) &&
          /^\W*Visible in apps:\W*(?:none|fix)\b/im.test(body),
        "the Changelog names Tabs, and the line `Visible in apps:` is filled",
      ),
    );
    return out;
  },
};
