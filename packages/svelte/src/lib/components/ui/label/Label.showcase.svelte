<script module lang="ts">
  import { Label } from "./index.js";
  import { Input } from "../input/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "label",
    title: "Label",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/label/label.svelte",
    importFrom: "@aurora/svelte/label",
    importName: "Label",
    line: { en: "Names a control; clicking it focuses the field", de: "Benennt ein Feld; Klick fokussiert es" },
    keywords: ["label", "form", "name", "optional", "beschriftung"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      text: { type: "text", default: "Verwendungszweck", label: { en: "label text", de: "Labeltext" } },
      optional: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) => `<Label for="zweck"${a["optional"] ? " optional" : ""}${a["disabled"] ? " disabled" : ""}>${a["text"] ?? "Verwendungszweck"}</Label>\n<Input id="zweck"${a["disabled"] ? " disabled" : ""} />`,
    codeScript: () => `import { Input } from "@aurora/svelte/input";`,
    rules: [
      {
        good: goodGroup,
        bad: badPlaceholder,
        goodWhy: { en: "A visible label above the field, tied to it by for / id.", de: "Ein sichtbares Label über dem Feld, per for / id verbunden." },
        badWhy: { en: "A placeholder as the only name vanishes the moment someone types.", de: "Ein Platzhalter als einziger Name verschwindet, sobald jemand tippt." },
      },
    ],
    a11y: {
      role: "label (for → the control's id)",
      focus: { en: "Not focusable itself; a click moves focus to its control.", de: "Selbst nicht fokussierbar; ein Klick bringt den Fokus auf sein Feld." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="flex w-full flex-col gap-1.5 {CARD_SURFACE} p-4">
    <Label for="sc-label-field" optional={Boolean(a.optional)} disabled={Boolean(a.disabled)}>{a.text || "Verwendungszweck"}</Label>
    <Input id="sc-label-field" placeholder="z. B. Beitrag 2026" disabled={Boolean(a.disabled)} />
  </div>
{/snippet}
{#snippet goodGroup()}<div class="flex w-60 max-w-full flex-col gap-1.5"><Label for="sc-l-good">Verwendungszweck</Label><Input id="sc-l-good" value="Beitrag 2026" /></div>{/snippet}
{#snippet badPlaceholder()}<div class="w-60 max-w-full"><Input placeholder="Verwendungszweck" aria-label="Verwendungszweck" /></div>{/snippet}
<!-- The wall shows the label's own state: an optional field's quiet mark. -->
{#snippet tile()}{@render playground({ text: "Notiz für die Kasse", optional: true })}{/snippet}
