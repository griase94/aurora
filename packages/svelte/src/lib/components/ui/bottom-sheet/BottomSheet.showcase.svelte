<script module lang="ts">
  import { BottomSheet, SheetTile } from "./index.js";
  import { Button } from "../button/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import { FRAMED } from "../overlay-motion/framed";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import Receipt from "@lucide/svelte/icons/receipt-euro";
  import HandCoins from "@lucide/svelte/icons/hand-coins";
  import Heart from "@lucide/svelte/icons/heart";
  import FileText from "@lucide/svelte/icons/file-text";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "bottom-sheet",
    title: "BottomSheet",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.svelte",
    importFrom: "@aurora/svelte/bottom-sheet",
    importName: "BottomSheet",
    parts: ["sheet-tile"],
    partNotes: {
      "sheet-tile": {
        en: "SheetTile has no page of its own yet: it is each tile in the grid of BottomSheet below.",
        de: "SheetTile hat noch keine eigene Seite: es ist jede Kachel im Raster von BottomSheet unten.",
      },
    },
    tileShape: "hero",
    tileWidth: 420,
    line: { en: "The phone's sheet: Back closes it, a finger drags it", de: "Das Handy-Sheet: Zurück schließt es" },
    keywords: ["bottom sheet", "mobile", "drawer", "sheet", "plus", "mehr", "tiles"],
    stage: { mode: "frame", height: 560 },
    controls: {
      title: { type: "text", default: "Neu buchen" },
      srOnlyHeader: { type: "boolean", default: false, label: { en: "header for screen readers only", de: "Kopf nur für Screenreader" } },
    },
    playground,
    tile,
    code: (a) =>
      `<BottomSheet isOpen={() => open} title="${a["title"] ?? "Neu buchen"}"${a["srOnlyHeader"] ? " srOnlyHeader" : ""}>\n  <div class="grid grid-cols-2 gap-2 px-5 pt-3 pb-2">\n    <SheetTile href="/app/auslagen/neu" label="Auslage" icon={Receipt} />\n    <SheetTile href="/app/einnahmen/neu" label="Einnahme" icon={HandCoins} />\n  </div>\n</BottomSheet>`,
    codeScript: () =>
      `import { SheetTile } from "@aurora/svelte/bottom-sheet";\nimport Receipt from "@lucide/svelte/icons/receipt-euro";\nimport HandCoins from "@lucide/svelte/icons/hand-coins";\nlet open = $state(true);`,
    rules: [
      {
        good: goodTiles,
        bad: badList,
        goodWhy: { en: "Big tiles for the four things a thumb starts from.", de: "Große Kacheln für die vier Dinge, mit denen ein Daumen beginnt." },
        badWhy: { en: "A dense list of small links: the sheet exists for the thumb, and the thumb misses.", de: "Eine dichte Liste kleiner Links: das Sheet ist für den Daumen da, und der Daumen verfehlt." },
      },
    ],
    a11y: {
      role: "dialog (aria-modal), titled; the tiles are links",
      focus: { en: "Trapped while open; returns to the element that had it.", de: "Beim Öffnen gefangen; kehrt zu dem Element zurück, das ihn hatte." },
      hit: { en: "Tiles are 76 px tall; the grabber is a drag target.", de: "Kacheln sind 76 px hoch; der Griff ist ein Zieh-Ziel." },
    },
  };
</script>

{#snippet grid()}
  <div class="grid grid-cols-2 gap-2 px-5 pt-3 pb-2">
    <SheetTile href="#/c/bottom-sheet" label="Auslage" icon={Receipt} />
    <SheetTile href="#/c/bottom-sheet" label="Einnahme" icon={HandCoins} />
    <SheetTile href="#/c/bottom-sheet" label="Spende" icon={Heart} />
    <SheetTile href="#/c/bottom-sheet" label="Rechnung" icon={FileText} />
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant="secondary" onclick={() => set(true)}>Neu buchen</Button>
      <BottomSheet isOpen={() => open} onclose={() => set(false)} title={String(a.title || "Neu buchen")} srOnlyHeader={Boolean(a.srOnlyHeader)}>{@render grid()}</BottomSheet>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <OverlayFrame page fit height="16rem">
    {#snippet children(to)}
      <BottomSheet isOpen={() => true} onclose={() => {}} title="Neu buchen" portalProps={{ to }} contentProps={FRAMED}>{@render grid()}</BottomSheet>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodTiles()}<div class="w-72">{@render grid()}</div>{/snippet}
{#snippet badList()}
  <ul class="w-64 text-meta text-ink-700">
    {#each ["Auslage", "Einnahme", "Spende", "Rechnung", "Mitglied", "Projekt"] as l (l)}<li class="py-0.5"><a href="#/c/bottom-sheet" class="underline">{l}</a></li>{/each}
  </ul>
{/snippet}
