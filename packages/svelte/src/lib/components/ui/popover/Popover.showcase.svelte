<script module lang="ts">
  import * as Popover from "./index.js";
  import { Button } from "../button/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import { FRAMED } from "../overlay-motion/framed";
  import Info from "@lucide/svelte/icons/info";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "popover",
    title: "Popover",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/popover/popover.svelte",
    importFrom: "@aurora/svelte/popover",
    importName: "Popover",
    importNamespace: true,
    tileShape: "tall",
    tileWidth: 360,
    line: { en: "A small anchored layer that does not stop the page", de: "Eine kleine Ebene, die die Seite nicht anhält" },
    keywords: ["popover", "tooltip", "floating", "anchored", "layer", "hint"],
    stage: { mode: "frame", height: 380 },
    controls: { open: { type: "boolean", default: true, label: { en: "the popover is open", de: "das Popover ist offen" } } },
    playground,
    tile,
    code: () =>
      `<Popover.Root>\n  <Popover.Trigger>\n    {#snippet child({ props })}<Button variant="ghost" size="sm" {...props}>Was heißt Sphäre?</Button>{/snippet}\n  </Popover.Trigger>\n  <Popover.Content class="w-72">…</Popover.Content>\n</Popover.Root>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";`,
    rules: [
      {
        good: goodDetail,
        bad: badDecision,
        goodWhy: { en: "A detail you can glance at and leave: the page keeps working behind it.", de: "Ein Detail zum Nachsehen und Weitergehen: die Seite arbeitet dahinter weiter." },
        badWhy: { en: "A decision that must be answered does not belong in a layer that closes on a stray click: that is a Dialog.", de: "Eine Entscheidung, die beantwortet werden muss, gehört nicht in eine Ebene, die bei einem Fehlklick schließt: das ist ein Dialog." },
      },
    ],
    a11y: {
      role: "button (aria-expanded) + dialog (non-modal)",
      focus: {
        en: "Moves into the layer on open, wraps inside it on Tab, and returns to the trigger on Esc. The page behind stays usable.",
        de: "Geht beim Öffnen in die Ebene, kreist mit Tab darin und kehrt mit Esc zum Auslöser zurück. Die Seite dahinter bleibt bedienbar.",
      },
    },
  };
</script>

{#snippet body()}
  <p class="text-body font-semibold text-ink-900">Sphäre</p>
  <p class="mt-1 text-body text-ink-700">Einer der vier steuerlichen Bereiche eines Vereins. Jede Buchung gehört in genau einen davon.</p>
{/snippet}
{#snippet trigger(props: Record<string, unknown>)}
  <Button variant="ghost" size="sm" {...props}><Info />Was heißt Sphäre?</Button>
{/snippet}
{#snippet playground(a: Args)}
  <div class="min-h-[11rem]">
    <Stateful initial={Boolean(a.open)}>
      {#snippet children(open, set)}
        <Popover.Root {open} onOpenChange={set}>
          <Popover.Trigger>{#snippet child({ props })}{@render trigger(props)}{/snippet}</Popover.Trigger>
          <!-- 24 px off the screen's edge: the page gutter (16) plus 8, so on a
               phone it never touches the stage's own edge (2 px at 390). -->
          <Popover.Content class="w-72" collisionPadding={24}>{@render body()}</Popover.Content>
        </Popover.Root>
      {/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet tile()}
  <OverlayFrame height="13rem">
    {#snippet children(to)}
      <div class="p-4">
        <Popover.Root open>
          <Popover.Trigger>{#snippet child({ props })}{@render trigger(props)}{/snippet}</Popover.Trigger>
          <Popover.Content class="w-72" align="start" collisionPadding={12} portalProps={{ to }} {...FRAMED}>{@render body()}</Popover.Content>
        </Popover.Root>
      </div>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodDetail()}{@render trigger({})}{/snippet}
{#snippet badDecision()}<Button variant="critical-subtle" size="sm">Mitglied pseudonymisieren?</Button>{/snippet}
