<script module lang="ts">
  import { ToastSpecimen } from "./index.js";
  import ToastFire from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/ToastFire.svelte";
  import { Callout } from "../callout/index.js";
  import OctagonAlertIcon from "@lucide/svelte/icons/octagon-alert";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const MSG: Record<string, [string, string]> = {
    success: ["Beitrag gebucht", "69,00 € von Anna Huber, 2026"],
    info: ["Der Export läuft", "Du kriegst eine Mail, sobald er fertig ist."],
    warning: ["Beleg fehlt noch", "Ohne Beleg kann die Auslage nicht erstattet werden."],
    error: ["Die IBAN fehlt", "Trag sie beim Mitglied ein, dann klappt die Erstattung."],
  };

  export const entry: ShowcaseEntry = {
    id: "toaster",
    title: "Toaster",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/sonner/sonner.svelte",
    importFrom: "@aurora/svelte/sonner",
    importName: "Toaster",
    tileShape: "poster",
    tileWidth: 420,
    line: { en: "A short confirmation after an action, with undo", de: "Eine kurze Bestätigung nach einer Handlung" },
    keywords: ["toast", "snackbar", "notification", "sonner", "undo", "meldung", "rückgängig"],
    stage: { mode: "frame", height: 460 },
    controls: {
      kind: { type: "select", options: Object.keys(MSG), default: "success" },
    },
    playground,
    tile,
    code: (a) => {
      const k = (a["kind"] as string) ?? "success";
      return `<!-- Once, in the root layout: -->\n<Toaster />\n\n<Button onclick={() => toast.${k}("${MSG[k]![0]}", { description: "${MSG[k]![1]}" })}>\n  Beitrag buchen\n</Button>`;
    },
    codeScript: () => `import { toast } from "svelte-sonner";\nimport { Button } from "@aurora/svelte/button";`,
    demos: [
      {
        id: "faces",
        title: { en: "Every kind, standing still", de: "Jede Art, ruhig gestellt" },
        note: { en: "Success, info, warning, error and the undo snack, each with its tone's mark and a named close.", de: "Erfolg, Hinweis, Warnung, Fehler und der Rückgängig-Snack, jeder mit dem Zeichen seines Tons und einem benannten Schließen." },
        render: faces,
      },
    ],
    rules: [
      {
        good: goodAfter,
        bad: badError,
        goodWhy: { en: "An error that needs the reader stays on the page, in a Callout, until it is fixed.", de: "Ein Fehler, der jemanden braucht, bleibt auf der Seite, in einem Callout, bis er behoben ist." },
        badWhy: { en: "The same error as a toast is gone after a few seconds, before anyone could act on it. Toasts are for what worked.", de: "Derselbe Fehler als Toast ist nach Sekunden weg, bevor jemand handeln konnte. Toasts sind für das, was geklappt hat." },
      },
    ],
    a11y: {
      role: "a polite status region (svelte-sonner); errors and warnings stay longer",
      focus: { en: "Toasts never take focus. Anything undoable also has a way back that does not depend on catching the toast.", de: "Toasts nehmen nie den Fokus. Alles Rückgängig-Machbare hat auch einen Weg, der nicht vom Erwischen des Toasts abhängt." },
    },
  };
</script>

{#snippet playground(a: Args)}
  {#key a.kind}
    <ToastFire kind={String(a.kind)} message={MSG[String(a.kind)]![0]} description={MSG[String(a.kind)]![1]} label="Beitrag buchen" />
  {/key}
{/snippet}
{#snippet tile()}<div class="w-full"><ToastSpecimen position="bottom-center" /></div>{/snippet}
{#snippet faces()}<div class="mx-auto w-full max-w-md"><ToastSpecimen position="bottom-center" /></div>{/snippet}
{#snippet goodAfter()}
  <div class="w-full max-w-80">
    <Callout tone="critical" title="Die IBAN fehlt" subtitle="Trag sie bei Anna Huber ein, dann klappt die Erstattung." />
  </div>
{/snippet}
{#snippet badError()}
  <!-- A picture of a toast, not a live one: the page's one Toaster draws the
       faces demo, and a second would draw every toast twice. The bar under it
       is the few seconds it stays. -->
  <div class="w-full max-w-80 overflow-hidden rounded-surface border border-(--color-border) bg-popover text-popover-foreground shadow-md" aria-hidden="true">
    <div class="flex gap-2 p-4">
      <OctagonAlertIcon class="mt-0.5 size-4 shrink-0 text-(--sev-critical-text)" />
      <div class="min-w-0">
        <p class="text-sm font-semibold">Die IBAN fehlt</p>
        <p class="text-sm text-(--ink-500)">Auszahlung nicht möglich.</p>
      </div>
    </div>
    <div class="h-1 w-1/3 bg-(--ink-300)"></div>
  </div>
{/snippet}
