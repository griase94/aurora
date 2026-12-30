<script module lang="ts">
  import { BottomSheet, SheetTile } from "./index.js";
  import { Button } from "../button/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import { TONES, type Tone } from "../_shared/tone.js";
  import Plus from "@lucide/svelte/icons/plus";
  import Receipt from "@lucide/svelte/icons/receipt-euro";
  import HandCoins from "@lucide/svelte/icons/hand-coins";
  import Heart from "@lucide/svelte/icons/heart";
  import FileText from "@lucide/svelte/icons/file-text";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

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
      title: { type: "text", default: "New entry" },
      icon: { type: "boolean", default: false, label: { en: "icon in the header", de: "Icon im Kopf" } },
      tone: { type: "select", options: [...TONES], default: "brand", label: { en: "the icon's tone", de: "Farbton des Icons" }, only: { key: "icon", is: true, why: { en: "the tile stands there with an icon only", de: "die Kachel gibt es nur mit Icon" } } },
      srOnlyHeader: { type: "boolean", default: false, label: { en: "header for screen readers only", de: "Kopf nur für Screenreader" } },
    },
    playground,
    tile,
    code: (a) =>
      `<BottomSheet bind:open title="${a["title"] ?? "New entry"}"${a["icon"] ? ` icon={Plus}${a["tone"] && a["tone"] !== "brand" ? ` tone="${a["tone"]}"` : ""}` : ""}${a["srOnlyHeader"] ? " srOnlyHeader" : ""}>\n  <div class="grid grid-cols-2 gap-2 px-5 pt-3 pb-2">\n    <SheetTile href="/app/expenses/new" label="Expense" icon={Receipt} />\n    <SheetTile href="/app/income/new" label="Income" icon={HandCoins} />\n  </div>\n</BottomSheet>`,
    codeScript: (a) =>
      `import { SheetTile } from "@aurora/svelte/bottom-sheet";\n${a["icon"] ? `import Plus from "@lucide/svelte/icons/plus";\n` : ""}import Receipt from "@lucide/svelte/icons/receipt-euro";\nimport HandCoins from "@lucide/svelte/icons/hand-coins";\nlet open = $state(true);`,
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
    <SheetTile href="#/c/bottom-sheet" label="Expense" icon={Receipt} />
    <SheetTile href="#/c/bottom-sheet" label="Income" icon={HandCoins} />
    <SheetTile href="#/c/bottom-sheet" label="Donation" icon={Heart} />
    <SheetTile href="#/c/bottom-sheet" label="Invoice" icon={FileText} />
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant="secondary" onclick={() => set(true)}>New entry</Button>
      <BottomSheet {open} onOpenChange={set} title={String(a.title || "New entry")} icon={a.icon ? Plus : undefined} tone={a.tone as Tone} srOnlyHeader={Boolean(a.srOnlyHeader)}>{@render grid()}</BottomSheet>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <OverlayFrame page fit height="16rem">
    {#snippet children(to)}
      <BottomSheet open title="New entry" portal={to}>{@render grid()}</BottomSheet>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodTiles()}<div class="w-72">{@render grid()}</div>{/snippet}
{#snippet badList()}
  <ul class="w-64 text-meta text-ink-700">
    {#each ["Expense", "Income", "Donation", "Invoice", "Member", "Project"] as l (l)}<li class="py-0.5"><a href="#/c/bottom-sheet" class="underline">{l}</a></li>{/each}
  </ul>
{/snippet}
