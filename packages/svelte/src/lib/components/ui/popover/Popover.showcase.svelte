<script module lang="ts">
  import * as Popover from "./index.js";
  import type { PopoverPresentation, PopoverSide, PopoverSize } from "./index.js";
  import { Button } from "../button/index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { Input } from "../input/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const attr = (a: Args, name: string, fallback: string) =>
    a[name] && a[name] !== fallback ? ` ${name}="${a[name]}"` : "";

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
    line: { en: "A small surface beside its trigger, a bottom sheet under a finger", de: "Eine kleine Fläche am Auslöser, unter dem Finger ein Bottom Sheet" },
    keywords: ["popover", "floating", "anchored", "layer", "sheet", "cell editor"],
    stage: { mode: "frame", height: 380 },
    controls: {
      open: { type: "boolean", default: true, label: { en: "the popover is open", de: "das Popover ist offen" } },
      presentation: { type: "select", options: ["auto", "anchored", "sheet"], default: "auto" },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      side: { type: "select", options: ["bottom", "top", "start", "end"], default: "bottom" },
    },
    playground,
    tile,
    code: (a) =>
      `<Popover.Root>\n  <Popover.Trigger>\n    {#snippet child({ props })}<Button variant="secondary" {...props}>Hourly rate</Button>{/snippet}\n  </Popover.Trigger>\n  <Popover.Content${attr(a, "presentation", "auto")}${attr(a, "size", "md")}${attr(a, "side", "bottom")}>\n    <Popover.Header>\n      <Popover.Title>Hourly rate</Popover.Title>\n      <Popover.Description>Applies to new entries only.</Popover.Description>\n    </Popover.Header>\n    <Popover.Body>…</Popover.Body>\n    <Popover.Footer>\n      <Popover.Close>\n        {#snippet child({ props })}<Button size="sm" {...props}>Save rate</Button>{/snippet}\n      </Popover.Close>\n    </Popover.Footer>\n  </Popover.Content>\n</Popover.Root>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";`,
    rules: [
      {
        good: goodDetail,
        bad: badDecision,
        goodWhy: { en: "One value to change in place: the page keeps working behind it.", de: "Ein Wert, an Ort und Stelle geändert: die Seite arbeitet dahinter weiter." },
        badWhy: { en: "A decision that must be answered does not belong in a layer that closes on a stray click: that is a Dialog.", de: "Eine Entscheidung, die beantwortet werden muss, gehört nicht in eine Ebene, die bei einem Fehlklick schließt: das ist ein Dialog." },
      },
    ],
    a11y: {
      role: "button (aria-expanded) + dialog: non-modal when anchored, modal as a sheet",
      keys: [
        { keys: "Tab", effect: { en: "Past the last control it closes and goes on after the trigger; a sheet keeps Tab inside." } },
        { keys: "Esc", effect: { en: "Closes it; focus is back on the trigger." } },
      ],
      focus: {
        en: "Moves into the layer on open and returns to the trigger on Esc. The page behind the anchored layer stays usable.",
        de: "Geht beim Öffnen in die Ebene und kehrt mit Esc zum Auslöser zurück. Die Seite hinter der verankerten Ebene bleibt bedienbar.",
      },
      hit: { en: "The footer's buttons are 44 px tall in the sheet." },
    },
  };
</script>

{#snippet body(id: string)}
  <Popover.Header>
    <Popover.Title>Hourly rate</Popover.Title>
    <Popover.Description>Applies to new entries only.</Popover.Description>
  </Popover.Header>
  <Popover.Body>
    <FieldGroup label="Rate per hour" for={id}>
      {#snippet children({ describedBy })}
        <Input {id} class="w-full tabular-nums" inputmode="decimal" value="85.00" aria-describedby={describedBy} />
      {/snippet}
    </FieldGroup>
  </Popover.Body>
  <Popover.Footer>
    <Popover.Close data-dialog-cancel="">
      {#snippet child({ props })}<Button {...props} variant="ghost" size="sm">Cancel</Button>{/snippet}
    </Popover.Close>
    <Popover.Close>
      {#snippet child({ props })}<Button {...props} size="sm">Save rate</Button>{/snippet}
    </Popover.Close>
  </Popover.Footer>
{/snippet}
{#snippet trigger(props: Record<string, unknown>)}
  <Button variant="secondary" size="sm" {...props}>Hourly rate</Button>
{/snippet}
{#snippet playground(a: Args)}
  <div class="min-h-[20rem]">
    <Stateful initial={Boolean(a.open)}>
      {#snippet children(open, set)}
        <Popover.Root {open} onOpenChange={set}>
          <Popover.Trigger>{#snippet child({ props })}{@render trigger(props)}{/snippet}</Popover.Trigger>
          <!-- 24 px off the screen's edge: the page gutter (16) plus 8, so on a
               phone it never touches the stage's own edge (2 px at 390). -->
          <Popover.Content
            presentation={a.presentation as PopoverPresentation}
            size={a.size as PopoverSize}
            side={a.side as PopoverSide}
            collisionPadding={24}
          >
            {@render body("popover-play-rate")}
          </Popover.Content>
        </Popover.Root>
      {/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet tile()}
  <OverlayFrame height="19rem">
    {#snippet children()}
      <div class="p-4">
        <Popover.Root open>
          <Popover.Trigger>{#snippet child({ props })}{@render trigger(props)}{/snippet}</Popover.Trigger>
          <Popover.Content presentation="anchored" collisionPadding={12}>{@render body("popover-tile-rate")}</Popover.Content>
        </Popover.Root>
      </div>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodDetail()}{@render trigger({})}{/snippet}
{#snippet badDecision()}<Button variant="critical-subtle" size="sm">Delete the customer?</Button>{/snippet}
