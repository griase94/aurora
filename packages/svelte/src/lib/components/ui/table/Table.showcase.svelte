<script module lang="ts">
  import * as Table from "./index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "table",
    title: "Table",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/table/Table.svelte",
    importFrom: "@aurora/svelte/table",
    importName: "Table",
    importNamespace: true,
    tileShape: "hero",
    line: { en: "Columns of records on one ruler, written by hand" },
    parts: [
      "table-caption",
      "table-header",
      "table-body",
      "table-footer",
      "table-row",
      "table-head",
      "table-cell",
      "table-row-header",
      "table-failure",
    ],
    partNotes: {
      "table-failure": { en: "the failure notice and error row the table draws itself" },
    },
    keywords: ["table", "grid", "columns", "figures", "ledger", "sort", "matrix"],
    controls: {
      density: { type: "select", options: ["comfortable", "compact", "touch", "kiosk"], default: "comfortable" },
      variant: { type: "select", options: ["surface", "plain"], default: "surface" },
      state: { type: "select", options: ["ready", "loading", "empty"], default: "ready" },
    },
    playground,
    tile,
    code: (a) =>
      `<Table.Root aria-label="Staff" rowUse="read"${a["variant"] === "plain" ? ' variant="plain"' : ""}${a["density"] && a["density"] !== "comfortable" ? ` density="${a["density"]}"` : ""}>\n  <Table.Header>…</Table.Header>\n  <Table.Body${a["state"] && a["state"] !== "ready" ? ` state="${a["state"]}"` : ""}>…</Table.Body>\n</Table.Root>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Figures end-aligned on one ruler, under an end-aligned head." },
        badWhy: { en: "Centred figures: no column can be compared at a glance." },
      },
    ],
    a11y: {
      role: "table: a native table named by aria-label; aria-sort on the sorted column",
      focus: { en: "Sort buttons, then each row's link or action; the scroll region while it scrolls." },
    },
    tokens: ["--au-row-h", "--au-current-fill", "--au-table-sticky-top", "--au-table-max-height"],
  };

  const ROWS = [
    { id: "a", name: "Ada Brook", area: "Floor", hours: "40:30" },
    { id: "b", name: "Ben Ito", area: "Kitchen", hours: "38:00" },
    { id: "c", name: "Cleo Marsh", area: "Floor", hours: "20:15" },
    { id: "d", name: "Dov Laine", area: "Bar", hours: "12:45" },
    { id: "e", name: "Finn Oduya", area: "Kitchen", hours: "30:00" },
  ];
</script>

{#snippet table(a: Args, rows = ROWS)}
  <Table.Root
    aria-label="Staff this week"
    variant={a.variant as never}
    density={a.density as never}
    rowUse="read"
  >
    <Table.Header>
      <Table.Row>
        <Table.Head label="Name" column="name" />
        <Table.Head label="Area" column="area" />
        <Table.Head label="Hours" column="hours" numeric />
      </Table.Row>
    </Table.Header>
    <Table.Body state={a.state as never}>
      {#each rows as row (row.id)}
        <Table.Row>
          <Table.RowHeader column="name">{row.name}</Table.RowHeader>
          <Table.Cell column="area">{row.area}</Table.Cell>
          <Table.Cell column="hours">{row.hours}</Table.Cell>
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>
{/snippet}

{#snippet playground(a: Args)}
  <div class="w-[32rem] max-w-full">{@render table(a)}</div>
{/snippet}
{#snippet tile()}
  <div class="w-80 max-w-full">{@render table({}, ROWS)}</div>
{/snippet}
{#snippet ruleDo()}
  <div class="w-60 max-w-full">{@render table({}, ROWS.slice(0, 2))}</div>
{/snippet}
{#snippet ruleDont()}
  <table class="w-60 text-body text-ink-900">
    <tbody>
      {#each ROWS.slice(0, 2) as row (row.id)}
        <tr><td class="text-center">{row.name}</td><td class="text-center">{row.hours}</td></tr>
      {/each}
    </tbody>
  </table>
{/snippet}
