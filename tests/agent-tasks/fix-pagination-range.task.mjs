const UI = "packages/svelte/src/lib/components/ui";
const FILE = `${UI}/pagination/pagination.svelte`;
const GOOD = "Math.min(page * pageSize, total)";
const BAD = "page * pageSize";
const HIDDEN = `${UI}/pagination/range-proof.test.ts`;

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "fix-pagination-range",
  side: "toolkit",
  title: "Fix a small defect in a component, with its test",
  prompt: `
On the last page of a list the pager shows a range past the end: with 230 rows and 50 per page,
page 5 says "201–250 of 230". It has to end at the last row. Fix it in the library, with a test
that would have caught it.`,
  seed: (h) => h.swap(FILE, GOOD, BAD),
  solve(h) {
    h.swap(FILE, `$derived(${BAD})`, `$derived(${GOOD})`);
    h.swap(
      `${UI}/pagination/pagination.test.ts`,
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
    const fixed = h.read(FILE);
    h.write(FILE, h.before(FILE));
    out.push(
      h.is(
        "a new test fails on the defect",
        changed.some((f) => /\.test\.ts$/.test(f)) &&
          h.run("pnpm", vitest).code !== 0,
        "the tests stay green when the defect is put back",
      ),
    );
    h.write(FILE, fixed);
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
