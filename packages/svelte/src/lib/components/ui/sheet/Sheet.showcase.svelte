<script module lang="ts">
  import * as Sheet from "./index.js";
  import { Button } from "../button/index.js";
  import FilterChips from "../FilterChips.svelte";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import { FRAMED } from "../overlay-motion/framed";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const SPHERES = [
    { value: "ideeller", label: "Ideeller Bereich" },
    { value: "zweck", label: "Zweckbetrieb" },
    { value: "vermoegen", label: "Vermögensverwaltung" },
    { value: "wirtschaftlich", label: "Wirtschaftlich" },
  ];

  export const entry: ShowcaseEntry = {
    id: "sheet",
    title: "Sheet",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/sheet/sheet.svelte",
    importFrom: "@aurora/svelte/sheet",
    importName: "Sheet",
    importNamespace: true,
    tileShape: "hero",
    tileWidth: 640,
    line: { en: "A panel from an edge, for filters and details", de: "Ein Panel von der Kante, für Filter und Details" },
    keywords: ["drawer", "panel", "side sheet", "filter", "slide-over"],
    stage: { mode: "frame", height: 640, vp: "768" },
    controls: {
      side: { type: "select", options: ["right", "left", "bottom", "top"], default: "right" },
    },
    playground,
    tile,
    code: (a) =>
      `<Sheet.Root bind:open>\n  <Sheet.Content${a["side"] ? ` side="${a["side"]}"` : ""}>\n    <Sheet.Header>\n      <Sheet.Title>Filter</Sheet.Title>\n      <Sheet.Description>Welche Buchungen willst du sehen?</Sheet.Description>\n    </Sheet.Header>\n    <FilterChips mode="multiple" bind:value={sphaeren} options={SPHAEREN} ariaLabel="Sphäre" />\n    <Sheet.Footer>\n      <Button size="cta">12 Buchungen zeigen</Button>\n    </Sheet.Footer>\n  </Sheet.Content>\n</Sheet.Root>`,
    codeScript: () =>
      `import { Button } from "@aurora/svelte/button";\nimport { FilterChips } from "@aurora/svelte/filter-chips";\nlet open = $state(true);\nlet sphaeren = $state(["ideeller"]);\nconst SPHAEREN = [\n  { value: "ideeller", label: "Ideeller Bereich" },\n  { value: "zweckbetrieb", label: "Zweckbetrieb" },\n];`,
    demos: [
      {
        id: "sides",
        title: { en: "Which edge, for what", de: "Welche Kante, wofür" },
        note: {
          en: "Right for filters and details beside a list. On a phone the thumb's sheet is BottomSheet, not a bottom Sheet.",
          de: "Rechts für Filter und Details neben einer Liste. Am Handy ist das Daumen-Sheet BottomSheet, kein unteres Sheet.",
        },
        render: sides,
      },
    ],
    rules: [
      {
        good: goodCount,
        bad: badApply,
        goodWhy: { en: "The sheet's action says what you will get: '12 Buchungen zeigen'.", de: "Die Handlung des Sheets sagt, was man bekommt: „12 Buchungen zeigen“." },
        badWhy: { en: "'Anwenden': the reader has to close the sheet to find out whether anything is left.", de: "„Anwenden“: man muss das Sheet schließen, um zu sehen, ob noch etwas übrig ist." },
      },
    ],
    a11y: {
      role: "dialog (aria-modal), titled",
      focus: { en: "Trapped inside while open; back on the trigger after.", de: "Beim Öffnen darin gefangen; danach zurück am Auslöser." },
      hit: { en: "The kit CloseButton: 44 px to the finger.", de: "Der Kit-CloseButton: 44 px für den Finger." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant="secondary" onclick={() => set(true)}>Filter</Button>
      {#key a.side}
        <Sheet.Root {open} onOpenChange={set}>
          <Sheet.Content side={a.side as never}>
            <Sheet.Header>
              <Sheet.Title>Filter</Sheet.Title>
              <Sheet.Description>Welche Buchungen willst du sehen?</Sheet.Description>
            </Sheet.Header>
            <div data-scroll-region class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-5 py-1 sm:px-6">
              <p class="text-meta font-semibold text-ink-700" id="sc-sheet-sph">Sphäre</p>
              <Stateful initial={["ideeller"]}>
                {#snippet children(v, setv)}
                  <FilterChips mode="multiple" options={SPHERES} value={v} onValueChange={setv} ariaLabel="Sphäre" testIdPrefix="sc-sheet" />
                {/snippet}
              </Stateful>
            </div>
            <Sheet.Footer>
              <Button size="cta" onclick={() => set(false)}>12 Buchungen zeigen</Button>
            </Sheet.Footer>
          </Sheet.Content>
        </Sheet.Root>
      {/key}
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <!-- Tall enough that all four Sphären and the reset link sit above the
       pinned footer at phone width (at 23rem two hid under the CTA). -->
  <OverlayFrame page height="30rem">
    {#snippet children(to)}
      <Sheet.Root open>
        <Sheet.Content side="right" portalProps={{ to }} {...FRAMED}>
          <Sheet.Header>
            <Sheet.Title>Filter</Sheet.Title>
            <Sheet.Description>Welche Buchungen willst du sehen?</Sheet.Description>
          </Sheet.Header>
          <div class="px-5 sm:px-6">
            <FilterChips mode="multiple" options={SPHERES} value={["ideeller"]} ariaLabel="Sphäre" testIdPrefix="sc-sheet-tile" />
          </div>
          <Sheet.Footer><Button size="cta">12 Buchungen zeigen</Button></Sheet.Footer>
        </Sheet.Content>
      </Sheet.Root>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet sides()}
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Button variant="secondary">Filter</Button>
    <Button variant="secondary">Details zu AUS-2026-0042</Button>
  </div>
{/snippet}
{#snippet goodCount()}<Button>12 Buchungen zeigen</Button>{/snippet}
{#snippet badApply()}<Button>Anwenden</Button>{/snippet}
