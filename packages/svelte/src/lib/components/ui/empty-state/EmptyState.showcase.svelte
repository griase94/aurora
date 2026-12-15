<script module lang="ts">
  import { EmptyState } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import UsersIcon from "@lucide/svelte/icons/users";
  import ReceiptIcon from "@lucide/svelte/icons/receipt-euro";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "empty-state",
    title: "EmptyState",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/empty-state/empty-state.svelte",
    importFrom: "@aurora/svelte/empty-state",
    importName: "EmptyState",
    tileShape: "hero",
    tileWidth: 480,
    line: { en: "Nothing yet, or nothing found, with the way forward", de: "Noch nichts, oder nichts gefunden, mit dem Weg weiter" },
    keywords: ["empty", "leer", "zero", "no results", "blank", "onboarding", "illustration"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      variant: { type: "select", options: ["empty", "no-results"], default: "empty" },
      size: { type: "select", options: ["page", "inline"], default: "page" },
      action: { type: "boolean", default: true, label: { en: "with action", de: "mit Handlung" } },
    },
    playground,
    tile,
    code: (a) =>
      a["variant"] === "no-results"
        ? `<EmptyState headingLevel={3} variant="no-results"${a["size"] && a["size"] !== "page" ? ` size="${a["size"]}"` : ""} onReset={resetFilters} />`
        : `<EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an. Beiträge und Erinnerungen bauen darauf auf."${a["size"] && a["size"] !== "page" ? ` size="${a["size"]}"` : ""}>\n  {#snippet icon()}<UsersIcon />{/snippet}${a["action"] === false ? "" : '\n  {#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}'}\n</EmptyState>`,
    codeScript: (a) =>
      a["variant"] === "no-results"
        ? `function resetFilters() {}`
        : `import UsersIcon from "@lucide/svelte/icons/users";\nimport { Button } from "@aurora/svelte/button";`,
    demos: [
      {
        id: "no-results",
        title: { en: "Nothing found: quiet, with the way back", de: "Nichts gefunden: ruhig, mit dem Weg zurück" },
        note: { en: "Things exist, the filter hides them all: no character, just the reset.", de: "Es gibt Einträge, der Filter versteckt alle: keine Figur, nur das Zurücksetzen." },
        render: noResults,
      },
      {
        id: "belege",
        title: { en: "Inline, in a card", de: "Inline, in einer Karte" },
        render: belege,
      },
    ],
    rules: [
      {
        good: goodWhy,
        bad: badBlank,
        goodWhy: { en: "Say what goes here and offer the one action that fills it.", de: "Sagen, was hierher gehört, und die eine Handlung anbieten, die es füllt." },
        badWhy: { en: "'Keine Daten' in grey: true, useless, and it reads as an error.", de: "„Keine Daten“ in Grau: wahr, nutzlos, und es liest sich wie ein Fehler." },
      },
    ],
    a11y: {
      role: "heading (headingLevel, a required choice) + text; no live region unless `live` (a state that answers a search or a filter); the action is a real button",
      focus: { en: "Only the action is focusable.", de: "Nur die Handlung ist fokussierbar." },
    },
  };
</script>

{#snippet usersIcon()}<UsersIcon />{/snippet}
{#snippet anlegen()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full max-w-lg {CARD_SURFACE}">
    {#if a.variant === "no-results"}
      <EmptyState headingLevel={3} variant="no-results" size={a.size as never} onReset={() => {}} />
    {:else}
      <EmptyState
        headingLevel={3}
        title="Noch keine Mitglieder"
        description="Leg das erste Mitglied an. Beiträge und Erinnerungen bauen darauf auf."
        size={a.size as never}
        icon={usersIcon}
        action={a.action === false ? undefined : anlegen}
      />
    {/if}
  </div>
{/snippet}
{#snippet noResults()}<div class="w-full {CARD_SURFACE}"><EmptyState headingLevel={3} variant="no-results" size="inline" onReset={() => {}} /></div>{/snippet}
{#snippet belege()}
  <div class="w-full {CARD_SURFACE}">
    <EmptyState headingLevel={3} title="Noch keine Belege" description="Belege landen hier, sobald jemand eine Auslage einreicht." size="inline">
      {#snippet icon()}<ReceiptIcon />{/snippet}
    </EmptyState>
  </div>
{/snippet}
{#snippet goodWhy()}
  <div class="w-full max-w-xs {CARD_SURFACE}">
    <EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste an." size="inline" icon={usersIcon}>
      {#snippet action()}<Button size="sm" variant="secondary" class="hit-area">Mitglied anlegen</Button>{/snippet}
    </EmptyState>
  </div>
{/snippet}
{#snippet badBlank()}<div class="grid h-32 w-full max-w-xs place-items-center {CARD_SURFACE} text-body text-ink-500">Keine Daten</div>{/snippet}
{#snippet tile()}
  <div class="w-full {CARD_SURFACE}">
    <EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an." icon={usersIcon} action={anlegen} />
  </div>
{/snippet}
