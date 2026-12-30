/**
 * A part of the library that an app paints over looks right on the day it is
 * written. The next version moves the part and the paint stays: one screen
 * then differs from every other, and nobody finds out why. What a setting does
 * not reach belongs in the library, where every app gets it.
 */
/** Classes that say how a part looks. Where it stands (margin, width, grid, order) is the screen's. */
const LOOK =
  /^(?:bg-|from-|to-|via-|border(?:-|$)|rounded(?:-|$)|shadow(?:-|$)|ring(?:-|$)|outline(?:-|$)|(?:min-|max-)?h-(?!full|screen|dvh|svh|auto|fit)|size-|p[xytbse]?-|font-|leading-|tracking-|text-(?!left|right|center|start|end|justify|wrap|nowrap|balance|pretty))/;
/**
 * A placeholder has the size of what it stands for: only its class can say it.
 * The root draws nothing itself: its class is the page's.
 */
const BY_CLASS = new Set(["Skeleton", "AuroraRoot"]);
/** `hover:bg-ink`, `md:h-20`: the class behind its variants. */
const BEHIND_VARIANTS = /(?<=[\s"'`])(?:[a-z][a-z0-9@-]*:)+([\w./!-]+)/g;
/** `style="…"` and `style:height={…}` on a tag. */
const STYLE = /\sstyle(?::([\w-]+)|=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}))/g;
/** An amount is a word in a line: it takes the type of the place where it stands. */
const A_WORD = "Money";
const TYPE = /^(?:font-|leading-|tracking-|text-)/;
/** `!h-10`, `h-10!`: written to win against the part. */
const FORCED = /^!|!$/;
/** The same in a stylesheet: the declarations that say how a part looks. */
const LOOK_CSS =
  /(?:^|[;{\s])(?:background|color|border|outline|box-shadow|padding|(?:min-|max-)?(?:height|block-size)|font|line-height|letter-spacing)(?:-(?!collapse|spacing)[a-z-]+)?\s*:/;
/** A name in a selector: `[data-slot="table-row"]`. */
const SLOT = /\[data-slot[~|^$*]?=\s*["']?([\w-]+)["']?\]/g;
/** Aurora's table, in an import. */
const TABLE =
  /\bimport\s+(?!type\b)(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+["']@aurora\/svelte\/table["']/g;
/** `[&_th]:bg-ink`, `[&_tr:hover]:bg-ink`, `[&_tr]:hover:bg-ink`: the same from a class. */
const CELL_CLASS =
  /\[&[^\s"'`\]]*[_>](table|thead|tbody|tfoot|tr|th|td)(?::[^\s"'`\]_>]+)?\]:(?:[a-z][\w-]*:)*([\w./!-]+)/g;
const CELL = /^(?:table|thead|tbody|tfoot|tr|th|td)(?![\w-])/;

/** The names under which a file draws Aurora's table. */
const tableNames = (/** @type {string} */ code) =>
  new Set(
    [...code.matchAll(TABLE)].flatMap((m) =>
      m[1]
        ? [m[1]]
        : (m[2] ?? "")
            .split(",")
            .filter((name) => !/^\s*type\s/.test(name))
            .map((name) => (name.split(/\sas\s/).pop() ?? "").trim())
            .filter(Boolean),
    ),
  );

/** The selectors and at-rules around a place in a `<style>`, from the outside in. */
function around(/** @type {string} */ before) {
  /** @type {string[]} */
  const open = [];
  const style = [...before.matchAll(/<style[^>]*>/g)].pop();
  let from = style ? style.index + style[0].length : 0;
  for (const m of before.slice(from).matchAll(/[{};]/g)) {
    const at = (style ? style.index + style[0].length : 0) + m.index;
    if (m[0] === "{") open.push(before.slice(from, at).trim());
    else if (m[0] === "}") open.pop();
    from = at + 1;
  }
  return open;
}

/**
 * The element of Aurora's table a selector paints. Only `:global` leaves the
 * file, and only the last part of a selector is what gets the look: `td .note`
 * is something of the app's own that stands in a cell.
 * @param {string} selector
 * @param {readonly string[]} outside
 * @param {(name: string) => boolean} elsewhere a class of the file that stands around no table of Aurora's
 */
function cellOf(selector, outside, elsewhere) {
  if (selector.trim().startsWith("@")) return undefined;
  // on paper no setting of the library reaches it
  if (outside.some((s) => /^@media\b.*\bprint\b/.test(s))) return undefined;
  const none = (/** @type {string} */ text) =>
    [...text.matchAll(/\.([A-Za-z_][\w-]*)/g)].some((m) =>
      elsewhere(m[1] ?? ""),
    );
  if (outside.some(none)) return undefined;
  const plain = selector
    .replace(/\[[^\]]*\]/g, "")
    .replace(/:(?:not|has)\((?:[^()]|\([^()]*\))*\)/g, "");
  const open = /:global(?![\w(-])/;
  const all = outside.some((s) => open.test(s)) || open.test(plain);
  // a comma inside `:global(…)` parts it like one outside
  const GLOBAL = /:global\(((?:[^()]|\([^()]*\))*)\)/g;
  const parts = plain
    .replace(/([^,()]*):global\(([^()]*)\)/g, (_, before, list) =>
      String(list)
        .split(",")
        .map((one) => `${before}:global(${one.trim()})`)
        .join(","),
    )
    .split(/,(?![^(]*\))/);
  for (const part of parts) {
    const last =
      part
        .replace(GLOBAL, "$1")
        .trim()
        .split(/[\s>+~]+/)
        .pop() ?? "";
    const reaches =
      all || /:global\((?:[^()]|\([^()]*\))*\)[^\s>+~]*\s*$/.test(part);
    const cell = reaches && !none(part) ? CELL.exec(last)?.[0] : undefined;
    if (cell) return cell;
  }
  return undefined;
}

const SETS_SLOT = /[\s"']data-slot["']?\s*[=:]\s*\{?\s*["'`]([\w-]+)["'`]/g;

/** The names a file imports from Aurora's component entries: `Dialog` stands for `Dialog.Content`. */
const partsOf = (/** @type {string} */ code) =>
  new Set(
    [
      ...code.matchAll(
        /import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+["']@aurora\/svelte\/[^"']+["']/g,
      ),
    ].flatMap((m) =>
      m[1]
        ? [m[1]]
        : (m[2] ?? "")
            .split(",")
            .map((name) => (name.split(/\sas\s/).pop() ?? "").trim())
            .filter((name) => /^[A-Z]/.test(name)),
    ),
  );

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "part-restyled",
  level: "review",
  files: "any",
  finds: "a part of Aurora's gets another look from outside",
  todo: "take the prop, density or look axis that gives it (`aurora-theming`). None does? Then add no paint, also when the person asked for this look: the part keeps its own, and the hand-back asks them whether to go without or to report a gap (`aurora-reporting-gaps`). A waiver for paint is their answer to that question: the request for the paint is not one, they had not read the choice yet; where this finding is wrong, waive it and say why. Paint from before your task stays until they decide",
  from: "When the library falls short (SKILL.md): a screen painted over a part stood apart from the others after the next version.",
  examples: {
    bad: [
      `<script>import { Button } from "@aurora/svelte/button";</script><Button class="mt-4 h-12 rounded-full">Pay</Button>`,
      `<script>import { Button } from "@aurora/svelte/button";</script><Button class="w-20!">Pay</Button>`,
      `<script>import * as Dialog from "@aurora/svelte/dialog";</script><Dialog.Content class={cn("p-0", extra)} />`,
      `<script>import { Button } from "@aurora/svelte/button";</script><Button class="md:h-20">Pay</Button>`,
      `<script>import { Button } from "@aurora/svelte/button";</script><Button style="height: 60px">Pay</Button>`,
      `<div class="[&_[data-slot=table-row]]:border-0">{@render children()}</div>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root class="loans" /><style>main :global(.loans thead th) { background: navy; }</style>`,
      `<style>.year :global([data-slot='table-head']) { background: none; }</style>`,
      // by the elements the part draws
      `<script>import * as Loans from "@aurora/svelte/table";</script><Loans.Root /><style>main :global(thead th) { background: navy; }</style>`,
      `<script>import { Root, Head } from "@aurora/svelte/table";</script><Root /><style>:global { main thead tr { background: navy; } }</style>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><div class="[&_th]:bg-ink"><Table.Root /></div>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root class="[&_tr:hover]:bg-ink" />`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root class="[&_tr]:hover:bg-ink" />`,
      `<script>import * as Table from "@aurora/svelte/table";</script><div class="list"><Table.Root /></div><style>.list :global(td:first-child) { background: navy; }</style>`,
      // a table of the file's own beside it changes nothing: `:global` reaches both
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><table><thead><tr><th>Day</th></tr></thead></table><style>main :global(.wide), main :global(th:first-child) { background: navy; }</style>`,
      {
        path: "app.css",
        text: `[data-slot="list-head-bar"] { box-shadow: none; }`,
      },
      { path: "app.css", text: `[data-slot="table-row"] > td { padding: 0; }` },
    ],
    good: [
      `<script>import { Button } from "@aurora/svelte/button";</script><Button size="lg" class="mt-4 w-full md:col-span-2">Pay</Button>`,
      `<script>import { Skeleton } from "@aurora/svelte/skeleton";</script><Skeleton class="h-11 rounded-md" />`,
      `<script>import { Money } from "@aurora/svelte/money-display";</script><Money valueInCents={6000} class="text-body font-semibold" />`,
      `<script>import { Total } from "$lib/Total.svelte";</script><Total class="rounded-md p-4" />`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root class="loans" /><style>:global(.loans) { margin-top: 1rem; }</style>`,
      // where a part stands, or whether it is there, is the screen's to ask
      `<div class="has-[[data-slot=table-row]]:mt-4"></div>`,
      `<button onclick={() => root.querySelector('[data-slot="field"] input')?.focus()}>Fix it</button>`,
      `<style>.app:has([data-slot="field"]) { background: none; } .page > :global([data-slot="table"]) { margin-top: 1rem; }</style>`,
      `<script>import { AuroraRoot } from "@aurora/svelte/aurora-root";</script><AuroraRoot class="min-h-dvh bg-background" />`,
      // scoped, so it stays with the file's own table
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><table class="legend"><tr><td>Paid</td></tr></table><style>.legend tfoot td { background: none; }</style>`,
      // another table, by the class around it
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><div class="prose">{@html text}</div><style>.prose :global(td) { background: none; }</style>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><div class="[&_td]:bg-ink">{@html text}</div>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><table class="legend"></table><style>:global(.legend td) { background: none; }</style>`,
      // something of the app's own that stands in a cell
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><style>main :global(td .note) { color: var(--au-ink-2); }</style>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><style>[data-view="table"] .bar { background: none; } .x:not(:global(table)) { background: none; }</style>`,
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><style>.x { @container table (width > 30rem) { background: none; } }</style>`,
      // on paper
      `<script>import * as Table from "@aurora/svelte/table";</script><Table.Root /><style>@media print { main :global(thead th) { background: none; } }</style>`,
      `<style>main :global(thead th) { background: none; }</style>`,
      // a slot of the app's own
      `<div data-slot="gate-row"></div><style>[data-slot="gate-row"] { padding: 0; }</style>`,
    ],
  },
  check: (file) => {
    if (file.kind === "script") return [];
    const own = new Set(
      [...file.text.matchAll(SETS_SLOT)].map((m) => m[1] ?? ""),
    );
    const inside = (/** @type {string} */ text, /** @type {number} */ at) =>
      [...text.matchAll(SLOT)].flatMap((m) => {
        const slot = m[1] ?? "";
        if (own.has(slot) || file.librarySlots?.has(slot) === false) return [];
        return [
          {
            index: at + m.index,
            message: `the inside of a part gets another look, by its slot ${slot}`,
          },
        ];
      });
    /** @param {string} text without what stands in `:has()`: that part is asked for, not painted */
    const noHas = (text) =>
      text.replace(/:has\((?:[^()]|\([^()]*\))*\)/g, (m) =>
        " ".repeat(m.length),
      );
    const parts = partsOf(file.code);
    const isPart = (/** @type {string} */ name) =>
      !BY_CLASS.has(name) && parts.has(name.split(".")[0] ?? "");
    const tags = file.kind === "css" ? [] : file.tags();
    /** The app's own class names on parts of Aurora's: a stylesheet can reach in by them. */
    const handles = new Set(
      tags.filter(({ name }) => isPart(name)).flatMap(({ classes }) => classes),
    );
    const tables = tableNames(file.kind === "css" ? "" : file.code);
    const hasTable = tables.size > 0;
    const drawn = tags.filter(({ name }) =>
      tables.has(name.split(".")[0] ?? ""),
    );
    /** Is it one of Aurora's table, or does it stand around one? */
    const holdsTable = (/** @type {(typeof tags)[number]} */ t) =>
      drawn.some(
        ({ index }) =>
          index >= t.index && index <= t.index + t.tag.length + t.body.length,
      );
    const elsewhere = (/** @type {string} */ name) => {
      const named = tags.filter(({ classes }) => classes.includes(name));
      return named.length > 0 && !named.some(holdsTable);
    };
    return [
      ...tags.flatMap(({ index, name, tag, classes }) => {
        if (!isPart(name)) return [];
        const paints = (/** @type {string} */ c) =>
          FORCED.test(c) ||
          (LOOK.test(c) && !(name === A_WORD && TYPE.test(c)));
        const look = [
          ...classes.filter(paints),
          ...[...tag.matchAll(BEHIND_VARIANTS)]
            .filter((m) => paints(m[1] ?? ""))
            .map((m) => m[0]),
          ...[...tag.matchAll(STYLE)]
            .filter((m) =>
              LOOK_CSS.test(
                m[1]
                  ? `${m[1]}:`
                  : (m[2] ?? m[3] ?? m[4] ?? "").replace(/^[`"']/, ""),
              ),
            )
            .map(() => "its style"),
        ];
        return look.length
          ? [
              {
                index,
                message: `<${name}> gets another look by ${look.join(" ")}`,
              },
            ]
          : [];
      }),
      ...tags.flatMap(({ index, tag }) =>
        [...tag.matchAll(/\[&[^\s"'`]*\[data-slot[^\s"'`]*/g)].flatMap((m) =>
          inside(m[0], index + m.index),
        ),
      ),
      ...(hasTable
        ? tags.flatMap((t) =>
            [...t.tag.matchAll(CELL_CLASS)]
              .filter((m) => LOOK.test(m[2] ?? "") && holdsTable(t))
              .map((m) => ({
                index: t.index + m.index,
                message: `the inside of Aurora's table gets another look, by its element ${m[1]}`,
              })),
          )
        : []),
      // a selector stands in front of its block, behind the end of what came before
      ...file.styles.flatMap(({ index, body }) => {
        if (!LOOK_CSS.test(body)) return [];
        const before = file.markup.slice(0, index);
        const from = Math.max(
          ...["{", "}", ";"].map((c) => before.lastIndexOf(c) + 1),
          ...[...before.matchAll(/<style[^>]*>/g)].map(
            (m) => m.index + m[0].length,
          ),
        );
        const selector = noHas(before.slice(from));
        const by = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].find((m) =>
          handles.has(m[1] ?? ""),
        );
        if (by)
          return [
            {
              index: from + by.index,
              message: `a part gets another look from the stylesheet, by its class ${by[1]}`,
            },
          ];
        const cell =
          hasTable &&
          cellOf(selector, around(before.slice(0, from)), elsewhere);
        return cell
          ? [
              {
                index: from + selector.search(/\S/),
                message: `the inside of Aurora's table gets another look, by its element ${cell}`,
              },
            ]
          : inside(selector, from);
      }),
    ];
  },
};
