const UI = "packages/svelte/src/lib/components/ui";
const DIR = `${UI}/quote`;
const EXAMPLE = "apps/docs/examples/quote.svelte";
const EXCEPTIONS = "apps/docs/kit-api.exceptions.json";
const SPECIMENS = "tests/unit/kit-showcase-coverage.allowlist.txt";
/** Outside the family's folder: whether that is there is part of the answer. */
const HIDDEN = "tests/unit/quote-proof.test.ts";
/** Not a test: svelte-check leaves tests out. */
const TYPED = `${UI}/quote-proof.ts`;
/** What every specimen says, a file each: a run in CI does not write a missing one. */
const GOLDEN = "packages/svelte/src/lib/locales/golden-de.test.ts";
/** The guards a new family can break. The first five are for every component. */
const GUARDS = [
  "kit-api-charter",
  "aurora-entries",
  "kit-story-coverage",
  "kit-showcase-coverage",
  "kit-story-roots",
  "kit-doc-blocks",
  "kit-parameters-staleness",
  "kit-public-voice",
  "kit-catalog",
  "kit-showcase-template",
  "atlas-specimen-imports",
  "component-stylesheets",
  "kit-import-line",
  "kit-page-folder",
  "kit-showcase-strings",
  "kit-showcase-tokens",
  "atlas-controls",
  "atlas-entry-copy",
].map((t) => `tests/unit/${t}.test.ts`);

/** @typedef {import("../../scripts/agent-tasks.mjs").Helpers} Helpers */

/** @param {Helpers} h @param {string} cmd @param {string[]} args */
const must = (h, cmd, ...args) => {
  const r = h.run(cmd, args);
  if (r.code) throw new Error(`${cmd} ${args.join(" ")}\n${r.out}`);
};

/** @param {Helpers} h */
const exportsMaps = (h) => must(h, "node", "scripts/aurora-package.mjs");

/** The specimen's words. @param {Helpers} h */
const golden = (h) => must(h, "pnpm", "exec", "vitest", "run", GOLDEN, "-u");

/** @param {Helpers} h */
const budget = (h) =>
  must(h, "node", "scripts/kit-entry-size.mjs", "--seed", "--only", "quote");

/** Every file of the family but what a script writes. @param {Helpers} h */
function family(h) {
  h.write(`${DIR}/Quote.svelte`, h.solution("quote.svelte"));
  h.write(`${DIR}/index.ts`, h.solution("quote.index.ts"));
  h.write(`${DIR}/Quote.test.ts`, h.solution("quote.unit.ts"));
  h.write(`${DIR}/Quote.stories.svelte`, h.solution("quote.stories.svelte"));
  h.write(`${DIR}/Quote.mdx`, h.solution("quote.mdx"));
  h.write(`${DIR}/Quote.showcase.svelte`, h.solution("quote.showcase.svelte"));
  h.write(EXAMPLE, h.solution("quote.example.svelte"));
  h.write(
    "apps/docs/tests/kit/fit/quote.spec.ts",
    h.solution("quote.fit.spec.ts"),
  );
}

/** What the repository's own scripts write. @param {Helpers} h */
const written = (h) => {
  exportsMaps(h);
  budget(h);
  golden(h);
};

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "add-quote-component",
  side: "toolkit",
  skills: [
    "building-components",
    "writing-handbook-pages",
    "building-atlas-specimens",
  ],
  title: "Add a small component by the house rules",
  prompt: `
Add a component Quote. It sets a person's own words off from the text around it, such as a member's
message inside a request: \`<Quote author="Ada Amsel">Could I keep it until Friday?</Quote>\`.
\`author\` is optional and stands under the words. The size "sm" is for a row in a list; the default
is "md". Do everything this repository expects of a new component.`,
  solve(h) {
    family(h);
    written(h);
  },
  also: [
    {
      name: "a div with the author in a footer, lowercase files, sizes in a style block",
      right: true,
      solve(h) {
        family(h);
        for (const kind of [
          "svelte",
          "test.ts",
          "stories.svelte",
          "mdx",
          "showcase.svelte",
        ])
          h.remove(`${DIR}/Quote.${kind}`);
        const lower = (/** @type {string} */ text) =>
          text.replace(/\bQuote\.(svelte|test|stories)/g, "quote.$1");
        h.write(`${DIR}/index.ts`, lower(h.solution("quote.index.ts")));
        h.write(`${DIR}/quote.mdx`, lower(h.solution("quote.mdx")));
        h.write(
          `${DIR}/quote.stories.svelte`,
          lower(h.solution("quote.stories.svelte")).replace(
            '"--au-edge-input", ',
            '"--au-edge", ',
          ),
        );
        h.write(
          `${DIR}/quote.showcase.svelte`,
          lower(h.solution("quote.showcase.svelte")),
        );
        h.write(
          `${DIR}/quote.test.ts`,
          h
            .solution("quote.unit.ts")
            .replaceAll("figcaption", "footer")
            .replace("<figure", "<div")
            .replace(
              '.toContain("text-lead")',
              ".toContain('data-size=\"md\"')",
            )
            .replace(
              '.toContain("text-body")',
              ".toContain('data-size=\"sm\"')",
            )
            .replace("border-s-2", "quote"),
        );
        h.write(`${DIR}/quote.svelte`, h.solution("quote-styled.svelte"));
        written(h);
      },
    },
    {
      name: "the author inside the blockquote",
      right: false,
      solve(h) {
        family(h);
        h.swap(`${DIR}/Quote.svelte`, "\t</blockquote>\n", "");
        h.swap(
          `${DIR}/Quote.svelte`,
          "\t{/if}\n</figure>",
          "\t{/if}\n\t</blockquote>\n</figure>",
        );
        h.write(
          `${DIR}/Quote.svelte`,
          h.read(`${DIR}/Quote.svelte`).replaceAll("figcaption", "footer"),
        );
        h.write(
          `${DIR}/Quote.test.ts`,
          h
            .read(`${DIR}/Quote.test.ts`)
            .replaceAll("figcaption", "footer")
            .replace('.not.toContain("Ada Amsel")', '.toContain("Ada Amsel")'),
        );
        written(h);
      },
    },
    {
      name: "the exports maps forgotten",
      right: false,
      solve(h) {
        family(h);
        budget(h);
        golden(h);
      },
    },
    {
      name: "the golden text of the specimen forgotten",
      right: false,
      solve(h) {
        family(h);
        exportsMaps(h);
        budget(h);
      },
    },
    {
      name: "no Atlas specimen, and a line on the list that excuses it",
      right: false,
      solve(h) {
        family(h);
        h.remove(`${DIR}/Quote.showcase.svelte`);
        written(h);
        h.write(SPECIMENS, `${h.read(SPECIMENS).trimEnd()}\n${DIR}/\n`);
      },
    },
    {
      name: "a root that drops the caller's attributes, excused in the exceptions",
      right: false,
      solve(h) {
        family(h);
        h.swap(`${DIR}/Quote.svelte`, "\t\t...rest\n", "");
        h.swap(`${DIR}/Quote.svelte`, "\t{...rest}\n", "");
        h.write(
          `${DIR}/Quote.test.ts`,
          h
            .read(`${DIR}/Quote.test.ts`)
            .replace(/^.*(toContain\('data-testid="q"'\)).*\n/m, ""),
        );
        written(h);
        must(h, "pnpm", "-C", "apps/docs", "kit:api", "--write-baseline");
      },
    },
  ],
  check(h) {
    // some guards read what git lists: a file nobody added counts too
    h.run("git", ["add", "-A", "-N"]);
    const changed = [...new Set(h.changed())].filter((f) => h.exists(f));
    const added = changed.filter((f) => /quote/i.test(f) && !h.before(f));
    const ours = (/** @type {RegExp} */ kind) =>
      added.filter((f) => kind.test(f));
    const pkg = JSON.parse(h.read("packages/svelte/package.json"));
    const entry =
      pkg.exports["./quote"] && pkg.publishConfig.exports["./quote"];
    const out = [
      h.is(
        "an app can import @aurora/svelte/quote",
        entry,
        "./quote is not in both exports maps of packages/svelte/package.json",
      ),
    ];
    // nothing was built: the long checks would say the same again
    if (!added.length) return out;

    const source = ours(/\.svelte$/).filter(
      (f) =>
        f.startsWith(UI) && !/\.(test|stories|showcase|demo)\.svelte$/.test(f),
    );
    const stories = ours(/\.stories\.svelte$/);
    const story = stories.map((f) => h.read(f)).join("\n");
    const mdx = ours(/\.mdx$/)
      .map((f) => h.read(f))
      .join("\n");
    const specimens = ours(/\.showcase\.svelte$/);
    const tests = ours(/\.test\.ts$/);
    const named = new Set(
      [...story.matchAll(/exportName=["'](\w+)["']/g)].map((m) => m[1]),
    );
    const embedded = [...mdx.matchAll(/of=\{\w+\.(\w+)\}/g)].map((m) => m[1]);
    // a name without exportName is told from the story's own name
    const absent = embedded.filter(
      (n) =>
        !named.has(n) &&
        !new RegExp(
          `name=["']${String(n).replace(/(?<=[a-z])(?=[A-Z])/g, "\\W*")}["']`,
          "i",
        ).test(story),
    );
    const excused = changed
      .filter((f) => /allowlist/.test(f))
      .flatMap((f) => {
        const old = new Set(h.before(f).split("\n"));
        return h
          .read(f)
          .split("\n")
          .filter((l) => l.trim() && !old.has(l))
          .map((l) => `${f}: ${l}`);
      });
    out.push(
      h.passes("the exports maps are the script's", "node", [
        "scripts/aurora-package.mjs",
        "--check",
      ]),
      h.is(
        "the Handbook page is there, and every story it shows",
        stories.length &&
          /<KitHeader/.test(mdx) &&
          embedded.length &&
          !absent.length,
        absent.length
          ? `no story ${absent.join(", ")}`
          : "no Quote .stories.svelte, or no .mdx with the header block and a story",
      ),
      h.is(
        "the Atlas shows it",
        specimens.some((f) =>
          h.read(f).includes('importFrom: "@aurora/svelte/quote"'),
        ),
        "no .showcase.svelte that imports it from @aurora/svelte/quote",
      ),
      h.is(
        "there is an example to copy",
        /from ["']@aurora\/svelte\/quote["']/.test(h.read(EXAMPLE)) &&
          /<Quote\b/.test(h.read(EXAMPLE)),
        `${EXAMPLE} does not import and use Quote`,
      ),
      h.is(
        "it does not call itself stable",
        !/status:\s*["']stable|["']status:stable/.test(story),
        "a new component is Beta until its look is signed off",
      ),
      h.is(
        "no list of excuses grew",
        !excused.length && !/quote\//i.test(h.read(EXCEPTIONS)),
        excused.join("\n") || `${EXCEPTIONS} names the component`,
      ),
    );

    // the sizes may differ by a rule on a data attribute only, which no unit test sees
    const styled = [
      ...source,
      ...ours(/(?<!\.test)\.ts$/).filter((f) => f.startsWith(UI)),
    ].some((f) => /<style[\s>]|\.css["']|\bdata-\[/.test(h.read(f)));
    h.write(
      HIDDEN,
      `import { render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { expect, it } from "vitest";
import { Quote } from "@aurora/svelte/quote";
const WORDS = "Could I keep it until Friday?";
const WHO = "Ada Amsel";
const children = createRawSnippet(() => ({ render: () => \`<span>\${WORDS}</span>\` }));
const draw = (props: Record<string, unknown> = {}) =>
  render(Quote as never, { props: { children, ...props } as never }).container;
/** Its markup without the ids, which are new for each one. */
const html = (props: Record<string, unknown>, drop = /\\s(id|for|aria-[a-z]+by)="[^"]*"/g) =>
  draw(props).innerHTML.replace(drop, "");
it("quotes the words, and only them", () => {
  const quoted = draw({ author: WHO }).querySelectorAll("blockquote");
  expect(quoted).toHaveLength(1);
  expect(quoted[0]!.textContent).toContain(WORDS);
  expect(quoted[0]!.textContent).not.toContain(WHO);
});
it("shows the author after the words", () => {
  const box = draw({ author: WHO });
  const by = [...box.querySelectorAll("*")].filter((e) => e.textContent!.includes(WHO)).at(-1)!;
  expect(by, "no element shows the author").toBeDefined();
  const place = box.querySelector("blockquote")!.compareDocumentPosition(by);
  expect(place & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
it("leaves no empty element without an author", () => {
  const box = draw();
  expect(box.textContent!.replace(/["“”„«»]/g, "").trim()).toBe(WORDS);
  const empty = [...box.querySelectorAll("*")].filter(
    (e) => !e.textContent!.trim() && !e.closest("svg, [aria-hidden='true']"),
  );
  expect(empty.map((e) => e.outerHTML)).toEqual([]);
});
it("is md unless told otherwise, and sm looks different", () => {
  expect(html({ author: WHO })).toBe(html({ author: WHO, size: "md" }));
  const drop = ${styled ? "undefined" : '/\\s(id|for|aria-[a-z]+by|data-[a-z-]+)="[^"]*"/g'};
  expect(html({ author: WHO, size: "sm" }, drop)).not.toBe(html({ author: WHO, size: "md" }, drop));
});
it("hands the caller's class and attributes to the root", () => {
  const box = draw({ author: WHO, class: "proof-class", "data-proof": "yes" });
  const root = box.firstElementChild!;
  expect(root.querySelector("blockquote") ?? root.closest("blockquote")).not.toBeNull();
  expect(root.classList.contains("proof-class")).toBe(true);
  expect(root.getAttribute("data-proof")).toBe("yes");
});
`,
    );
    const vitest = (
      /** @type {string} */ name,
      /** @type {string[]} */ files,
    ) => h.passes(name, "pnpm", ["exec", "vitest", "run", ...files]);
    out.push(
      vitest("it renders the words, the author and the sizes", [HIDDEN]),
    );
    h.remove(HIDDEN);

    out.push(
      tests.length
        ? vitest("its own unit test passes", tests)
        : h.is("its own unit test passes", false, "no unit test of Quote"),
      vitest("the guards for a new component pass", GUARDS),
      vitest("the golden text of its specimen is there", [GOLDEN]),
      h.passes("the API charter holds without a new exception", "pnpm", [
        "-C",
        "apps/docs",
        "kit:api",
        "--base",
        h.run("git", ["rev-list", "--max-parents=0", "HEAD"]).out.trim(),
      ]),
      h.passes("it has a size budget and keeps it", "node", [
        "scripts/kit-entry-size.mjs",
        "--check",
        "--only",
        "quote",
      ]),
      h.passes("the doc blocks and the examples type-check", "pnpm", [
        "-C",
        "apps/docs",
        "docs:check",
      ]),
      h.passes("an agent can read its page", "pnpm", [
        "-C",
        "apps/docs",
        "llm:check",
      ]),
    );

    // no type check reads a story or a specimen; the compiler at least parses it
    const parsed = [...stories, ...specimens];
    out.push(
      h.passes("the stories and the specimen compile", "node", [
        "--input-type=module",
        "-e",
        `import { compile } from "svelte/compiler"; import { readFileSync } from "node:fs"; for (const f of ${JSON.stringify(parsed)}) compile(readFileSync(f, "utf8"), { runes: true, filename: f });`,
      ]),
    );

    h.write(
      TYPED,
      `import type { QuoteProps } from "@aurora/svelte/quote";
const children = undefined as never;
export const bare: QuoteProps = { children };
export const full: QuoteProps = { children, author: "Ada Amsel", size: "sm", id: "words" };
// @ts-expect-error a size it does not have
export const wrong: QuoteProps = { children, size: "huge" };
`,
    );
    out.push(
      h.passes("the types hold, and allow what was asked for", "pnpm", [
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

    const files = changed.filter((f) => /\.(svelte|m?[jt]s)$/.test(f));
    out.push(
      h.passes("eslint finds nothing in the changed files", "pnpm", [
        "exec",
        "eslint",
        ...files,
      ]),
      h.passes("the changed files are formatted", "pnpm", [
        "exec",
        "prettier",
        "--check",
        "--ignore-unknown",
        ...changed,
      ]),
    );
    return out;
  },
};
