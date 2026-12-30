<script module lang="ts">
  import ToastSpecimen from "./ToastSpecimen.svelte";
  import ToastFire from "$atlas/demo/ToastFire.svelte";
  import { Callout } from "../callout/index.js";
  import OctagonAlertIcon from "@lucide/svelte/icons/octagon-alert";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const MSG: Record<string, [string, string]> = {
    success: ["Payment booked", "69.00 from Anna Hill, 2026"],
    info: ["The export is running", "You get an email when it is ready."],
    warn: ["Receipt missing", "Without a receipt the expense cannot be paid out."],
    critical: ["The IBAN is missing", "Add it to the member, then the payout works."],
    neutral: ["Draft saved", "Only you can see it until you publish."],
  };

  export const entry: ShowcaseEntry = {
    id: "toaster",
    title: "Toaster",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/toast/Toaster.svelte",
    importFrom: "@aurora/svelte/toast",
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
      const call = k === "neutral" ? "toast" : `toast.${k}`;
      return `<!-- Once, in the root layout: -->\n<Toaster />\n\n<Button onclick={() => ${call}("${MSG[k]![0]}", { description: "${MSG[k]![1]}" })}>\n  Book payment\n</Button>`;
    },
    codeScript: () => `import { Toaster, toast } from "@aurora/svelte/toast";\nimport { Button } from "@aurora/svelte/button";`,
    demos: [
      {
        id: "faces",
        title: { en: "Every kind, standing still", de: "Jede Art, ruhig gestellt" },
        note: { en: "Neutral, info, success, warn, critical and a toast with an action. A panel at the start carries the tone and its mark.", de: "Neutral, Hinweis, Erfolg, Warnung, kritisch und ein Toast mit Aktion. Ein Feld am Anfang trägt den Ton und sein Zeichen." },
        render: faces,
      },
    ],
    rules: [
      {
        good: goodAfter,
        bad: badError,
        goodWhy: { en: "An error that needs the reader stays on the page, in a Callout, until it is fixed.", de: "Ein Fehler, der jemanden braucht, bleibt auf der Seite, in einem Callout, bis er behoben ist." },
        badWhy: { en: "The same error as a toast sits in a corner, away from what needs fixing, and is easy to miss. Toasts are for what worked.", de: "Derselbe Fehler als Toast steht in einer Ecke, weg von dem, was zu beheben ist, und wird leicht übersehen. Toasts sind für das, was geklappt hat." },
      },
    ],
    a11y: {
      role: "a polite status region; critical toasts announce assertively and stay until closed",
      focus: { en: "Toasts never take focus. Anything undoable also has a way back that does not depend on catching the toast.", de: "Toasts nehmen nie den Fokus. Alles Rückgängig-Machbare hat auch einen Weg, der nicht vom Erwischen des Toasts abhängt." },
    },
  };
</script>

{#snippet playground(a: Args)}
  {#key a.kind}
    <ToastFire kind={String(a.kind)} message={MSG[String(a.kind)]![0]} description={MSG[String(a.kind)]![1]} label="Book payment" />
  {/key}
{/snippet}
{#snippet tile()}<div class="w-full"><ToastSpecimen position="bottom-center" /></div>{/snippet}
{#snippet faces()}<div class="mx-auto w-full max-w-md"><ToastSpecimen position="bottom-center" /></div>{/snippet}
{#snippet goodAfter()}
  <div class="w-full max-w-80">
    <Callout tone="critical" title="The IBAN is missing" subtitle="Add it to Anna Hill, then the payout works." />
  </div>
{/snippet}
{#snippet badError()}
  <!-- A picture of a toast, not a live one: the page's one Toaster draws the
       faces demo, and a second would draw every toast twice. The bar under it
       is the few seconds it stays. -->
  <div class="w-full max-w-80 overflow-hidden rounded-surface border border-(--color-border) bg-popover text-popover-foreground shadow-md" data-aurora-plane="overlay" aria-hidden="true">
    <div class="flex">
      <div class="grid w-12 shrink-0 place-items-center" style="background: var(--sev-critical-tint)">
        <OctagonAlertIcon class="size-6 text-(--sev-critical-on-tint)" />
      </div>
      <div class="min-w-0 p-4">
        <p class="text-sm font-semibold">The IBAN is missing</p>
        <p class="text-sm text-(--sev-critical-on-tint)">The payout is not possible.</p>
      </div>
    </div>
    <div class="h-1 w-1/3 bg-(--ink-300)"></div>
  </div>
{/snippet}
