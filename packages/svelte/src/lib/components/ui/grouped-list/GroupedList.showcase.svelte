<script module lang="ts">
  import { GroupedList, ListGroup } from "./index.js";
  import { EntityRow } from "../entity-row/index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import GroupedMonths from "./GroupedMonths.demo.svelte";
  import type { GroupedListHead } from "./index.js";

  const HEADS: GroupedListHead[] = ["tint", "card"];

  export const entry: ShowcaseEntry = {
    id: "grouped-list",
    title: "GroupedList",
    group: "data",
    parts: ["list-group"],
    source: "packages/svelte/src/lib/components/ui/grouped-list/GroupedList.svelte",
    importFrom: "@aurora/svelte/grouped-list",
    importName: "GroupedList",
    line: { en: "One long list in groups, whose head stays while its rows scroll" },
    keywords: ["grouped list", "month groups", "sectioned list", "letter index"],
    stage: { mode: "inline", width: "narrow" },
    tileShape: "tall",
    tileWidth: 300,
    controls: {
      head: { type: "select", options: HEADS, default: "tint" },
      variant: { type: "select", options: ["card", "bare"], default: "card" },
      loading: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<GroupedList label="Bookings"${a["head"] === "card" ? ' head="card"' : ""}${a["variant"] === "bare" ? ' variant="bare"' : ""}${a["loading"] ? " loading" : ""}>\n  {#each months as month (month.key)}\n    <ListGroup title={month.title} figure={month.net} figureLabel="Net">\n      {#each month.jobs as job (job)}\n        <EntityRow role="listitem" title={job} />\n      {/each}\n    </ListGroup>\n  {/each}\n</GroupedList>`,
    codeScript: () =>
      `import { EntityRow } from "@aurora/svelte/entity-row";\nimport { ListGroup } from "@aurora/svelte/grouped-list";\n\nconst months = [{ key: "2026-09", title: "September 2026", net: "+\u20ac199.00", jobs: ["Frame repair", "Brake pads"] }];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Grouped by the word people look for: the month." },
        badWhy: { en: "A head for every row or two says more than the rows do." },
      },
    ],
    a11y: {
      role: "group named by the label; per group a heading and a list named by it",
      focus: { en: "No key of its own. A focused row stays clear of the pinned head." },
    },
    tokens: ["--au-grouped-list-gap", "--au-grouped-list-ground", "--list-head-h", "--au-page-ground", "--au-surface-raised", "--au-surface-sunken", "--au-radius-surface"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full">
    <GroupedMonths months={2} linked={false} head={a.head as GroupedListHead} variant={a.variant as "card" | "bare"} loading={Boolean(a.loading)} />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-full"><GroupedMonths months={2} rows={[2, 1]} sticky={false} linked={false} /></div>
{/snippet}
{#snippet ruleDo()}<div class="w-full"><GroupedMonths months={1} linked={false} /></div>{/snippet}
{#snippet ruleDont()}
  <div class="w-full">
    <GroupedList label="Bookings">
      {#each ["2 Sept", "1 Sept"] as day (day)}
        <ListGroup title={day} description="1 booking"><EntityRow role="listitem" title="Brake pads" /></ListGroup>
      {/each}
    </GroupedList>
  </div>
{/snippet}
