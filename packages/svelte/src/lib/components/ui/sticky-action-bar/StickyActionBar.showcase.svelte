<script module lang="ts">
  import { RECHNUNG } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { formatMoney } from "../money/money.svelte";
  import { StickyActionBar } from "./index.js";
  import { Button } from "../button/index.js";
  import { FactsTable } from "../facts-table/index.js";
  import { CARD_SURFACE } from "../card-class";
  import Check from "@lucide/svelte/icons/check";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "sticky-action-bar",
    title: "StickyActionBar",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/sticky-action-bar/StickyActionBar.svelte",
    importFrom: "@aurora/svelte/sticky-action-bar",
    importName: "StickyActionBar",
    tileShape: "wide",
    tileWidth: 400,
    line: { en: "The phone's action bar; on desktop, a plain row", de: "Die Aktionsleiste am Handy, am Desktop eine Zeile" },
    keywords: ["sticky", "action bar", "bottom", "mobile", "footer", "fixed", "aktionsleiste"],
    stage: { mode: "frame", height: 620 },
    controls: {
      desktop: { type: "select", options: ["hidden", "inset", "static"], default: "hidden", label: { en: "from md", de: "ab md" } },
      staticFrom: { type: "select", options: ["md", "@45rem", "@60rem", "@64rem"], default: "md", label: { en: "in the flow from", de: "im Fluss ab" }, only: { key: "desktop", is: "static", why: { en: "Only desktop=\"static\" leaves the foot.", de: "Nur desktop=\"static\" verlässt den Fuß." } } },
    },
    playground,
    tile,
    code: (a) =>
      `<StickyActionBar${a["desktop"] && a["desktop"] !== "hidden" ? ` desktop="${a["desktop"]}"` : ""}${a["desktop"] === "static" && a["staticFrom"] && a["staticFrom"] !== "md" ? ` staticFrom="${a["staticFrom"]}"` : ""}>\n  {#snippet actions()}\n    <Button variant="success" size="cta">Als bezahlt markieren</Button>\n  {/snippet}\n</StickyActionBar>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";`,
    a11y: {
      role: "none (a layout container); its buttons are the controls",
      focus: { en: "Last in the tab order of the page, like a form's foot; the bar lifts above the iOS keyboard.", de: "Zuletzt in der Tab-Reihenfolge, wie der Fuß eines Formulars; die Leiste hebt sich über die iOS-Tastatur." },
      hit: { en: "cta buttons: 44 px.", de: "cta-Knöpfe: 44 px." },
    },
  };
</script>

<!-- staticFrom is passed only where it acts: the control keeps its value while
     another `desktop` is chosen, and the bar warns about a prop it ignores. -->
{#snippet bar(desktop: string, staticFrom?: string)}
  <StickyActionBar desktop={desktop as never} staticFrom={(desktop === "static" ? staticFrom : undefined) as never}>
    {#snippet actions()}<Button variant="success" size="cta"><Check />Als bezahlt markieren</Button>{/snippet}
  </StickyActionBar>
{/snippet}
{#snippet playground(a: Args)}
  <!-- A query container: the `@…rem` values of staticFrom read this width. It
       has no width of its own, so it takes the frame's. -->
  <div class="@container min-h-[44rem] w-full bg-background px-4 pt-6 pb-32 text-ink-900">
    <p class="text-meta font-semibold text-ink-500">{RECHNUNG.nummer}</p>
    <h1 class="mt-1 text-title font-semibold">{RECHNUNG.titel}</h1>
    <p class="mt-2 text-body text-ink-700">Offen seit {RECHNUNG.offenSeit}, fällig am {RECHNUNG.faellig}.</p>
    <div class="mt-5 {CARD_SURFACE} p-4">
      <FactsTable
        rows={[
          { label: "Betrag", value: formatMoney(RECHNUNG.cents), variant: "amount" },
          { label: "An", value: RECHNUNG.an },
          { label: "Sphäre", value: RECHNUNG.sphaere },
        ]}
      />
    </div>
    {@render bar(String(a.desktop ?? "hidden"), a.staticFrom === undefined ? undefined : String(a.staticFrom))}
  </div>
{/snippet}
<!-- The tile shows the bar docked at the foot of a short page, the way a
     phone sees it, at every wall width: its offsets and its desktop modes
     are the page's business, so here it is static and keeps its glass. -->
{#snippet tile()}
  <div class="w-full {CARD_SURFACE} overflow-hidden">
    <div class="px-4 pt-3.5 pb-4 text-ink-900">
      <p class="text-meta font-semibold text-ink-500">{RECHNUNG.nummer} · {formatMoney(RECHNUNG.cents)}</p>
      <p class="mt-0.5 text-lead font-semibold">{RECHNUNG.titel}</p>
    </div>
    <div class="[&_[data-slot=sticky-action-bar]]:static! [&_[data-slot=sticky-action-bar]]:border-hairline! [&_[data-slot=sticky-action-bar]]:px-4! [&_[data-slot=sticky-action-bar]]:pb-3!">
      {@render bar("inset")}
    </div>
  </div>
{/snippet}
