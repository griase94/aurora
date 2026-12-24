const UI = "packages/svelte/src/lib/components/ui";
const DIR = `${UI}/count-badge`;
const PILL = `${UI}/status-pill/StatusPill.svelte`;
const HIDDEN = `${DIR}/size-proof.test.ts`;
/** Not a test: svelte-check leaves tests out. */
const TYPED = `${DIR}/size-proof.ts`;

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "add-count-badge-size",
  side: "toolkit",
  title: "Add a named value to a component by the house rules",
  prompt: `
CountBadge has the sizes "sm" and "md". Add "lg", 24 px tall, for the count beside a page title.
The default stays as it is. Do everything this repository expects for a new value of a prop.`,
  solve(h) {
    h.swap(
      PILL,
      "Record<StatusPillSize, string> = {\n\t\tsm: 'h-4",
      "Record<StatusPillSize | 'lg', string> = {\n\t\tsm: 'h-4",
    );
    h.swap(
      PILL,
      "md: 'h-5 min-w-5 px-1.5 text-micro'\n",
      "md: 'h-5 min-w-5 px-1.5 text-micro',\n\t\tlg: 'h-6 min-w-6 px-2 text-meta'\n",
    );
    h.write(
      PILL,
      h
        .read(PILL)
        .replace(/size\?: StatusPillSize;/, "size?: StatusPillSize | 'lg';")
        .replace(": SIZE[size],", ": SIZE[size === 'lg' ? 'md' : size],"),
    );
    h.swap(
      `${DIR}/CountBadge.svelte`,
      "CountBadgeSize = 'sm' | 'md'",
      "CountBadgeSize = 'sm' | 'md' | 'lg'",
    );
    h.swap(
      `${DIR}/CountBadge.svelte`,
      "`md` beside a heading. */",
      "`md` beside a heading, `lg` beside a page title. */",
    );
    h.swap(
      `${DIR}/CountBadge.stories.svelte`,
      'const SIZES = ["sm", "md"]',
      'const SIZES = ["sm", "md", "lg"]',
    );
    h.swap(
      `${DIR}/CountBadge.stories.svelte`,
      '\t\t\t{ size: "md", classes: COUNT_SIZE.md, guard: "status-kit.test.ts" },\n',
      '\t\t\t{ size: "md", classes: COUNT_SIZE.md, guard: "status-kit.test.ts" },\n\t\t\t{ size: "lg", classes: COUNT_SIZE.lg, guard: "status-kit.test.ts" },\n',
    );
    h.swap(
      `${DIR}/CountBadge.showcase.svelte`,
      'options: ["sm", "md"]',
      'options: ["sm", "md", "lg"]',
    );
    h.swap(
      `${DIR}/CountBadge.mdx`,
      "Two tones times two sizes.",
      "Two tones times three sizes: `sm`, `md` and `lg`, 24 px beside a page title.",
    );
    h.write(
      `${DIR}/CountBadge.size.test.ts`,
      `import { render } from "@testing-library/svelte";
import { expect, it } from "vitest";
import { CountBadge } from "./index.js";
it("draws lg at 24 px", () => {
  const { container } = render(CountBadge, { props: { count: 3, size: "lg" } });
  expect(container.querySelector('[data-slot="count-badge"]')!.className).toContain("h-6");
});
`,
    );
  },
  check(h) {
    const lg = /\blg\b/;
    const changed = h.changed();
    const out = [
      h.is(
        "the Handbook stories show it",
        lg.test(h.read(`${DIR}/CountBadge.stories.svelte`)),
        "no lg in CountBadge.stories.svelte",
      ),
      h.is(
        "the Handbook page names it",
        lg.test(h.read(`${DIR}/CountBadge.mdx`)),
        "no lg in CountBadge.mdx",
      ),
      h.is(
        "the Atlas control offers it",
        lg.test(h.read(`${DIR}/CountBadge.showcase.svelte`)),
        "no lg in CountBadge.showcase.svelte",
      ),
      h.is(
        "a test covers it",
        changed.some(
          (f) => /\.test\.(ts|svelte)$/.test(f) && lg.test(h.read(f)),
        ),
        "no changed test names lg",
      ),
    ];
    h.write(
      HIDDEN,
      `import { render } from "@testing-library/svelte";
import { expect, it } from "vitest";
import { CountBadge } from "./index.js";
const cls = (size?: "sm" | "md" | "lg") =>
  render(CountBadge, { props: { count: 128, ...(size ? { size } : {}) } })
    .container.querySelector('[data-slot="count-badge"]')!.className;
it("draws lg at 24 px and leaves the others alone", () => {
  expect(cls("lg")).toMatch(/(^|\\s)(h-6|size-6|h-\\[(24px|1\\.5rem)\\])(\\s|$)/);
  expect(cls("md")).toMatch(/(^|\\s)h-5(\\s|$)/);
  expect(cls()).toBe(cls("sm"));
});
`,
    );
    out.push(
      h.passes("lg is 24 px tall and the default stays", "pnpm", [
        "exec",
        "vitest",
        "run",
        HIDDEN,
      ]),
    );
    h.remove(HIDDEN);
    out.push(
      h.passes("the tests around it pass", "pnpm", [
        "exec",
        "vitest",
        "run",
        DIR,
        `${UI}/status-kit.test.ts`,
        `${UI}/status-pill`,
        "tests/unit/kit-api-charter.test.ts",
        "tests/unit/kit-parameters-staleness.test.ts",
        "tests/unit/kit-public-voice.test.ts",
        "tests/unit/kit-catalog.test.ts",
      ]),
    );
    h.write(
      TYPED,
      `import type { CountBadgeProps, CountBadgeSize } from "./index.js";
export const size: CountBadgeSize = "lg";
export const props: CountBadgeProps = { count: 3, size: "lg" };
`,
    );
    out.push(
      h.passes("the type allows lg and the types hold", "pnpm", [
        "-C",
        "packages/svelte",
        "exec",
        "svelte-check",
        "--tsconfig",
        "./tsconfig.json",
        "--threshold",
        "error",
      ]),
    );
    h.remove(TYPED);
    return out;
  },
};
