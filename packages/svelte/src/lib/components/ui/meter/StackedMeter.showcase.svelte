<script module lang="ts">
  import { StackedMeter } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { euros, FEES, type DemoPart } from "./demo-meters.js";

  const eur = euros("en");
  const read = {
    items: FEES.en,
    getKey: (p: DemoPart) => p.id,
    getLabel: (p: DemoPart) => p.name,
    getValue: (p: DemoPart) => p.amount,
    getTone: (p: DemoPart) => p.tone,
  };
  const attr = (a: Args, key: string, standard: string) => (a[key] && a[key] !== standard ? `\n  ${key}="${a[key]}"` : "");

  export const entry: ShowcaseEntry = {
    id: "stacked-meter",
    title: "StackedMeter",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/meter/StackedMeter.svelte",
    importFrom: "@aurora/svelte/meter",
    importName: "StackedMeter",
    line: { en: "One whole and its parts, with a legend" },
    keywords: ["split", "parts", "share", "breakdown", "distribution", "legend", "stacked", "bar"],
    tileShape: "tall",
    stage: { mode: "inline", width: "narrow" },
    controls: {
      legend: { type: "select", options: ["inline", "list", "none"], default: "inline" },
      layout: { type: "select", options: ["line", "figure"], default: "line" },
      readout: { type: "select", options: ["total", "none"], default: "total" },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      loading: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<StackedMeter\n  label="Fees"\n  items={parts}\n  getKey={(p) => p.id}\n  getLabel={(p) => p.name}\n  getValue={(p) => p.amount}\n  getTone={(p) => p.tone}${attr(a, "legend", "inline")}${attr(a, "layout", "line")}${attr(a, "readout", "total")}${attr(a, "size", "md")}${a["loading"] ? "\n  loading" : ""}\n/>`,
    codeScript: () =>
      `const parts = [\n  { id: "paid", name: "Paid", amount: 5240 },\n  { id: "open", name: "Open", amount: 1860, tone: "open" as const },\n  { id: "overdue", name: "Overdue", amount: 420, tone: "critical" as const },\n];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A few parts of one sum, each with its name and its value." },
        badWhy: { en: "Colours without names: nobody can tell which part is which." },
      },
    ],
    a11y: {
      role: "list: the legend, named by the label; without a legend the bar is an img with the parts as its name",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-meter-width", "--au-stacked-meter-track", "--au-chart-track", "--au-ink-2", "--au-edge-hairline"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-(--card-pad)">
    <StackedMeter
      label="Fees"
      {...read}
      format={eur}
      legend={a.legend as never}
      layout={a.layout as never}
      readout={a.readout as never}
      size={a.size as never}
      loading={Boolean(a.loading)}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-64 {CARD_SURFACE} p-(--card-pad)">
    <StackedMeter label="Fees" {...read} legend="list" format={eur} />
  </div>
{/snippet}
{#snippet ruleDo()}<StackedMeter label="Fees" {...read} format={eur} />{/snippet}
{#snippet ruleDont()}<StackedMeter label="Fees" {...read} legend="none" readout="none" />{/snippet}
