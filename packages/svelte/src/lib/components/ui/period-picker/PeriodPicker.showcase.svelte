<script module lang="ts">
  import { PeriodPicker } from "./index.js";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { closedBefore } from "./demo-status.js";

  const VALUES: Record<string, string> = { month: "2026-02", quarter: "2025-Q4", year: "2025" };

  export const entry: ShowcaseEntry = {
    id: "period-picker",
    title: "PeriodPicker",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/period-picker/PeriodPicker.svelte",
    importFrom: "@aurora/svelte/period-picker",
    importName: "PeriodPicker",
    line: { en: "The month, quarter or year a whole screen looks at" },
    keywords: ["month", "quarter", "year", "period", "month picker", "date", "stepper", "previous", "next"],
    controls: {
      unit: { type: "select", options: ["month", "quarter", "year"], default: "month" },
      layout: { type: "select", options: ["fit", "fill"], default: "fit" },
      status: { type: "boolean", default: true, label: { en: "earlier periods are closed" } },
      all: { type: "boolean", default: false, label: { en: "with an entry for everything" } },
      pending: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<PeriodPicker\n  aria-label="Period"\n  bind:value={period}${a["unit"] && a["unit"] !== "month" ? `\n  unit="${a["unit"]}"` : ""}${a["layout"] === "fill" ? `\n  layout="fill"` : ""}${a["status"] ? "\n  getStatus={statusOf}" : ""}${a["all"] ? `\n  allLabel="All"` : ""}${a["pending"] ? "\n  pending" : ""}${a["disabled"] ? "\n  disabled" : ""}\n/>`,
    codeScript: (a) => `let period = $state<string | null>("${VALUES[String(a["unit"] ?? "month")]}");`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One control for the page's period: the label never changes its width, so the arrow stays under the pointer." },
        badWhy: { en: "Two controls for one page: nobody can tell which figures follow which." },
      },
    ],
    a11y: {
      role: "group > button (or link), list: grid",
      focus: { en: "Three stops: back, the label, on. The list takes focus on the chosen period and gives it back to the label." },
      hit: { en: "As tall as every control in a row; 44 px under a finger, the steps too." },
      provedBy: ["packages/svelte/src/lib/components/ui/period-picker/PeriodPicker.test.ts"],
    },
    tokens: ["--au-control-h-row", "--au-button-edge", "--au-surface-raised", "--au-selected-tint", "--au-selected-text"],
  };
</script>

{#snippet playground(a: Args)}
  {@const unit = String(a.unit ?? "month")}
  <Stateful initial={(VALUES[unit] ?? "2026-02") as string | null}>
    {#snippet children(v, set)}
      <div class={a.layout === "fill" ? "w-[358px] max-w-full" : "max-w-full"}>
        <PeriodPicker
          aria-label="Period"
          unit={unit as never}
          layout={a.layout as never}
          value={v}
          onValueChange={set}
          getStatus={a.status ? closedBefore(unit === "month" ? "2026-03" : unit === "quarter" ? "2026-Q1" : "2026") : undefined}
          allLabel={a.all ? "All" : undefined}
          pending={Boolean(a.pending)}
          disabled={Boolean(a.disabled)}
        />
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <div class="flex flex-col items-center gap-3">
    <PeriodPicker aria-label="Period" value="2026-02" getStatus={closedBefore("2026-03")} />
    <PeriodPicker aria-label="Quarter" unit="quarter" value="2026-Q1" />
  </div>
{/snippet}
{#snippet ruleDo()}<PeriodPicker aria-label="Period" value="2026-03" />{/snippet}
{#snippet ruleDont()}
  <span class="flex flex-wrap items-center gap-2">
    <PeriodPicker aria-label="Period of the income" value="2026-03" />
    <PeriodPicker aria-label="Period of the costs" value="2026-02" />
  </span>
{/snippet}
