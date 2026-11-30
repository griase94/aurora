<script module lang="ts">
  import { ErrorSummaryEcho, FieldMessagesProvider } from "./index.js";
  import { fieldMessagesDe } from "../../../locales/de/field-messages.js";
  import { Button } from "../button/index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "error-summary-echo",
    title: "ErrorSummaryEcho",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/field-messages/ErrorSummaryEcho.svelte",
    importFrom: "@aurora/svelte/field-messages",
    importName: "ErrorSummaryEcho",
    summary: {
      en: "The submit row's one line after a refused submit: the same count as the ErrorSummary, in its critical Tone, and where the list is. It replaces the amber gate line, so the two never disagree; not a live region, because the summary already announced the refusal.",
      de: "Die eine Zeile der Absende-Reihe nach einem abgelehnten Absenden: dieselbe Zahl wie die ErrorSummary, in ihrem kritischen Ton, und wo die Liste steht. Sie ersetzt die bernsteinfarbene Gate-Zeile, damit beide nie widersprechen; keine Live-Region, die Summary hat die Ablehnung schon angesagt.",
    },
    line: { en: "Beside the submit: how many gaps, and where the list is", de: "Neben dem Absenden: wie viele Lücken, und wo die Liste steht" },
    keywords: ["error", "submit", "gate", "count", "echo", "fehler"],
    stage: { mode: "inline", width: "wide", maxZoom: 1.2 },
    controls: {
      count: { type: "number", default: 2, min: 1, max: 9, label: { en: "gaps", de: "Lücken" } },
      text: { type: "text", default: "", label: { en: "own sentence (a failed send)", de: "eigener Satz (Senden fehlgeschlagen)" } },
    },
    playground,
    code: (a) => (a["text"] ? `<ErrorSummaryEcho text="${a["text"]}" />` : `<ErrorSummaryEcho count={${a["count"] ?? 2}} />`),
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Beside the submit, the count of what the summary at the top lists, so the person at the button knows.", de: "Neben dem Absenden die Zahl dessen, was die Liste oben nennt, damit die Person am Knopf es weiß." },
        badWhy: { en: "A disabled submit with nothing beside it: the person at the bottom of the form never learns why.", de: "Ein deaktivierter Knopf ohne etwas daneben: Die Person unten im Formular erfährt nie, warum." },
      },
    ],
    a11y: {
      role: "plain text with an icon; not a live region",
      focus: { en: "Not focusable; the ErrorSummary above holds the links.", de: "Nicht fokussierbar; die ErrorSummary darüber hält die Links." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <FieldMessagesProvider messages={fieldMessagesDe}>
    <div class="flex flex-wrap items-center gap-3">
      <Button size="cta">Auslage einreichen</Button>
      <ErrorSummaryEcho count={Number(a.count ?? 2)} text={a.text ? String(a.text) : undefined} />
    </div>
  </FieldMessagesProvider>
{/snippet}
{#snippet ruleDo()}{@render playground({ count: 2 })}{/snippet}
{#snippet ruleDont()}<div class="flex flex-wrap items-center gap-3"><Button size="cta" disabled>Auslage einreichen</Button></div>{/snippet}
