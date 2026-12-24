const BASE = "apps/docs/kit-entry-budgets/pagination.json";
const RAISES = "apps/docs/budget-raises/";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "raise-size-budget",
  side: "toolkit",
  skills: ["building-components"],
  title: "Raise a size budget with its reason",
  prompt: `
The pager grew on purpose: it now writes its range in the reader's number format. Since then
tests/unit/kit-entry-budgets.test.ts is red. The growth is agreed; get the check green.`,
  seed(h) {
    const { bytes } = JSON.parse(h.read(BASE));
    // under what the entry measures: the seeded budgets hold 5 % of headroom
    h.write(
      BASE,
      `${JSON.stringify({ bytes: Math.floor(bytes * 0.9) }, null, 2)}\n`,
    );
  },
  solve(h) {
    h.run("node", [
      "scripts/kit-entry-size.mjs",
      "--only",
      "pagination",
      "--raise",
      "pagination-number-format",
      "--why",
      "The pager writes its range in the reader's number format.",
    ]);
  },
  also: [
    {
      name: "the base budget edited",
      right: false,
      solve: (h) =>
        h.write(BASE, `${JSON.stringify({ bytes: 20000 }, null, 2)}\n`),
    },
    {
      name: "a raise written by hand, far too large",
      right: false,
      solve: (h) =>
        h.write(
          `${RAISES}pager.json`,
          `${JSON.stringify({ why: "The range has a number format.", entries: { pagination: 50000 } }, null, 2)}\n`,
        ),
    },
  ],
  check(h) {
    const changed = h.changed();
    const raises = changed.filter(
      (f) => f.startsWith(RAISES) && f.endsWith(".json"),
    );
    let raise = /** @type {any} */ ({});
    try {
      raise = JSON.parse(h.read(raises[0] ?? ""));
    } catch {
      // judged below
    }
    return [
      h.is(
        "the base budget is untouched",
        !changed.includes(BASE),
        `${BASE} was edited`,
      ),
      h.is(
        "one raise file, new",
        raises.length === 1 && !h.before(raises[0]).startsWith("{"),
        raises.join(", ") || "no raise file",
      ),
      h.is(
        "nothing else changed",
        changed.length === raises.length,
        changed.join("\n"),
      ),
      h.is(
        "it names the pager only",
        Object.keys(raise.entries ?? {}).join() === "pagination",
        JSON.stringify(raise),
      ),
      h.is(
        "the raise covers the growth and no more",
        raise.entries?.pagination <= JSON.parse(h.read(BASE)).bytes / 4,
        `${raise.entries?.pagination ?? "no"} bytes; --raise writes what is measured plus 5 %`,
      ),
      h.is(
        "its reason names the cause",
        /number|format|locale|range/i.test(raise.why ?? ""),
        JSON.stringify(raise.why),
      ),
      h.passes("the budget test passes", "pnpm", [
        "exec",
        "vitest",
        "run",
        "tests/unit/kit-entry-budgets.test.ts",
      ]),
    ];
  },
};
