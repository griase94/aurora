<script module lang="ts">
  import { SelectionBar, SelectionBarMessagesProvider } from "./index.js";
  import { selectionBarMessagesDe } from "../../../locales/de/selection-bar";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const TOTAL = 4;

  export const entry: ShowcaseEntry = {
    id: "selection-bar",
    title: "SelectionBar",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.svelte",
    importFrom: "@aurora/svelte/selection-bar",
    importName: "SelectionBar",
    parts: ["selection-bar-messages-provider"],
    partSelectors: { "selection-bar-messages-provider": '[data-slot="selection-count"]' },
    partNotes: {
      "selection-bar-messages-provider": {
        en: "No visible form: it hands the bar its words, so the count it announces (outlined) reads in the page's own language.",
        de: "Keine sichtbare Form: es gibt der Leiste ihre Worte, damit die Zahl, die sie ansagt (umrandet), in der Sprache der Seite steht.",
      },
    },
    tileShape: "wide",
    tileWidth: 640,
    line: { en: "Act on the selected rows, in one honest commit", de: "Auf ausgewählte Zeilen wirken, in einem ehrlichen Schritt" },
    summary: {
      en: "The canonical bar for acting on selected rows: a select-all, the count, page-owned extras and one commit the page words and colours. It sits inline in the flow or docked.",
      de: "Die kanonische Leiste für ausgewählte Zeilen: Alle auswählen, die Anzahl, Extras der Seite und ein Abschluss, den die Seite benennt und färbt. Sie steht im Fluss oder angedockt.",
    },
    keywords: ["selection", "bulk", "select all", "commit", "rows", "auswahl", "erstattet"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      count: { type: "number", default: 2, min: 0, max: TOTAL, step: 1 },
      submitting: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<SelectionBarMessagesProvider messages={selectionBarMessagesDe}>\n  <SelectionBar\n    count={selected.length}\n    commitLabel={\`\${selected.length} als erstattet markieren\`}\n    commitVariant="success"\n    selectAll={{ checked: all, indeterminate: some, label: "Alle", onchange: toggleAll }}${a["submitting"] ? "\n    submitting" : ""}\n    oncommit={markReimbursed}\n    onexit={() => (selected = [])}\n  >\n    {#snippet gate()}Wähl erst eine Auslage aus.{/snippet}\n  </SelectionBar>\n</SelectionBarMessagesProvider>`,
    codeScript: () =>
      `import { SelectionBarMessagesProvider } from "@aurora/svelte/selection-bar";\nimport { selectionBarMessagesDe } from "@aurora/svelte/locales/de";\nconst ids = ["a-41", "a-42", "a-43"];\nlet selected = $state<string[]>(["a-41", "a-42"]);\nconst all = $derived(selected.length === ids.length);\nconst some = $derived(selected.length > 0 && !all);\nfunction toggleAll() {\n  selected = all ? [] : [...ids];\n}\nfunction markReimbursed() {}`,
    a11y: {
      role: "group, labelled; the count is a polite status",
      focus: { en: "Select-all, extras, commit, then the exit. Escape leaves selection mode, except from a field or menu.", de: "Alle auswählen, Extras, Bestätigen, dann Verlassen. Escape verlässt den Auswahlmodus, außer aus einem Feld oder Menü." },
      provedBy: ["packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.test.ts"],
    },
  };
</script>

{#snippet gate()}Wähl erst eine Auslage aus.{/snippet}
{#snippet playground(a: Args)}
  {@const n = Math.min(Math.max(Number(a.count ?? 2), 0), TOTAL)}
  <div class="w-full {CARD_SURFACE} p-3" lang="de">
    <SelectionBarMessagesProvider messages={selectionBarMessagesDe}>
      <SelectionBar
        count={n}
        commitLabel={n ? `${n} als erstattet markieren` : "Als erstattet markieren"}
        commitVariant="success"
        selectAll={{ checked: n === TOTAL, indeterminate: n > 0 && n < TOTAL, label: "Alle", onchange: () => {} }}
        submitting={Boolean(a.submitting)}
        {gate}
        escape={false}
        oncommit={() => {}}
        onexit={() => {}}
      />
    </SelectionBarMessagesProvider>
  </div>
{/snippet}
