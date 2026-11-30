<script module lang="ts">
  import { EntityRow, EntityList } from "./index.js";
  import { StatusPill } from "../status-pill/index.js";
  import { IdChip } from "../id-chip/index.js";
  import { Money } from "../money/index.js";
  import { BEITRAG_OFFEN_IDS, BEITRAG_UEBERFAELLIG_IDS, MEMBERS, OPEN_CLAIM_KIND, REGELBEITRAG_CENTS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const OPEN = new Set<string>(BEITRAG_OFFEN_IDS);
  const ROWS = MEMBERS.slice(0, 5).map((m, i) => ({ ...m, nummer: `M-000${i + 1}`, open: OPEN.has(m.id), overdue: BEITRAG_UEBERFAELLIG_IDS.includes(m.id) }));

  export const entry: ShowcaseEntry = {
    id: "entity-list",
    title: "EntityList",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/entity-row/EntityList.svelte",
    importFrom: "@aurora/svelte/entity-row",
    importName: "EntityList",
    tileShape: "hero",
    tileWidth: 520,
    line: { en: "A ledger for many, cards for a handful", de: "Ein Ledger für viele, Karten für wenige" },
    keywords: ["list", "stack", "members", "mitglieder", "ledger", "cards", "rows"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: {
      variant: { type: "select", options: ["ledger", "cards"], default: "ledger" },
      loading: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<EntityList label="Mitgliederliste"${a["variant"] === "cards" ? ' variant="cards"' : ""}${a["loading"] ? " loading" : ""}>\n  {#each members as m (m.id)}\n    <EntityRow role="listitem" title="{m.nachname}, {m.vorname}" href="/app/mitglieder/{m.id}" {meta} {trailing} />\n    {#snippet meta()}<span>Ordentliches Mitglied</span>{/snippet}\n    {#snippet trailing()}<Money valueInCents={m.beitragCents} kind="einnahme" />{/snippet}\n  {/each}\n</EntityList>`,
    codeScript: () => `import { EntityRow } from "@aurora/svelte/entity-row";\nimport { Money } from "@aurora/svelte/money-display";\nconst members = [{ id: "m-01", vorname: "Anna", nachname: "Huber", beitragCents: 6_900 }];`,
    rules: [
      {
        good: goodLedger,
        bad: badCards,
        goodWhy: { en: "Twenty members are a ledger: one card, hairlines from the text column.", de: "Zwanzig Mitglieder sind ein Ledger: eine Karte, Haarlinien ab der Textspalte." },
        badWhy: { en: "Twenty cards stacked: the page becomes a pile of boxes and the eye loses the column.", de: "Zwanzig gestapelte Karten: die Seite wird ein Kistenstapel, das Auge verliert die Spalte." },
      },
    ],
    a11y: {
      role: "list (named by label) of listitems; loading is a polite status",
      focus: { en: "One stop per row link, then its menu if it has one.", de: "Ein Stopp pro Zeilen-Link, dann sein Menü, falls es eins hat." },
    },
  };
</script>

{#snippet rowMeta(nummer: string, seit: number)}<IdChip value={nummer} /><span>Ordentliches Mitglied</span><span>seit {seit}</span>{/snippet}
{#snippet rowTrailing(open: boolean, overdue = false)}
  {#if overdue}<StatusPill tone="warn" dot>Überfällig</StatusPill>{:else if open}<StatusPill tone="open" dot>Offen</StatusPill>{:else}<StatusPill tone="success" dot>Bezahlt</StatusPill>{/if}
  <Money valueInCents={REGELBEITRAG_CENTS} kind={open ? OPEN_CLAIM_KIND : "einnahme"} class="text-lead font-semibold" />
{/snippet}
{#snippet rows(n: number)}
  {#each ROWS.slice(0, n) as m (m.id)}
    {#snippet meta()}{@render rowMeta(m.nummer, m.seit)}{/snippet}
    {#snippet trailing()}{@render rowTrailing(m.open, m.overdue)}{/snippet}
    <EntityRow role="listitem" title="{m.nachname}, {m.vorname}" href="#/c/entity-list" {meta} {trailing} />
  {/each}
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full">
    <EntityList label="Mitgliederliste" variant={a.variant === "cards" ? "cards" : "ledger"} loading={Boolean(a.loading)} loadingRows={5}>
      {@render rows(5)}
    </EntityList>
  </div>
{/snippet}
{#snippet goodLedger()}<div class="w-full"><EntityList label="Ledger">{@render rows(3)}</EntityList></div>{/snippet}
{#snippet badCards()}<div class="w-full"><EntityList label="Karten" variant="cards">{@render rows(3)}</EntityList></div>{/snippet}
