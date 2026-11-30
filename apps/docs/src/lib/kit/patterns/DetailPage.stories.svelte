<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import PageShell from "../stand-ins/PageShell.svelte";
	import PageHeader from "../stand-ins/PageHeader.svelte";
	import DetailHero from "../stand-ins/DetailHero.svelte";
	import { Timeline, TimelineItem } from "@aurora/svelte/timeline";
	import { CARD_PAD, CARD_SURFACE } from "../../../../../../packages/svelte/src/lib/components/ui/card-class.js";
	import { FactsRow, FactsTable } from "@aurora/svelte/facts-table";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Button } from "@aurora/svelte/button";
	import { pageAt } from "../fixtures/router.svelte.js";
	import { YEAR } from "../fixtures/verein.js";
	import Check from "@lucide/svelte/icons/check";
	import Pencil from "@lucide/svelte/icons/pencil";

	const IMPORT_LINE = "The parts: PageShell · PageHeader · DetailHero · CARD_SURFACE · FactsTable · FactsRow · StatusPill";

	const kit: KitParameters = {
		slug: "detail-page",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The detail page: a back link, ONE hero card that names the thing and its figure, and the facts as FactsTable rows, so every record opens to the same shape.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/DetailPage.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane — PageShell, with the back link from PageHeader (no title: the hero holds the page's one h1)", selector: "[data-page-shell]" },
			{ n: 2, label: "The hero — one card: kind and identifier, the name as h1, the figure and its status", selector: '[data-slot="detail-hero"]' },
			{ n: 3, label: "The actions — the one primary first, the rest secondary, under a hairline", selector: '[data-slot="detail-hero-actions"]' },
			{ n: 4, label: "The facts — FactsTable rows in cards, a FactsRow where a value is markup", selector: '[data-slot="detail-facts"]' },
			{ n: 5, label: "The rail — the record's history beside the facts from lg, under them on a phone", selector: '[data-slot="detail-rail"]' },
		],
		keymap: [],
		canon: [
			{ size: "Card", classes: "CARD_SURFACE + CARD_PAD (24px inset)", guard: "tests/unit/karten-kanon.test.ts" },
			{ size: "Title", classes: "text-display, the page's one h1", guard: "apps/docs/tests/kit/axe-stories.spec.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500"],
		related: ["PageHeader", "DetailHero", "FactsTable", "StatusPill", "Button"],
		guards: ["tests/unit/karten-kanon.test.ts", "packages/svelte/src/lib/components/ui/facts-table/FactsTable.test.ts"],
		history: [
			{
				date: "2026-10-28",
				ruling:
					"Detail heads are one card on the page ground: no tinted band, no gradient rule, no uppercase kicker, no cards inside the card. The identifier wears text-id beside the kind.",
				ref: "the reference app's invoice detail page",
			},
			{
				date: "2026-10-28",
				ruling:
					"Facts are FactsTable rows everywhere; a value that is a link, a pill or two lines is a FactsRow on the same grid instead of a hand-rolled dl.",
				ref: "packages/svelte/src/lib/components/ui/facts-table/FactsRow.svelte:1-16",
			},
		],
		knownIssues: [],
	};


	/** The record's history, newest first: what happened, by whom, when (Europe/Berlin). */
	const HISTORY = [
		{ at: `${YEAR}-07-01T11:12`, shown: `01.07.${YEAR}, 11:12`, label: "Per Mail versendet", suffix: "an maria.huber@example.de" },
		{ at: `${YEAR}-06-30T18:41`, shown: `30.06.${YEAR}, 18:41`, label: "PDF erstellt", suffix: null },
		{ at: `${YEAR}-06-30T18:40`, shown: `30.06.${YEAR}, 18:40`, label: "Erstellt", suffix: null },
	] as const;

	const { Story } = defineMeta({
		title: "Patterns/Detail page",
		tags: ["status:unverified"],
		parameters: {
			auroraRouter: { page: pageAt("/app/rechnungen/r-06") },
			kit,
		},
	});
</script>

{#snippet heroActions()}
	<Button variant="success" onclick={fn()}><Check aria-hidden="true" />Als bezahlt markieren</Button>
	<Button variant="secondary" onclick={fn()}><Pencil aria-hidden="true" />Bearbeiten</Button>
{/snippet}

{#snippet heroStatus()}
	<StatusPill tone="open" size="md">Offen</StatusPill>
{/snippet}

{#snippet heroSub()}
	Kursgebühr Aquarell · Leistung Juni {YEAR}
{/snippet}

<!-- The page at full width: DetailHero, then the record's facts in two
     cards and its history in a rail beside them from lg (under them on a
     phone), the shape Rechnung, Projekt and Mitglied share. -->
{#snippet seite()}
	<div class="bg-wash py-6">
		<PageShell width="list">
			<PageHeader backHref="/app/rechnungen" backLabel="Rechnungen" />
			<DetailHero
				kind="Rechnung"
				id="RE-{YEAR}-006"
				title="Maria Huber"
				sub={heroSub}
				figureLabel="Rechnungsbetrag"
				figure="60,00 €"
				figureTone="einnahme"
				status={heroStatus}
				actions={heroActions}
			/>
			<div class="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_min(24rem,45%)]">
				<div class="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2" data-slot="detail-facts">
					<section class="{CARD_SURFACE} {CARD_PAD}" aria-labelledby="dp-eckdaten">
						<h2 id="dp-eckdaten" class="mb-1 text-lead font-semibold text-ink-900">Eckdaten</h2>
						<FactsTable
							rows={[
								{ label: "Rechnungsdatum", value: `30.06.${YEAR}` },
								{ label: "Leistungszeitraum", value: `Juni ${YEAR}` },
								{ label: "Fällig bis", value: `14.07.${YEAR}` },
							]}
						>
							<FactsRow label="Kund:in">
								<a href="/app/kunden/k-01" class="hit-area rounded-inner text-primary-text hover:underline focus-visible:focus-ring">Maria Huber</a>
							</FactsRow>
						</FactsTable>
					</section>
					<section class="{CARD_SURFACE} {CARD_PAD}" aria-labelledby="dp-versand">
						<h2 id="dp-versand" class="mb-1 text-lead font-semibold text-ink-900">Versand</h2>
						<FactsTable rows={[{ label: "PDF", value: "Fassung 1" }]}>
							<FactsRow label="Per Mail" sub="an Maria Huber">{`01.07.${YEAR}`}</FactsRow>
							<FactsRow label="Bezahlt" muted>Noch nicht</FactsRow>
						</FactsTable>
					</section>
				</div>
				<section class="{CARD_SURFACE} {CARD_PAD}" aria-labelledby="dp-verlauf" data-slot="detail-rail">
					<h2 id="dp-verlauf" class="mb-3 text-lead font-semibold text-ink-900">Verlauf</h2>
					<Timeline>
						{#each HISTORY as h (h.at)}
							<TimelineItem>
								<div class="min-w-0 flex-1 pb-0.5">
									<div class="flex flex-wrap items-baseline gap-x-2">
										<p class="text-body font-semibold text-ink-900">{h.label}</p>
										{#if h.suffix}<p class="text-meta text-ink-500">{h.suffix}</p>{/if}
									</div>
									<p class="mt-0.5 text-meta text-ink-500">Kathrin Wimmer-Grasegger · <time datetime={h.at}>{h.shown}</time></p>
								</div>
							</TimelineItem>
						{/each}
					</Timeline>
				</section>
			</div>
		</PageShell>
	</div>
{/snippet}

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render seite()}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="One card names the record: the kind and its number in the meta role, the name as the title, the figure on the right."
			badWhy="A tinted band, an uppercase kicker and a gradient rule decorate the head; the number shouts in a box and the eye has three places to start."
		/>
	{/snippet}
</Story>

<Story name="Page" exportName="Page">
	{#snippet template()}
		{@render seite()}
	{/snippet}
</Story>

{#snippet dodontGood()}
	<div class="{CARD_SURFACE} {CARD_PAD}">
		<p class="text-meta text-ink-500">Rechnung <span class="text-id text-ink-700">RE-{YEAR}-006</span></p>
		<p class="mt-1 text-display font-bold text-ink-900">Maria Huber</p>
	</div>
{/snippet}

{#snippet dodontBad()}
	<div class="{CARD_SURFACE} overflow-clip">
		<div class="bg-gradient-brand-soft px-6 pt-6 pb-4">
			<p class="flex items-center gap-2 text-micro font-bold tracking-wider text-ink-500 uppercase">
				Rechnung <span class="rounded-inner bg-secondary px-1.5 py-0.5 font-mono">RE-{YEAR}-006</span>
			</p>
			<p class="mt-1 text-display font-bold text-ink-900">Maria Huber</p>
		</div>
		<div class="mx-6 mb-6 h-0.5 rounded-full bg-gradient-brand"></div>
	</div>
{/snippet}
