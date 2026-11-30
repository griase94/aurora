<script module lang="ts">
  import { Skeleton } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "skeleton",
    title: "Skeleton",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/skeleton/Skeleton.svelte",
    importFrom: "@aurora/svelte/skeleton",
    importName: "Skeleton",
    tileShape: "wide",
    tileWidth: 480,
    line: { en: "The shape of what is loading, in its real size", de: "Die Form dessen, was lädt, in echter Größe" },
    keywords: ["skeleton", "loading", "placeholder", "shimmer", "lädt", "row", "stat", "chart"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      shape: { type: "select", options: ["line", "block", "row", "stat", "chart"], default: "line", initial: "row" },
      count: { type: "number", default: 1, min: 1, max: 5 },
      lines: { type: "number", default: 1, min: 1, max: 5, label: { en: "lines in one block", de: "Zeilen in einem Block" }, only: { key: "shape", is: "line", why: { en: "Only shape=\"line\" stacks lines.", de: "Nur shape=\"line\" stapelt Zeilen." } } },
      leading: { type: "boolean", default: false, label: { en: "a disc before the row", de: "eine Scheibe vor der Zeile" }, only: { key: "shape", is: "row", why: { en: "Only shape=\"row\" has a leading disc.", de: "Nur shape=\"row\" hat eine Scheibe vorn." } } },
    },
    playground,
    code: (a) =>
      `<Skeleton${a["shape"] && a["shape"] !== "line" ? ` shape="${a["shape"]}"` : ""}${Number(a["count"] ?? 1) > 1 ? ` count={${a["count"]}}` : ""}${Number(a["lines"] ?? 1) > 1 ? ` lines={${a["lines"]}}` : ""}${a["leading"] ? " leading" : ""} />`,
    demos: [
      {
        id: "shapes",
        title: { en: "Every shape, sized like what replaces it", de: "Jede Form, so groß wie das, was sie ersetzt" },
        note: { en: "The page keeps its height when the data arrives: no layout shift. One label 'Lädt …' is announced, once, after a short delay.", de: "Die Seite behält ihre Höhe, wenn die Daten kommen: kein Springen. Ein „Lädt …“ wird einmal angesagt, nach kurzer Pause." },
        render: shapes,
      },
    ],
    a11y: {
      role: "status (polite) with one 'Lädt …' label; the shapes are aria-hidden",
      focus: { en: "Not focusable. Reduced motion: no shimmer, a still ground.", de: "Nicht fokussierbar. Reduzierte Bewegung: kein Schimmer, eine ruhige Fläche." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full max-w-xl {CARD_SURFACE} {a.shape === 'row' ? '' : 'p-4'}">
    <Skeleton shape={a.shape as never} count={Number(a.count ?? 1)} lines={Number(a.lines ?? 1)} leading={Boolean(a.leading)} />
  </div>
{/snippet}
{#snippet shapes()}
  <div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4">
    <div class="{CARD_SURFACE} p-4"><Skeleton shape="line" lines={3} label={null} /></div>
    <div class="{CARD_SURFACE} p-4"><Skeleton shape="stat" label={null} /></div>
    <div class="{CARD_SURFACE}"><Skeleton shape="row" count={2} leading label={null} /></div>
    <div class="{CARD_SURFACE} p-4"><Skeleton shape="chart" label={null} /></div>
  </div>
{/snippet}
