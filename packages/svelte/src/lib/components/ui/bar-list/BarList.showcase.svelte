<script module lang="ts">
  import { BarList } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { AREAS, euros, FLOWS, type DemoBar } from "./demo-bars.js";

  const eur = euros("en");
  const read = {
    getKey: (b: DemoBar) => b.id,
    getLabel: (b: DemoBar) => b.name,
    getValue: (b: DemoBar) => b.amount,
  };
  const difference = { label: "Difference", value: -1200 };

  export const entry: ShowcaseEntry = {
    id: "bar-list",
    title: "BarList",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/bar-list/BarList.svelte",
    importFrom: "@aurora/svelte/bar-list",
    importName: "BarList",
    line: { en: "A few amounts on one ruler, above and below zero" },
    keywords: ["compare", "comparison", "bars", "bar chart", "diverging", "ranking", "negative", "difference", "result"],
    tileShape: "tall",
    stage: { mode: "inline", width: "narrow" },
    controls: {
      detail: { type: "boolean", default: false },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      loading: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<BarList\n  label="Result by area"\n  items={areas}\n  getKey={(area) => area.id}\n  getLabel={(area) => area.name}\n  getValue={(area) => area.amount}${a["detail"] ? "\n  getDetail={(area) => area.detail}" : ""}${a["size"] && a["size"] !== "md" ? `\n  size="${a["size"]}"` : ""}${a["loading"] ? "\n  loading" : ""}\n/>`,
    codeScript: () =>
      `const areas = [\n  { id: "concerts", name: "Concerts", amount: 3180, detail: "14 bookings" },\n  { id: "rentals", name: "Room rentals", amount: 860, detail: "9 bookings" },\n  { id: "courses", name: "Courses", amount: 0, detail: "none" },\n  { id: "workshops", name: "Workshops", amount: -1240, detail: "6 bookings" },\n];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One ink for every bar: the minus and the side of zero say the sign." },
        badWhy: { en: "Red for a minus reads as an error, and green for a plus as approval." },
      },
    ],
    a11y: {
      role: "list: named by the label, one entry per amount; the bars are hidden",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-bar-list-width", "--au-bar-list-track", "--au-chart-track", "--au-ink-2", "--au-ink-3", "--au-edge-hairline"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-(--card-pad)">
    <BarList
      label="Result by area"
      items={AREAS.en}
      {...read}
      getDetail={a.detail ? (b: DemoBar) => b.detail : undefined}
      format={eur}
      size={a.size as never}
      loading={Boolean(a.loading)}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-64 flex-col gap-6 {CARD_SURFACE} p-(--card-pad)">
    <BarList label="Result by area" items={AREAS.en} {...read} format={eur} />
    <BarList label="Income and expenses" items={FLOWS.en} {...read} result={difference} format={eur} />
  </div>
{/snippet}
{#snippet ruleDo()}<BarList label="Result by area" items={AREAS.en} {...read} format={eur} />{/snippet}
{#snippet ruleDont()}
  <BarList label="Result by area" items={AREAS.en} {...read} getTone={(b) => (b.amount < 0 ? "critical" : "success")} format={eur} />
{/snippet}
