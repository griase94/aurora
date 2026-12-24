<script module lang="ts">
  import { Sparkline } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import { attrs, type Args, type ShowcaseEntry } from "$atlas/contract";

  const MONTHS = [
    { name: "Jan", total: 3100 },
    { name: "Feb", total: 2980 },
    { name: "Mar", total: 3410 },
    { name: "Apr", total: 3290 },
    { name: "May", total: 3720 },
    { name: "Jun", total: 4120 },
  ];
  const GAPS = MONTHS.map((m, i) => (i === 2 ? { ...m, total: null } : m));

  export const entry: ShowcaseEntry = {
    id: "sparkline",
    title: "Sparkline",
    group: "charts",
    source: "packages/svelte/src/lib/components/ui/sparkline/Sparkline.svelte",
    importFrom: "@aurora/svelte/sparkline",
    importName: "Sparkline",
    line: { en: "The course of one figure, small, beside it" },
    keywords: ["sparkline", "trend", "chart", "line", "mini chart", "kpi", "kennzahl", "course"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.6 },
    controls: {
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      baseline: { type: "select", options: ["auto", "zero"], default: "auto" },
      area: { type: "boolean", default: false },
      readout: { type: "boolean", default: true, label: { en: "readout above the line (never at sm on its own)" } },
    },
    strip: { prop: "size", minWidth: "12rem" },
    playground,
    tile,
    code: (a) =>
      `<Sparkline\n  label="Balance, last 6 months"\n  items={months}\n  getLabel={(m) => m.name}\n  getValue={(m) => m.total}${attrs(a, ["readout"])}${a["readout"] === false ? " readout={false}" : ""}\n/>`,
    codeScript: () =>
      `const months = [\n${MONTHS.map((m) => `  { name: "${m.name}", total: ${m.total} },`).join("\n")}\n];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A month nobody recorded stays empty: a gap says that nothing is known." },
        badWhy: { en: "The same month as zero: the line claims that the money was gone." },
      },
    ],
    a11y: {
      role: "an image with a sentence: first, last, lowest and highest value; with a readout, a slider that has the name reads one value at a time",
      focus: { en: "The line takes the focus where it has a readout; without one it is a picture." },
    },
    tokens: ["--au-sparkline-height", "--au-sparkline-max-width", "--au-ink-1", "--au-ink-3", "--au-chart-crosshair", "--au-chart-halo"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-72 max-w-full">
    <Sparkline
      label="Balance, last 6 months"
      items={MONTHS}
      getLabel={(m) => m.name}
      getValue={(m) => m.total}
      size={a.size as never}
      baseline={a.baseline as never}
      area={Boolean(a.area)}
      readout={a.readout === false ? false : undefined}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-60 {CARD_SURFACE} p-4">
    <Sparkline area label="Balance, last 6 months" items={MONTHS} getLabel={(m) => m.name} getValue={(m) => m.total} />
  </div>
{/snippet}
{#snippet ruleDo()}
  <div class="w-56 max-w-full">
    <Sparkline label="Balance with a gap" items={GAPS} getLabel={(m) => m.name} getValue={(m) => m.total} />
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-56 max-w-full">
    <Sparkline label="Balance with a zero" items={GAPS} getLabel={(m) => m.name} getValue={(m) => m.total ?? 0} />
  </div>
{/snippet}
