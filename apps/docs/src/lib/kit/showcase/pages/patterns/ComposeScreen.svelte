<!-- A Kasse screen, assembled from parts: kit components, with docs-local
     stand-ins (stand-ins/) for the page header and the ledger row an
     application composes from the kit. Rendered inline on the desk, and
     inside a true 390 frame, where md: reads the real width and the
     StickyActionBar is really fixed. -->
<script lang="ts">
  import PageHeader from "../../../stand-ins/PageHeader.svelte";
  import { StatCard, StatCardStrip } from "../../../../../../../../packages/svelte/src/lib/components/ui/stat-card/index.js";
  import { Callout } from "../../../../../../../../packages/svelte/src/lib/components/ui/callout/index.js";
  import FilterChips from "../../../../../../../../packages/svelte/src/lib/components/ui/FilterChips.svelte";
  import LedgerRow from "../../../stand-ins/LedgerRow.svelte";
  import { StickyActionBar } from "../../../../../../../../packages/svelte/src/lib/components/ui/sticky-action-bar/index.js";
  import { Button } from "../../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { formatMoney } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { page } from "$app/state";
  import Plus from "@lucide/svelte/icons/plus";
  import Download from "@lucide/svelte/icons/download";
  import Xr from "../../stage/Xr.svelte";

  let { parts, desk = false, exploded = false }: { parts: string[]; desk?: boolean; exploded?: boolean } = $props();
  const on = (p: string) => parts.includes(p);
  const typ = $derived(page.url.searchParams.get("typ") ?? "");
  const ROWS = [
    { type: "einnahme", title: "Mitgliedsbeitrag Anna Huber", metaLine: "14.09.2026 · Mitgliedsbeiträge", amountCents: 6_900 },
    // The Pflanzenmarkt is the 13th, as MonthGroup books it (two dates).
    { type: "einnahme", title: "Erlös Pflanzenmarkt", metaLine: "13.09.2026 · Kasse", amountCents: 37_200 },
    { type: "ausgabe", title: "Saatgut & Jungpflanzen", metaLine: "12.09.2026 · Bernd Kaltenbrunner", amountCents: -12_840, metaChips: [{ label: "Beleg fehlt", kind: "warn" as const }] },
    { type: "spende", title: "Spende Gartenfest", metaLine: "08.09.2026 · Leyla Özdemir", amountCents: 25_000 },
    { type: "ausgabe", title: "Pacht Gartengrundstück", metaLine: "01.09.2026 · Stadt", amountCents: -8_000 },
    // Not Anna's Gießkannen: that Auslage is still in review, with its Beleg.
    { type: "ausgabe", title: "Mulch & Pflanzerde", metaLine: "29.08.2026 · Sepp Obermeier", amountCents: -3_150, metaChips: [{ label: "Beleg fehlt", kind: "warn" as const }] },
  ] as const;
  const rows = $derived(ROWS.filter((r) => !typ || r.type === typ));
</script>

<!-- Exploded, a few pixels of floor under the bar: its X-ray outline sits
     3 px outside it and was cut by the desk card's edge (polish). -->
<div class="min-h-full bg-background {exploded ? 'pb-2' : ''}" lang="de" data-compose-screen>
  <div class="mx-auto flex max-w-3xl flex-col {exploded ? 'gap-9 pt-9' : 'gap-5 pt-5'} px-4 {on('bar') ? 'pb-40 md:pb-8' : 'pb-8'}">
    {#if on("header")}
      <Xr name="PageHeader" standIn>
        <PageHeader title="Kasse">
          {#snippet primary()}<Button variant="secondary"><Download />Exportieren</Button>{/snippet}
          {#snippet meta()}Stand 14.09.2026 · 1 Konto{/snippet}
        </PageHeader>
      </Xr>
    {/if}
    {#if on("stats")}
      <Xr name="StatCardStrip">
        <StatCardStrip label="Kennzahlen">
          <StatCard label="Saldo" value={formatMoney(355_045)} format="money" sub="Stand heute" />
          <StatCard label="Einnahmen" value={formatMoney(352_740)} format="money" sub="Buchungsjahr 2026" accentClass="bg-type-einnahme" />
          <StatCard label="Ausgaben" value={formatMoney(228_340)} format="money" sub="Buchungsjahr 2026" accentClass="bg-money-expense" />
        </StatCardStrip>
      </Xr>
    {/if}
    {#if on("callout")}
      <Xr name="Callout"><Callout tone="warn" title="Zwei Belege fehlen" subtitle="Ohne Beleg bleibt die Buchung im Jahresabschluss offen." compact /></Xr>
    {/if}
    {#if on("filters")}
      <Xr name="FilterChips">
        <FilterChips
          paramName="typ"
          active={typ}
          ariaLabel="Buchungstyp"
          options={[
            { value: "", label: "Alle", count: 6 },
            { value: "einnahme", label: "Einnahmen", count: 2 },
            { value: "ausgabe", label: "Ausgaben", count: 3 },
            { value: "spende", label: "Spenden", count: 1 },
          ]}
        />
      </Xr>
    {/if}
    {#if on("rows")}
      <div class="flex flex-col {exploded ? 'gap-6' : 'divide-y divide-(--hairline)'} rounded-xl bg-card px-1 shadow-(--elev-1)">
        {#each rows as r (r.title)}
          <Xr name="EntityRow">
            <LedgerRow type={r.type} title={r.title} metaLine={r.metaLine} amountCents={r.amountCents} metaChips={"metaChips" in r ? [...r.metaChips] : []} href="/app/transaktionen" />
          </Xr>
        {/each}
      </div>
    {/if}
  </div>
  {#if on("bar")}
    <Xr name="StickyActionBar">
      <!-- This screen has no FAB above the bar, so its overhang is zero: the
           app's 20 px reserve left a glass strip under the buttons with the
           rows faintly readable through it. -->
      <StickyActionBar desktop="static" class="bottom-0 [--fab-overhang:0px] {desk ? 'md:mx-auto md:max-w-3xl md:px-4 md:pb-6' : ''}">
        <div class="flex gap-2">
          <Button size="cta" class="flex-1"><Plus class="size-4" />Neue Buchung</Button>
          <Button size="cta" variant="ghost">Entwurf</Button>
        </div>
      </StickyActionBar>
    </Xr>
  {/if}
</div>
