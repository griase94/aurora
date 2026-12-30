<script module lang="ts">
  import * as Dialog from "./index.js";
  import { Button } from "../button/index.js";
  import { Input } from "../input/index.js";
  import { FieldGroup } from "../field-group/index.js";
  import OverlayFrame from "./OverlayFrame.svelte";
  import { TONES, type Tone } from "../_shared/tone.js";
  import Tag from "@lucide/svelte/icons/tag";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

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
      title: { type: "text", default: "Rename category" },
      icon: { type: "boolean", default: false, label: { en: "icon in the header", de: "Icon im Kopf" } },
      tone: { type: "select", options: [...TONES], default: "brand", label: { en: "the icon's tone", de: "Farbton des Icons" }, only: { key: "icon", is: true, why: { en: "the tile stands there with an icon only", de: "die Kachel gibt es nur mit Icon" } } },
      showCloseButton: { type: "boolean", default: true },
    },
    playground,
    tile,
    code: (a) =>
      `<Dialog.Root bind:open>\n  <Dialog.Content${a["size"] ? ` size="${a["size"]}"` : ""}${a["placement"] === "top" ? ` placement="top"` : ""}${a["presentation"] && a["presentation"] !== "auto" ? ` presentation="${a["presentation"]}"` : ""}${a["showCloseButton"] === false ? " showCloseButton={false}" : ""}>\n    <Dialog.Header${a["icon"] ? ` icon={Tag}${a["tone"] && a["tone"] !== "brand" ? ` tone="${a["tone"]}"` : ""}` : ""}>\n      <Dialog.Title>${a["title"] ?? "Rename category"}</Dialog.Title>\n      <Dialog.Description>The new name applies to every booking at once.</Dialog.Description>\n    </Dialog.Header>\n    <FieldGroup label="Name" for="name">…</FieldGroup>\n    <Dialog.Footer>\n      <Button variant="ghost" size="cta" onclick={() => (open = false)}>Cancel</Button>\n      <Button size="cta">Rename</Button>\n    </Dialog.Footer>\n  </Dialog.Content>\n</Dialog.Root>`,
    codeScript: (a) => `import { Button } from "@aurora/svelte/button";\nimport { FieldGroup } from "@aurora/svelte/field-group";\n${a["icon"] ? `import Tag from "@lucide/svelte/icons/tag";\n` : ""}let open = $state(true);`,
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
        badWhy: { en: "'Edit' that opens three unrelated questions: a dialog holds one decision.", de: "„Bearbeiten“, das drei fremde Fragen öffnet: ein Dialog hält eine Entscheidung." },
      },
      {
        good: goodFoot,
        bad: badFoot,
        goodWhy: { en: "The footer: a quiet way out, then the verb that commits.", de: "Der Fuß: ein leiser Ausweg, dann das Verb, das festlegt." },
        badWhy: { en: "'No' and 'OK': nobody knows what OK will do.", de: "„Nein“ und „OK“: niemand weiß, was OK tun wird." },
      },
    ],
    a11y: {
      role: "dialog (aria-modal), labelled by its Title, described by its Description; the page behind is aria-hidden while it is open",
      focus: { en: "Moves into the dialog on open, back to the trigger on close.", de: "Geht beim Öffnen in den Dialog, beim Schließen zurück zum Auslöser." },
      hit: { en: "The kit CloseButton: 32 px to the eye, 44 px to the finger.", de: "Der Kit-CloseButton: 32 px fürs Auge, 44 px für den Finger." },
      provedBy: ["packages/svelte/src/lib/components/ui/dialog/dialog.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant="secondary" onclick={() => set(true)}>Rename category…</Button>
      <Dialog.Root {open} onOpenChange={set}>
        <Dialog.Content size={a.size as never} placement={a.placement === "top" ? "top" : "center"} presentation={(a.presentation as "auto" | "centered" | "docked" | "fullscreen") || "auto"} showCloseButton={a.showCloseButton !== false}>
          <Dialog.Header icon={a.icon ? Tag : undefined} tone={a.tone as Tone}>
            <Dialog.Title>{a.title || "Rename category"}</Dialog.Title>
            <Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
          </Dialog.Header>
          <FieldGroup label="Name" for="sc-dlg-name">
            {#snippet children({ describedBy })}<Input id="sc-dlg-name" value="Seeds and seedlings" aria-describedby={describedBy} />{/snippet}
          </FieldGroup>
          <Dialog.Footer>
            <Button variant="ghost" size="cta" onclick={() => set(false)}>Cancel</Button>
            <Button size="cta" onclick={() => set(false)}>Rename</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <OverlayFrame page fit height="19rem">
    {#snippet children(to)}
      <Dialog.Root open>
        <Dialog.Content size="sm" portal={to}>
          <Dialog.Header>
            <Dialog.Title>Rename category</Dialog.Title>
            <Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
          </Dialog.Header>
          <Input value="Seeds and seedlings" aria-label="Name" />
          <Dialog.Footer>
            <Button variant="ghost" size="cta">Cancel</Button>
            <Button size="cta">Rename</Button>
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
        <Button variant="secondary" onclick={() => set("Rename category")}>Rename category…</Button>
        <Button variant="secondary" onclick={() => set("Replace receipt")}>Replace receipt…</Button>
        <Button variant="critical-subtle" onclick={() => set("Anonymise member")}>Anonymise member…</Button>
      </div>
      <Dialog.Root open={what !== ""} onOpenChange={(o) => !o && set("")}>
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>{what}</Dialog.Title>
            <Dialog.Description>Ask first, then act: that is what the three dots promise.</Dialog.Description>
          </Dialog.Header>
          <Dialog.Footer>
            <Button variant="ghost" size="cta" onclick={() => set("")}>Close</Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodName()}<Button variant="secondary">Rename category…</Button>{/snippet}
{#snippet badName()}<Button variant="secondary">Edit</Button>{/snippet}
{#snippet goodFoot()}<div class="flex flex-wrap gap-2"><Button variant="ghost">Cancel</Button><Button>Rename</Button></div>{/snippet}
{#snippet badFoot()}<div class="flex flex-wrap gap-2"><Button variant="secondary">No</Button><Button>OK</Button></div>{/snippet}
