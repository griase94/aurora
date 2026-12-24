<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Delta } from "@aurora/svelte/delta";
	import { de } from "@aurora/svelte/locales/de";
	import { Sparkline } from "@aurora/svelte/sparkline";
	import StatCard from "./StatCard.svelte";
	import StatCardStrip from "./StatCardStrip.svelte";
	import { StatusPill } from "../status-pill/index.js";
	import { formatMoney } from "../money/money.svelte";
	import { YEAR } from "$kit/fixtures/verein.js";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { StatCard } from "@aurora/svelte/stat-card";';

	interface Point {
		name: string;
		total: number;
	}
	/** Half a year of euros or counts, for the cards that show a course. */
	const course = (...totals: number[]): Point[] =>
		totals.map((total, i) => ({ name: ["Januar", "Februar", "März", "April", "Mai", "Juni"][i] ?? "", total }));
	const pointName = (p: Point) => p.name;
	const pointTotal = (p: Point) => p.total;
	const euros = (n: number) => formatMoney(n * 100);

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "The one static figure: dot, label, number, anchor, status — in this order and no other.",
		source: "packages/svelte/src/lib/components/ui/stat-card/StatCard.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The card — surface, border, radius (or bare: no surface)", selector: '[data-slot="stat-card"]' },
			{ n: 2, label: "The accent dot — identity, never status; only where it encodes something, inline before the label", selector: '[data-slot="stat-card"] span:first-child > span:first-child' },
			{ n: 3, label: "The label — wraps, is never clipped", selector: '[data-slot="stat-card"] span:first-child > span:last-child' },
			{ n: 4, label: "The value — the number only, tabular", selector: '[data-slot="stat-card-value"]' },
		],
		keymap: [],
		canon: [
			{ size: "card", classes: "rounded-xl border border-border bg-card p-4", guard: "tests/unit/karten-kanon.test.ts" },
			{ size: "value", classes: "text-xl font-bold tabular-nums", guard: "packages/svelte/src/lib/components/ui/stat-card/stat-card.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--ink-300", "--elev-2", "--ring"],
		related: ["StatCardStrip", "StatusPill"],
		guards: [
			"packages/svelte/src/lib/components/ui/stat-card/stat-card.test.ts",
		],
		history: [
			{
				date: "2026-09-10",
				ruling: "The label row reserves its second line, so two tiles side by side share a baseline. A revision (27.10.2026) replaced the reservation with subgrid rows.",
			},
			{
				date: "2026-09-10",
				ruling: "The compact cell shares the BOTTOM edge instead (mt-auto) — 28 px of reservation would break the 56 px budget.",
				ref: "packages/svelte/src/lib/components/ui/stat-card/StatCard.svelte",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/StatCard",
		component: StatCard,
		tags: ["status:gap"],
		parameters: {
			kit,
		},
		argTypes: {
			format: { control: "inline-radio", options: ["money", "count", "ratio", "percent"] },
			variant: { control: "inline-radio", options: ["card", "bare"] },
			empty: { control: "boolean" },
			label: { control: "text" },
			value: { control: "text" },
			sub: { control: "text" },
			href: { control: "text" },
			accentClass: {
				control: "select",
				options: [
					undefined,
					"bg-sphere-ideeller",
					"bg-sphere-zweckbetrieb",
					"bg-sphere-vermoegen",
					"bg-sphere-wirtschaftlich",
					"bg-type-spende",
				],
				description:
					"Identity hue of the dot, as a class — never a status colour: status lives in the meta slot (StatCard.svelte).",
			},
			meta: { control: false },
		},
		args: {
			label: "Eingegangene Beiträge",
			value: formatMoney(117_300),
			format: "money",
			sub: `Buchungsjahr ${YEAR}`,
			variant: "card",
			empty: false,
		},
	});
</script>

{#snippet paidPill()}
	<StatusPill tone="success" dot>17 von 20</StatusPill>
{/snippet}

{#snippet openPill()}
	<StatusPill tone="warn" dot>3 offen</StatusPill>
{/snippet}

<Story name="Playground" exportName="Playground" />

<!-- The four format classes. A strip may MIX them — that is ratified (the Spenden
     strip is money + count + ratio). What must not drift is how a number is
     written, not which kind of number it is (StatCardStrip.svelte:70). -->
<Story name="All variants" exportName="AllVariants" asChild>
	<!-- Columns of at least 9rem: at 200 % text a phone shows one card per row
	     instead of two cards too narrow for their own figure. -->
	<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-3">
		<StatCard label="Eingegangen" value={formatMoney(117_300)} format="money" sub={`Buchungsjahr ${YEAR}`} />
		<StatCard label="Mitglieder" value="20" format="count" sub="beitragspflichtig" />
		<StatCard label="Gezahlt" value="17" total="20" format="ratio" sub="Stand heute" />
		<StatCard label="Quote" value="85 %" format="percent" sub="gezahlt" />
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<div class="grid grid-cols-2 gap-3 md:grid-cols-3">
		<StatCard label="Rest" value={formatMoney(117_300)} format="money" sub="Buchungsjahr 2026" />
		<StatCard label="With a dot" value={formatMoney(84_500)} format="money" sub="Buchungsjahr 2026" accentClass="bg-type-spende" />
		<StatCard label="Loading" value={formatMoney(0)} format="money" sub="Buchungsjahr 2026" loading />
		<StatCard label="With status" value={formatMoney(117_300)} format="money" sub="Buchungsjahr 2026" meta={paidPill} />
		<StatCard label="Empty" value={formatMoney(0)} format="money" sub="noch nichts gebucht" empty />
		<StatCard
			label="As a door"
			value={formatMoney(20_700)}
			format="money"
			sub="3 Mitglieder"
			href="/app/mitglieder?filter=offen"
			meta={openPill}
		/>
	</div>
</Story>

<!-- A Delta and a small Sparkline in the meta slot: three cards, one period. -->
<Story name="With a trend" exportName="WithATrend" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de">
			<AuroraRoot locale="de-DE" messages={de}>
				<StatCardStrip label="Das erste Halbjahr">
					<StatCard label="Spenden" value={formatMoney(412_000)} format="money" sub="im Juni">
						{#snippet meta()}
							<Delta size="sm" better="up" value={4120} previous={3650} period="im Vormonat" against="zum Vormonat" />
							<Sparkline
								size="sm"
								label="Spenden, Januar bis Juni"
								items={course(3100, 2980, 3410, 3290, 3650, 4120)}
								getLabel={pointName}
								getValue={pointTotal}
								format={euros}
							/>
						{/snippet}
					</StatCard>
					<StatCard label="Ausgaben" value={formatMoney(221_000)} format="money" sub="im Juni">
						{#snippet meta()}
							<Delta size="sm" value={2210} previous={2380} period="im Vormonat" against="zum Vormonat" />
							<Sparkline
								size="sm"
								label="Ausgaben, Januar bis Juni"
								items={course(1840, 2120, 1990, 2460, 2380, 2210)}
								getLabel={pointName}
								getValue={pointTotal}
								format={euros}
							/>
						{/snippet}
					</StatCard>
					<StatCard label="Mitglieder" value="128" format="count" sub="im Juni">
						{#snippet meta()}
							<Delta size="sm" better="up" measure="amount" value={128} previous={125} period="im Vormonat" against="zum Vormonat" />
							<Sparkline
								size="sm"
								label="Mitglieder, Januar bis Juni"
								items={course(114, 114, 119, 121, 125, 128)}
								getLabel={pointName}
								getValue={pointTotal}
							/>
						{/snippet}
					</StatCard>
				</StatCardStrip>
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="Surfaces" exportName="Surfaces" asChild>
	<div class="flex flex-col gap-6">
		<div>
			<p class="mb-2 text-caps-label">
				variant="card" — its own surface, the card inset (--card-pad), the dot hung in it
			</p>
			<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
				<StatCard label="Ideeller Bereich" value={formatMoney(84_000)} format="money" accentClass="bg-sphere-ideeller" />
				<StatCard label="Zweckbetrieb" value={formatMoney(37_200)} format="money" accentClass="bg-sphere-zweckbetrieb" />
				<StatCard label="Vermögensverwaltung" value={formatMoney(1_240)} format="money" accentClass="bg-sphere-vermoegen" />
				<StatCard
					label="Wirtsch. Geschäftsbetrieb"
					value={formatMoney(9_800)}
					format="money"
					accentClass="bg-sphere-wirtschaftlich"
				/>
			</div>
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				variant="bare" — no surface; the container draws, the card carries only its anatomy
			</p>
			<div class="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-4">
				<StatCard label="Ideeller Bereich" value={formatMoney(84_000)} format="money" variant="bare" accentClass="bg-sphere-ideeller" />
				<StatCard label="Zweckbetrieb" value={formatMoney(37_200)} format="money" variant="bare" accentClass="bg-sphere-zweckbetrieb" />
				<StatCard label="Vermögensverwaltung" value={formatMoney(1_240)} format="money" variant="bare" accentClass="bg-sphere-vermoegen" />
				<StatCard label="Wirtsch. Geschäftsbetrieb" value={formatMoney(9_800)} format="money" variant="bare" accentClass="bg-sphere-wirtschaftlich" />
			</div>
		</div>
	</div>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check still
	sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- A StatCard is a size container (its figure fits its width), so
				     it takes its width from the slot: a strip cell in the product,
				     a set width here. In a shrink-to-fit parent it would collapse. -->
				<div class="w-64 max-w-full">
					<StatCard
						label="Eingegangene Beiträge"
						value={formatMoney(117_300)}
						format="money"
						sub={`Buchungsjahr ${YEAR}`}
						accentClass="bg-sphere-ideeller"
						meta={paidPill}
					/>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<!-- A StatCard is a size container (its figure fits its width), so
				     it takes its width from the slot: a strip cell in the product,
				     a set width here. In a shrink-to-fit parent it would collapse. -->
				<div class="w-64 max-w-full">
					<StatCard
						label="Eingegangene Beiträge"
						value={formatMoney(117_300)}
						format="money"
						sub={`Buchungsjahr ${YEAR}`}
						accentClass="bg-sphere-ideeller"
						meta={paidPill}
					/>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The number stands alone in the value, the word in the label, the status in the meta slot — a column of such tiles reads as a column of numbers."
			badWhy="A label in the value („17 gezahlt“) breaks exactly that: the strip loses its number edge, and two tiles side by side are no longer comparable."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<StatCard label="Beiträge gezahlt" value="17" total="20" format="ratio" sub="Stand heute" meta={paidPill} />
{/snippet}

{#snippet dodontBad()}
	<StatCard label="Beiträge" value="17 gezahlt" format="count" sub="Stand heute" />
{/snippet}
