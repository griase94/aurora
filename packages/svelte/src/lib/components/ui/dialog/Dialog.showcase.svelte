<script module lang="ts">
  import * as Dialog from "./index.js";
  import { Button } from "../button/index.js";
  import { Input } from "../input/index.js";
  import { FieldGroup } from "../field-group/index.js";
  import OverlayFrame from "./OverlayFrame.svelte";
  import { FRAMED } from "../overlay-motion/framed";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "dialog",
    title: "Dialog",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/dialog/dialog.svelte",
    importFrom: "@aurora/svelte/dialog",
    importName: "Dialog",
    importNamespace: true,
    tileShape: "hero",
    tileWidth: 560,
    line: { en: "A modal layer for one decision; docked on a phone", de: "Eine modale Ebene für eine Entscheidung" },
    keywords: ["modal", "dialog", "popup", "overlay", "window", "fenster"],
    // At 768 where the screen has room: a centred dialog over the page, as the app shows it from sm up, whole in the first screen.
    stage: { mode: "frame", height: 600, vp: "768" },
    controls: {
      size: { type: "select", options: ["sm", "md", "lg"], default: "md", fromTv: true },
      placement: { type: "select", options: ["center", "top"], default: "center" },
      title: { type: "text", default: "Kategorie umbenennen" },
      showCloseButton: { type: "boolean", default: true },
    },
    playground,
    tile,
    code: (a) =>
      `<Dialog.Root bind:open>\n  <Dialog.Content${a["size"] ? ` size="${a["size"]}"` : ""}${a["placement"] === "top" ? ` placement="top"` : ""}${a["showCloseButton"] === false ? " showCloseButton={false}" : ""}>\n    <Dialog.Header>\n      <Dialog.Title>${a["title"] ?? "Kategorie umbenennen"}</Dialog.Title>\n      <Dialog.Description>Der neue Name gilt ab sofort in allen Buchungen.</Dialog.Description>\n    </Dialog.Header>\n    <FieldGroup label="Name" for="name">…</FieldGroup>\n    <Dialog.Footer>\n      <Button variant="ghost" size="cta" onclick={() => (open = false)}>Abbrechen</Button>\n      <Button size="cta">Umbenennen</Button>\n    </Dialog.Footer>\n  </Dialog.Content>\n</Dialog.Root>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";\nimport { FieldGroup } from "@aurora/svelte/field-group";\nlet open = $state(true);`,
    demos: [
      {
        id: "triggers",
        title: { en: "Triggers that promise a layer", de: "Auslöser, die eine Ebene versprechen" },
        note: { en: "The ellipsis says: this opens something that asks you first.", de: "Die Auslassungspunkte sagen: das öffnet etwas, das erst fragt." },
        render: triggers,
      },
    ],
    rules: [
      {
        good: goodName,
        bad: badName,
        goodWhy: { en: "The trigger names the decision and ends in an ellipsis; the footer repeats the verb.", de: "Der Auslöser nennt die Entscheidung und endet mit Auslassungspunkten; der Fuß wiederholt das Verb." },
        badWhy: { en: "'Bearbeiten' that opens three unrelated questions: a dialog holds one decision.", de: "„Bearbeiten“, das drei fremde Fragen öffnet: ein Dialog hält eine Entscheidung." },
      },
      {
        good: goodFoot,
        bad: badFoot,
        goodWhy: { en: "The footer: a quiet way out, then the verb that commits.", de: "Der Fuß: ein leiser Ausweg, dann das Verb, das festlegt." },
        badWhy: { en: "'Nein' and 'OK': nobody knows what OK will do.", de: "„Nein“ und „OK“: niemand weiß, was OK tun wird." },
      },
    ],
    a11y: {
      role: "dialog (aria-modal), labelled by its Title, described by its Description",
      focus: { en: "Moves into the dialog on open, back to the trigger on close.", de: "Geht beim Öffnen in den Dialog, beim Schließen zurück zum Auslöser." },
      hit: { en: "The kit CloseButton: 32 px to the eye, 44 px to the finger.", de: "Der Kit-CloseButton: 32 px fürs Auge, 44 px für den Finger." },
      provedBy: ["packages/svelte/src/lib/components/ui/dialog/dialog.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant="secondary" onclick={() => set(true)}>Kategorie umbenennen…</Button>
      <Dialog.Root {open} onOpenChange={set}>
        <Dialog.Content size={a.size as never} placement={a.placement === "top" ? "top" : "center"} showCloseButton={a.showCloseButton !== false}>
          <Dialog.Header>
            <Dialog.Title>{a.title || "Kategorie umbenennen"}</Dialog.Title>
            <Dialog.Description>Der neue Name gilt ab sofort in allen Buchungen.</Dialog.Description>
          </Dialog.Header>
          <FieldGroup label="Name" for="sc-dlg-name">
            {#snippet children({ describedBy })}<Input id="sc-dlg-name" value="Saatgut & Jungpflanzen" aria-describedby={describedBy} />{/snippet}
          </FieldGroup>
          <Dialog.Footer>
            <Button variant="ghost" size="cta" onclick={() => set(false)}>Abbrechen</Button>
            <Button size="cta" onclick={() => set(false)}>Umbenennen</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <OverlayFrame page height="19rem">
    {#snippet children(to)}
      <Dialog.Root open>
        <Dialog.Content size="sm" portalProps={{ to }} {...FRAMED}>
          <Dialog.Header>
            <Dialog.Title>Kategorie umbenennen</Dialog.Title>
            <Dialog.Description>Der neue Name gilt ab sofort in allen Buchungen.</Dialog.Description>
          </Dialog.Header>
          <Input value="Saatgut & Jungpflanzen" aria-label="Name" />
          <Dialog.Footer>
            <Button variant="ghost" size="cta">Abbrechen</Button>
            <Button size="cta">Umbenennen</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </OverlayFrame>
{/snippet}
<!-- The triggers keep their promise: each opens the layer its ellipsis
     announces, instead of a live button that does nothing. -->
{#snippet triggers()}
  <Stateful initial="">
    {#snippet children(what, set)}
      <div class="flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" onclick={() => set("Kategorie umbenennen")}>Kategorie umbenennen…</Button>
        <Button variant="secondary" onclick={() => set("Beleg ersetzen")}>Beleg ersetzen…</Button>
        <Button variant="critical-subtle" onclick={() => set("Mitglied pseudonymisieren")}>Mitglied pseudonymisieren…</Button>
      </div>
      <Dialog.Root open={what !== ""} onOpenChange={(o) => !o && set("")}>
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>{what}</Dialog.Title>
            <Dialog.Description>Erst fragen, dann handeln: Das versprechen die drei Punkte.</Dialog.Description>
          </Dialog.Header>
          <Dialog.Footer>
            <Button variant="ghost" size="cta" onclick={() => set("")}>Schließen</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodName()}<Button variant="secondary">Kategorie umbenennen…</Button>{/snippet}
{#snippet badName()}<Button variant="secondary">Bearbeiten</Button>{/snippet}
{#snippet goodFoot()}<div class="flex flex-wrap gap-2"><Button variant="ghost">Abbrechen</Button><Button>Umbenennen</Button></div>{/snippet}
{#snippet badFoot()}<div class="flex flex-wrap gap-2"><Button variant="secondary">Nein</Button><Button>OK</Button></div>{/snippet}
