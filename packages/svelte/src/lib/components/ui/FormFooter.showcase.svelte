<script module lang="ts">
  import FormFooter from "./FormFooter.svelte";
  import { Button } from "./button/index.js";
  import { CARD_SURFACE } from "./card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "form-footer",
    title: "FormFooter",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
    importFrom: "@aurora/svelte/form-footer",
    importName: "FormFooter",
    tileShape: "wide",
    tileWidth: 520,
    line: { en: "What is missing, and a submit that is gated, never dead", de: "Was fehlt, und ein Knopf, der wartet, nie tot ist" },
    keywords: ["form", "footer", "submit", "missing", "gated", "speichern", "validation"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      missing: { type: "boolean", default: true, label: { en: "gaps", de: "Lücken" } },
      error: { type: "boolean", default: false, label: { en: "server error", de: "Serverfehler" } },
      submitting: { type: "boolean", default: false },
      secondary: { type: "boolean", default: false, label: { en: "secondary action", de: "zweite Aktion" } },
      layout: { type: "select", options: ["stack", "stack-reverse", "inline"], default: "stack", label: { en: "phone layout", de: "Handy-Layout" } },
    },
    playground,
    code: (a) =>
      `<FormFooter${a["missing"] === false ? "" : ' missing={["Kategorie", "Beleg"]}'}${a["error"] ? ' nonFieldError={{ severity: "critical", message: "Speichern ging nicht durch. Versuch es noch einmal." }}' : ""}${a["submitting"] ? " submitting" : ""}${a["secondary"] && (a["layout"] === "inline" || a["layout"] === "stack-reverse") ? ` layout="${a["layout"]}"` : ""} submitLabel="Auslage buchen"${a["secondary"] ? ">\n  {#snippet secondary()}<Button type=\"button\" variant=\"outline\" size=\"cta\">Abbrechen</Button>{/snippet}\n</FormFooter>" : " />"}`,
    codeScript: (a) => (a["secondary"] ? `import { Button } from "@aurora/svelte/button";` : ""),
    rules: [
      {
        good: goodExplain,
        bad: badDisabled,
        goodWhy: { en: "The submit is gated, stays reachable, and the line says what is missing; a press jumps to the gap.", de: "Der Knopf wartet, bleibt erreichbar, und die Zeile sagt, was fehlt; ein Druck springt zur Lücke." },
        badWhy: { en: "A disabled submit that cannot say why, and that a keyboard never reaches.", de: "Ein deaktivierter Knopf, der nicht sagen kann, warum, und den die Tastatur nie erreicht." },
      },
    ],
    a11y: {
      role: "group: a gated submit + its reason (polite)",
      focus: { en: "A press with gaps moves focus to the first one: its target, or the first field marked data-missing.", de: "Ein Druck mit Lücken setzt den Fokus in die erste: ihr Ziel oder das erste Feld mit data-missing." },
    },
  };
</script>

{#snippet cancel()}<Button type="button" variant="outline" size="cta">Abbrechen</Button>{/snippet}
{#snippet playground(a: Args)}
  <form class="w-full {CARD_SURFACE} px-4 pb-4" onsubmit={(e) => e.preventDefault()}>
    <FormFooter
      missing={a.missing === false ? [] : ["Kategorie", "Beleg"]}
      nonFieldError={a.error ? { severity: "critical", message: "Speichern ging nicht durch. Versuch es noch einmal." } : undefined}
      submitting={Boolean(a.submitting)}
      submitLabel="Auslage buchen"
      layout={a.layout === "inline" || a.layout === "stack-reverse" ? a.layout : "stack"}
      secondary={a.secondary ? cancel : undefined}
    />
  </form>
{/snippet}
{#snippet goodExplain()}
  <form class="w-full max-w-md {CARD_SURFACE} px-4 pb-4" onsubmit={(e) => e.preventDefault()}><FormFooter missing={["Kategorie"]} submitLabel="Buchen" /></form>
{/snippet}
{#snippet badDisabled()}
  <div class="flex w-full max-w-md {CARD_SURFACE} p-4"><Button size="cta" disabled>Buchen</Button></div>
{/snippet}
