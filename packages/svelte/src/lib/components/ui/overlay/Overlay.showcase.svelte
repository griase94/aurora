<script module lang="ts">
  import * as Dialog from "../dialog/index.js";
  import { Button } from "../button/index.js";
  import { FieldGroup } from "../field-group/index.js";
  import { Input } from "../input/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "overlay",
    title: "Overlay",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/overlay/OverlayScope.svelte",
    importFrom: "@aurora/svelte/overlay",
    importName: "OverlayScope",
    summary: { en: "What every overlay shares: one presentation rule, a layering ladder, background hiding, dismiss reasons, Back, nesting by tree and the OverlayScope.", de: "Was jede Ebene teilt: eine Darstellungsregel, eine Schichtenleiter, Ausblenden des Hintergrunds, Schließgründe, Zurück, Verschachtelung und der OverlayScope." },
    tileShape: "hero",
    tileWidth: 560,
    line: { en: "What every overlay shares: layers, one scrim, nesting", de: "Was jede Ebene teilt: Schichten, ein Schleier, Verschachtelung" },
    keywords: ["overlay", "scope", "layer", "scrim", "nested", "modal", "stack"],
    stage: { mode: "frame", height: 560, vp: "768" },
    controls: {},
    playground,
    tile: playground,
    code: () =>
      `<OverlayScope class="h-96 w-full">\n  <Dialog.Root bind:open>\n    <Dialog.Content>\n      …\n      <!-- the confirm is rendered inside the parent's Content -->\n      <Dialog.Root alert bind:open={confirmOpen}>…</Dialog.Root>\n    </Dialog.Content>\n  </Dialog.Root>\n</OverlayScope>`,
    codeScript: () => `import * as Dialog from "@aurora/svelte/dialog";\nlet open = $state(true);\nlet confirmOpen = $state(true);`,
    rules: [
      {
        good: goodNested,
        bad: badSibling,
        goodWhy: { en: "The confirm sits inside the form dialog's Content: one scrim, the parent steps back, Esc closes one layer.", de: "Die Rückfrage steht im Content des Formulardialogs: ein Schleier, der Elternteil tritt zurück, Esc schließt eine Ebene." },
        badWhy: { en: "A confirm beside the form dialog is a second modal over the first: two scrims and no step back.", de: "Eine Rückfrage neben dem Formulardialog ist ein zweites Modal über dem ersten: zwei Schleier, kein Zurücktreten." },
      },
    ],
    a11y: {
      role: "each overlay keeps its own role; a modal hides the page behind it with aria-hidden while open",
      focus: { en: "A modal traps focus and returns it on close; inside an OverlayScope nothing page-wide is trapped.", de: "Ein Modal hält den Fokus und gibt ihn beim Schließen zurück; in einem OverlayScope wird nichts seitenweit gefangen." },
      provedBy: ["packages/svelte/src/lib/components/ui/overlay/hide-outside.test.ts"],
    },
  };
</script>

<!-- A form dialog with its confirm open on top, inside a frame with a quiet page
     under the scrim: the parent has stepped back, one scrim shows. -->
{#snippet playground(_a?: Args)}
  <OverlayFrame page fit height="28rem">
    {#snippet children(to)}
      <Dialog.Root open>
        <Dialog.Content portal={to}>
          <Dialog.Header>
            <Dialog.Title>Edit customer</Dialog.Title>
            <Dialog.Description>Kranich Café · customer since 2024</Dialog.Description>
          </Dialog.Header>
          <FieldGroup label="Name" for="sc-ov-name">
            {#snippet children({ describedBy })}<Input id="sc-ov-name" value="Kranich Café" aria-describedby={describedBy} />{/snippet}
          </FieldGroup>
          <FieldGroup label="Billing email" for="sc-ov-mail">
            {#snippet children({ describedBy })}<Input id="sc-ov-mail" value="billing@example.test" aria-describedby={describedBy} />{/snippet}
          </FieldGroup>
          <Dialog.Root alert open>
            <Dialog.Footer>
              <Button variant="ghost" size="cta">Cancel</Button>
              <Button size="cta">Save</Button>
            </Dialog.Footer>
            <Dialog.Content portal={to} size="sm">
              <Dialog.Header>
                <Dialog.Title>Discard changes?</Dialog.Title>
                <Dialog.Description>Your edits to Kranich Café are lost.</Dialog.Description>
              </Dialog.Header>
              <Dialog.Footer>
                <Button variant="ghost" size="cta">Keep editing</Button>
                <Button variant="critical" size="cta">Discard changes</Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Root>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodNested()}<pre class="m-0 overflow-x-auto text-xs"><code>&lt;Dialog.Content&gt;
  …&lt;Dialog.Root&gt;confirm&lt;/Dialog.Root&gt;
&lt;/Dialog.Content&gt;</code></pre>{/snippet}
{#snippet badSibling()}<pre class="m-0 overflow-x-auto text-xs"><code>&lt;Dialog.Root&gt;…&lt;/Dialog.Root&gt;
&lt;Dialog.Root&gt;confirm&lt;/Dialog.Root&gt;</code></pre>{/snippet}
