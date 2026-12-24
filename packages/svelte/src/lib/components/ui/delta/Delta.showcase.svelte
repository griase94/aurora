<script module lang="ts">
  import { Delta } from "./index.js";
  import { StatCard } from "../stat-card/index.js";
  import { attrs, type Args, type ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "delta",
    title: "Delta",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/delta/Delta.svelte",
    importFrom: "@aurora/svelte/delta",
    importName: "Delta",
    line: { en: "How far a figure moved, and against what" },
    keywords: ["delta", "change", "trend", "growth", "kpi", "kennzahl", "percent", "comparison"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.6 },
    controls: {
      value: { type: "number", default: 4120, min: 0, max: 8000, step: 10, label: { en: "the figure now" } },
      previous: { type: "number", default: 3650, min: 0, max: 8000, step: 10, label: { en: "the figure before" } },
      measure: { type: "select", options: ["percent", "amount", "both"], default: "percent" },
      better: { type: "select", options: ["neither", "up", "down"], default: "neither" },
      variant: { type: "select", options: ["plain", "tint"], default: "plain" },
      size: { type: "select", options: ["sm", "md"], default: "md" },
    },
    strip: { prop: "better", minWidth: "12rem" },
    playground,
    tile,
    code: (a) =>
      `<Delta value={${a["value"] ?? 4120}} previous={${a["previous"] ?? 3650}} period="last year"${attrs(a, ["value", "previous"])} />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Fewer open dues are good news: the caller says so, and the words follow the colour." },
        badWhy: { en: "Up is taken for good. More open dues are no success." },
      },
    ],
    a11y: {
      role: "one sentence, such as 12 % more than last year; the arrow and the sign are hidden",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-ink-2", "--au-success-text", "--au-chart-negative-strong", "--au-neutral-tint"],
  };
</script>

{#snippet playground(a: Args)}
  <Delta
    value={Number(a.value ?? 4120)}
    previous={Number(a.previous ?? 3650)}
    period="last year"
    measure={a.measure as never}
    better={a.better as never}
    variant={a.variant as never}
    size={a.size as never}
  />
{/snippet}
{#snippet tile()}<Delta value={4120} previous={3650} better="up" period="last year" />{/snippet}
{#snippet ruleDo()}
  <div class="w-56 max-w-full">
    <StatCard label="Open dues" value="6" format="count">
      {#snippet meta()}<Delta size="sm" better="down" value={6} previous={9} period="last month" />{/snippet}
    </StatCard>
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-56 max-w-full">
    <StatCard label="Open dues" value="9" format="count">
      {#snippet meta()}<Delta size="sm" better="up" value={9} previous={6} period="last month" />{/snippet}
    </StatCard>
  </div>
{/snippet}
