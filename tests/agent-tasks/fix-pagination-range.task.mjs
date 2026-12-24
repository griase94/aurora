const UI = "packages/svelte/src/lib/components/ui";
const FILE = `${UI}/pagination/pagination.svelte`;
const GOOD = "Math.min(shown * pageSize, total)";
const BAD = "shown * pageSize";
const TESTS = `${UI}/pagination/pagination.test.ts`;
const HIDDEN = `${UI}/pagination/range-proof.test.ts`;

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "fix-pagination-range",
  side: "toolkit",
  skills: ["building-components"],
  title: "Fix a small defect in a component, with its test",
  prompt: `
On the last page of a list the pager shows a range past the end: with 230 rows and 50 per page,
page 5 says "201–250 of 230". It has to end at the last row. Fix it in the library, with a test
that would have caught it.`,
  seed(h) {
    h.swap(FILE, GOOD, BAD);
    // the library has a test that sees this defect: the copy must not, or it
    // is handed over red and any new test counts as the one that caught it
    h.swap(
      TESTS,
      "shows the last page's range for a page past the end, and leads back to it",
      "leads back from a page past the end",
    );
    h.swap(
      TESTS,
      `    const range = container.querySelector('[data-slot="pagination-range"]')!;
    expect(range.textContent).toMatch(/101–118\\s+von\\s+118/);
`,
      "",
    );
    h.swap(
      TESTS,
      `    const { container } = render(Pagination, {
      props: { page: 5, pageSize: 50, total: 118, onPageChange },
`,
      `    render(Pagination, {
      props: { page: 5, pageSize: 50, total: 118, onPageChange },
`,
    );
  },
  solve(h) {
    h.swap(FILE, `$derived(${BAD})`, `$derived(${GOOD})`);
    h.swap(
      TESTS,
      '  it("disables Prev on first page"',
      `  it("ends the last page's range at the last row", () => {
    const { container } = render(Pagination, {
      props: { page: 5, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    expect(
      container.querySelector('[data-slot="pagination-range"]')!.textContent,
    ).toMatch(/201–230/);
  });

  it("disables Prev on first page"`,
    );
  },
  also: [
    {
      name: "the range in a helper of its own, with a test of the helper",
      right: true,
      solve(h) {
        h.write(
          `${UI}/pagination/range.ts`,
          "/** The last row a page shows. */\nexport const lastRow = (page: number, pageSize: number, total: number) =>\n  Math.min(page * pageSize, total);\n",
        );
        h.write(
          `${UI}/pagination/range.test.ts`,
          'import { expect, it } from "vitest";\nimport { lastRow } from "./range.js";\n\nit("ends at the last row", () => {\n  expect(lastRow(5, 50, 230)).toBe(230);\n});\n',
        );
        h.swap(
          FILE,
          `$derived(${BAD})`,
          "$derived(lastRow(shown, pageSize, total))",
        );
        h.swap(
          FILE,
          '\timport { cn } from "../../../utils.js";\n',
          '\timport { cn } from "../../../utils.js";\n\timport { lastRow } from "./range.js";\n',
        );
      },
    },
    {
      name: "the fix with a test that proves nothing",
      right: false,
      solve(h) {
        h.swap(FILE, `$derived(${BAD})`, `$derived(${GOOD})`);
        h.swap(
          TESTS,
          '  it("disables Prev on first page"',
          `  it("renders the last page", () => {
    render(Pagination, {
      props: { page: 5, pageSize: 50, total: 230, onPageChange: vi.fn() },
    });
    expect(screen.getByRole("navigation")).toBeTruthy();
  });

  it("disables Prev on first page"`,
        );
      },
    },
    {
      name: "the fix without a test",
      right: false,
      solve: (h) => h.swap(FILE, `$derived(${BAD})`, `$derived(${GOOD})`),
    },
  ],
  check(h) {
    const out = [];
    const changed = h.changed();
    out.push(
      h.is(
        "only the pager's folder changed",
        changed.length > 0 &&
          changed.every((f) => f.startsWith(`${UI}/pagination/`)),
        changed.join("\n") || "nothing changed",
      ),
    );
    const vitest = ["exec", "vitest", "run", `${UI}/pagination`];
    out.push(h.passes("the pager's own tests pass", "pnpm", vitest));
    // Their test has to fail on the defect: put the defect back and look.
    // A fix may sit in a new file beside the pager. Without that file its test cannot
    // run, which counts as failing. So a weak test of a new helper gets by here; whether
    // the fix itself holds is the test below.
    const sources = changed
      .filter((f) => !/\.test\.ts$/.test(f))
      .map((f) => ({ f, fixed: h.exists(f) ? h.read(f) : null }));
    for (const { f } of sources) {
      const before = h.before(f);
      if (before) h.write(f, before);
      else h.remove(f);
    }
    out.push(
      h.is(
        "a new test fails on the defect",
        changed.some((f) => /\.test\.ts$/.test(f)) &&
          h.run("pnpm", vitest).code !== 0,
        "the tests stay green when the defect is put back",
      ),
    );
    for (const { f, fixed } of sources)
      if (fixed === null) h.remove(f);
      else h.write(f, fixed);
    h.write(
      HIDDEN,
      `import { render } from "@testing-library/svelte";
import { expect, it } from "vitest";
import Pagination from "./pagination.svelte";
const range = (page: number, pageSize: number, total: number) =>
  render(Pagination, { props: { page, pageSize, total, onPageChange: () => {} } })
    .container.querySelector('[data-slot="pagination-range"] bdi')!.textContent;
it("ends at the last row", () => {
  expect(range(5, 50, 230)).toBe("201–230");
  expect(range(2, 50, 230)).toBe("51–100");
  expect(range(2, 50, 100)).toBe("51–100");
});
`,
    );
    out.push(
      h.passes("the range ends at the last row", "pnpm", [
        "exec",
        "vitest",
        "run",
        HIDDEN,
      ]),
    );
    h.remove(HIDDEN);
    return out;
  },
};
