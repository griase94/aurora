<script module lang="ts">
  import { Checkbox, CheckboxRow } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "checkbox",
    title: "Checkbox",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.svelte",
    importFrom: "@aurora/svelte/checkbox",
    importName: "Checkbox",
    parts: ["checkbox-row"],
    line: { en: "A real checkbox under a kit surface", de: "Eine echte Checkbox unter einer Kit-Fläche" },
    keywords: ["check", "tick", "agree", "consent", "haken"],
    controls: {
      text: { type: "text", default: "Zuwendungsbestätigung per Mail schicken", label: { en: "visible label (children)", de: "sichtbares Label (children)" } },
      checked: { type: "boolean", default: true },
      size: { type: "select", options: ["md", "sm"], default: "md" },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<Checkbox bind:checked${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["disabled"] ? " disabled" : ""}>${a["text"] ?? "Zuwendungsbestätigung per Mail schicken"}</Checkbox>`,
    codeScript: (a) => `let checked = $state(${a["checked"] === false ? "false" : "true"});`,
    demos: [
      {
        id: "list",
        title: { en: "A checklist before approving", de: "Eine Prüfliste vor dem Freigeben" },
        note: {
          en: "The visible label is the children, and the whole row is the target. The label prop only names a box with no text beside it, like a cell in a grid.",
          de: "Das sichtbare Label sind die children, und die ganze Zeile ist das Ziel. Die Prop label benennt nur einen Kasten ohne Text daneben, etwa in einer Rasterzelle.",
        },
        render: list,
      },
      {
        id: "row",
        title: { en: "CheckboxRow: a labelled list that holds the control height", de: "CheckboxRow: eine beschriftete Liste mit der Steuerhöhe" },
        note: {
          en: "CheckboxRow owns the row: box, visible label, optional description, the whole row as the target, at least 44 px tall under a coarse pointer. The disabled row keeps its label in the quiet ink.",
          de: "CheckboxRow besitzt die Zeile: Kasten, sichtbares Label, optionale Beschreibung, die ganze Zeile als Ziel, unter einem groben Zeiger mindestens 44 px hoch. Die gesperrte Zeile behält ihr Label in der ruhigen Tinte.",
        },
        render: rowList,
      },
    ],
    matrix: { prop: "checked", rows: ["off", "on"], states: ["rest", "hover", "focus", "disabled"], cell },
    a11y: {
      role: "checkbox (native input)",
      focus: { en: "The ring draws round the box, not the label.", de: "Der Ring liegt um den Kasten, nicht um das Label." },
      hit: { en: "The whole label row is the target.", de: "Die ganze Labelzeile ist das Ziel." },
      provedBy: ["packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={Boolean(a.checked)}>
    {#snippet children(v, set)}
      <Checkbox checked={v} onCheckedChange={set} size={a.size as never} disabled={Boolean(a.disabled)}>{a.text || "Zuwendungsbestätigung per Mail schicken"}</Checkbox>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet cell(v: string, s: string)}
  <Checkbox checked={v === "on"} disabled={s === "disabled"}>Beleg liegt vor</Checkbox>
{/snippet}
{#snippet list()}
  <div class="flex w-full max-w-sm flex-col gap-2 {CARD_SURFACE} p-4">
    <Checkbox checked>Beleg liegt vor</Checkbox>
    <Checkbox checked>Betrag stimmt mit der Quittung</Checkbox>
    <Checkbox>Zuwendungsbestätigung per Mail schicken</Checkbox>
  </div>
{/snippet}
{#snippet rowList()}
  <div class="flex w-full max-w-sm flex-col {CARD_SURFACE} p-2">
    <CheckboxRow checked label="Zuwendungsbestätigung per Mail" />
    <CheckboxRow label="Monatsübersicht" description="Am ersten Montag des Monats, höchstens einmal." />
    <CheckboxRow disabled label="Sicherheitsmeldungen (vom Vorstand festgelegt)" />
  </div>
{/snippet}
