<script module lang="ts">
  import { ErrorSummary, ErrorSummaryEcho, FieldMessagesProvider, type ErrorSummaryItem } from "./index.js";
  import { fieldMessagesDe } from "../../../locales/de/field-messages.js";
  import { FieldGroup } from "../field-group/index.js";
  import { Input } from "../input/index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { IBAN_ZU_KURZ } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { Callout } from "../callout/index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const ALL: ErrorSummaryItem[] = [
    { key: "name", label: "Name", message: "Sag uns, wie du heißt.", target: "sc-es-name" },
    { key: "iban", label: "IBAN", message: IBAN_ZU_KURZ.error, target: "sc-es-iban" },
    { key: "betrag", label: "Betrag", message: "Gib einen Betrag über 0 € ein.", target: "sc-es-betrag" },
  ];

  export const entry: ShowcaseEntry = {
    id: "error-summary",
    title: "ErrorSummary",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/field-messages/ErrorSummary.svelte",
    importFrom: "@aurora/svelte/field-messages",
    importName: "ErrorSummary",
    parts: ["field-messages-provider"],
    partSelectors: { "field-messages-provider": '[data-slot="error-summary"]' },
    partNotes: {
      "field-messages-provider": {
        en: "FieldMessagesProvider has no visible form: it hands ErrorSummary below, and the fields, the words they speak.",
        de: "FieldMessagesProvider hat keine sichtbare Form: es gibt ErrorSummary unten und den Feldern die Worte, die sie sprechen.",
      },
    },
    tileShape: "hero",
    tileWidth: 520,
    line: { en: "After a refused submit: every gap, linked to its field", de: "Nach abgelehntem Absenden: jede Lücke, verlinkt" },
    keywords: ["error", "summary", "validation", "form", "fehler", "submit", "gaps"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      count: { type: "number", default: 3, min: 1, max: 3, label: { en: "gaps", de: "Lücken" } },
    },
    playground,
    tile,
    code: () =>
      `<FieldMessagesProvider messages={fieldMessagesDe}>\n  <form novalidate>\n    <ErrorSummary {items} />\n    …\n    <ErrorSummaryEcho count={items.length} />\n  </form>\n</FieldMessagesProvider>`,
    codeScript: () =>
      `import { ErrorSummaryEcho, FieldMessagesProvider } from "@aurora/svelte/field-messages";\nimport { fieldMessagesDe } from "@aurora/svelte/locales/de";\nconst items = [{ key: "iban", label: "IBAN", message: "Die IBAN hat 22 Zeichen, hier sind es 21.", target: "iban" }];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "After a refused submit, every gap is a link that jumps to its field.", de: "Nach einem abgewiesenen Absenden ist jede Lücke ein Link, der zu ihrem Feld springt." },
        badWhy: { en: "A banner that names nothing: the person hunts the form for what „your entries“ means.", de: "Ein Banner, das nichts nennt: Die Person sucht im Formular, was „deine Eingaben“ meint." },
      },
    ],
    a11y: {
      role: "an alert region with a heading and a list of in-page links",
      focus: {
        en: "A link moves focus to its field and scrolls it to the middle; a refused submit announces the heading once.",
        de: "Ein Link setzt den Fokus in sein Feld und rollt es in die Mitte; ein abgelehntes Absenden sagt die Überschrift einmal an.",
      },
    },
  };
</script>

<!-- `id` prefixes every field id, so the stage and the rule's Do figure on
     one page never share one (sc-es-name twice; the summary's links and
     the labels resolved to the first copy). The IBAN field holds the value
     its message talks about (an empty field said "hier sind es 21"). -->
{#snippet form(items: ErrorSummaryItem[], id = "")}
  {@const own = items.map((i) => ({ ...i, target: id + i.target }))}
  <FieldMessagesProvider messages={fieldMessagesDe}>
    <form class="flex w-full flex-col gap-4 {CARD_SURFACE} p-4" novalidate onsubmit={(e) => e.preventDefault()}>
      <ErrorSummary items={own} />
      <div class="grid gap-3 sm:grid-cols-2">
        {#each ALL as item (item.key)}
          {@const bad = items.some((i) => i.key === item.key)}
          <FieldGroup label={item.label} for={id + item.target} error={bad ? item.message : undefined}>
            {#snippet children({ describedBy, invalid })}<Input id={id + item.target} value={item.key === "iban" ? IBAN_ZU_KURZ.value : ""} aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}
          </FieldGroup>
        {/each}
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <Button type="submit" size="cta">Auslage einreichen</Button>
        <ErrorSummaryEcho count={items.length} />
      </div>
    </form>
  </FieldMessagesProvider>
{/snippet}
{#snippet playground(a: Args)}{@render form(ALL.slice(0, Math.max(1, Math.min(3, Number(a.count ?? 3)))))}{/snippet}
{#snippet tile()}{@render form(ALL.slice(0, 2), "tile-")}{/snippet}
{#snippet ruleDo()}{@render form(ALL.slice(0, 2), "rule-0-")}{/snippet}
{#snippet ruleDont()}<div class="w-full max-w-md"><Callout tone="critical" title="Bitte prüfe deine Eingaben." /></div>{/snippet}
