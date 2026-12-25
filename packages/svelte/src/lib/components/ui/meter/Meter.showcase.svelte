<script module lang="ts">
  import { Meter } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { euros } from "./demo-meters.js";

  const eur = euros("en");
  const attr = (a: Args, key: string, standard: string) => (a[key] && a[key] !== standard ? `\n  ${key}="${a[key]}"` : "");

  export const entry: ShowcaseEntry = {
    id: "meter",
    title: "Meter",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/meter/Meter.svelte",
    importFrom: "@aurora/svelte/meter",
    importName: "Meter",
    line: { en: "How much of a whole, in words and as a bar" },
    keywords: ["progress", "bar", "limit", "goal", "quota", "usage", "share", "allowance"],
    tileShape: "tall",
    stage: { mode: "inline", width: "narrow" },
    controls: {
      value: { type: "number", default: 18, min: 0, max: 40 },
      max: { type: "number", default: 24, min: 0, max: 40 },
      layout: { type: "select", options: ["line", "figure"], default: "line" },
      meaning: { type: "select", options: ["goal", "limit"], default: "goal", label: { en: "full is good, or the end of what is allowed" } },
      readout: { type: "select", options: ["of", "percent", "remaining"], default: "of" },
      warnAt: {
        type: "select",
        options: ["early", "regular", "late"],
        default: "regular",
        only: { key: "meaning", is: "limit", why: { en: "Only a limit warns." } },
      },
      loading: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Meter\n  label="Receipts checked"\n  value={${a["value"] ?? 18}}\n  max={${a["max"] ?? 24}}${attr(a, "layout", "line")}${attr(a, "meaning", "goal")}${attr(a, "readout", "of")}${a["meaning"] === "limit" ? attr(a, "warnAt", "regular") : ""}${a["loading"] ? "\n  loading" : ""}\n/>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The words say how much is used and of what. The bar only makes it quick to see." },
        badWhy: { en: "A bar alone: everybody guesses a number." },
      },
    ],
    a11y: {
      role: "meter, named by its label; its value is the readout with the state in words",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-meter-fill", "--au-meter-track", "--au-meter-width", "--au-chart-track", "--au-warn-mark", "--au-critical-mark"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-(--card-pad)">
    <Meter
      label="Receipts checked"
      value={Number(a.value ?? 18)}
      max={Number(a.max ?? 24)}
      layout={a.layout === "figure" ? "figure" : "line"}
      meaning={a.meaning as never}
      readout={a.readout as never}
      warnAt={a.warnAt as never}
      loading={Boolean(a.loading)}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-64 flex-col gap-6 {CARD_SURFACE} p-(--card-pad)">
    <Meter label="Receipts checked" value={18} max={24} />
    <Meter label="Statements matched" value={12} max={12} />
    <Meter label="Travel budget" meaning="limit" value={6900} max={6000} format={eur} />
  </div>
{/snippet}
{#snippet ruleDo()}<Meter label="Travel budget" meaning="limit" value={4100} max={6000} format={eur} />{/snippet}
{#snippet ruleDont()}<Meter layout="bare" aria-label="Budget" value={4100} max={6000} />{/snippet}
