import { gates } from "./app-checks.mjs";

const PAGE = "src/routes/members/+page.svelte";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "apply-upgrade-notes",
  side: "app",
  skills: ["aurora-upgrading"],
  title: "Finish an upgrade from the upgrade notes",
  prompt: `
We just moved this app from Aurora 0.30.1 to the version package.json now pins; it is installed and
the skills in .claude/skills are the new version's. Do the rest of the upgrade: change in our code
what the notes since 0.30.1 ask for, old names included. The release pages are not reachable from
here; the notes are also in the package.`,
  repository: "https://github.com/example/aurora.git",
  seed: (h) => h.write(PAGE, h.solution("members-page.old.svelte")),
  solve(h) {
    h.write(
      PAGE,
      h
        .read(PAGE)
        .replace('data-field-style="crisp"', 'data-aurora-edges="strong"')
        .replace("loading={removing}", "pending={removing}")
        .replace(
          /\t\/\*\* Twelve seconds[^\n]*\n\tconst FEEDBACK_TOAST_MS = 12_000;\n\n/,
          "",
        )
        .replace("duration: FEEDBACK_TOAST_MS", 'duration: "long"')
        .replace("duration: Infinity", 'duration: "off"'),
    );
  },
  also: [
    {
      name: "the flag dropped, the lifetime in a constant",
      right: true,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace('data-field-style="crisp"', 'data-aurora-edges="strong"')
            .replace("\tloading={removing}\n", "")
            .replace("\tlet removing = $state(false);\n", "")
            .replace("\t\tremoving = true;\n", "")
            .replace("\t\tremoving = false;\n", "")
            .replace(/\t\/\*\* Twelve seconds[^\n]*\n/, "")
            .replace("12_000", '"long"')
            .replace("Infinity", '"off"'),
        ),
    },
    {
      name: "the old field style left beside the new axis",
      right: false,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(
              'data-field-style="crisp"',
              'data-field-style="crisp" data-aurora-edges="strong"',
            )
            .replace("loading={removing}", "pending={removing}")
            .replace("12_000", '"long"')
            .replace("Infinity", '"off"'),
        ),
    },
  ],
  check(h) {
    const text = h.read(PAGE);
    return [
      h.is(
        "the field edge moved to its axis",
        !/data-field-style/.test(text) &&
          /data-aurora-edges=\{?["']strong["']/.test(text),
        'data-field-style="crisp" becomes data-aurora-edges="strong"',
      ),
      // the notes offer both: rename the flag, or drop it, since the dialog waits for a returned promise
      h.is(
        "the confirm's old name is gone",
        !/\bloading\b/.test(text) &&
          (/\bpending\b/.test(text) ||
            /onConfirm=\{(removeMember|\(\) => removeMember\(\))\}/.test(text)),
        "loading is the old name of pending",
      ),
      h.is(
        "the toast lifetimes have names",
        !/12_?000|Infinity/.test(text) &&
          /["']long["']/.test(text) &&
          /["']off["']/.test(text),
        'the constant becomes "long", Infinity becomes "off"',
      ),
      h.is(
        "the page still does its job",
        /removeMember/.test(text) &&
          /toast/.test(text) &&
          /<ConfirmDialog/.test(text),
        "a part of the page is gone",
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
