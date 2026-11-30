<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import Money from "./money.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { STRINGS } from "$kit/handbuch/strings";

	const SIGNS = ["auto", "always", "never"] as const;
	const KINDS = ["einnahme", "ausgabe", "spende", "saldo", "neutral"] as const;
	type Row = "none" | (typeof KINDS)[number];
	const ROWS: Row[] = ["none", ...KINDS];
	// Integer cents throughout; fabricated, but true to each role,
	// as a record stores them: an Einnahme, an Ausgabe and a Spende as their
	// positive amount (`kind` gives the direction, so the Ausgabe prints its
	// minus), a Saldo signed both ways, no kind and neutral as plain figures.
	const FIXTURE: Record<Row, number[]> = {
		none: [6000, 0],
		einnahme: [6000],
		ausgabe: [6000],
		spende: [2500],
		saldo: [31000, -4860],
		neutral: [123456],
	};
	// A correction against the role (a Storno, a refund, a returned Spende):
	// a negative stored amount, in its own column. Saldo, neutral and no kind
	// have no role to go against.
	const CORRECTION: Partial<Record<Row, number>> = { einnahme: -1250, ausgabe: -1250, spende: -2500 };
	// Not a fourth forceSign value: the correction column prints with auto
	// and is labelled in sans, after a divider (see AllVariants).
	const CORRECTION_COLUMN = "Korrektur (auto)";
	const COLUMNS = [...SIGNS, CORRECTION_COLUMN] as const;
	/** Signed figures without a role, for the tabular-nums column in Anatomy. */
	const ANATOMY_AMOUNTS = [6000, -12450, 0, 123456];
	const THEMES = ["Light", "Dark"] as const;

	const IMPORT_LINE = 'import { formatMoney } from "@aurora/svelte/money-display";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		usage: "formatMoney",
		status: "gap",
		purpose: "Set an amount of money in German format and tabular figures — as a function, and nominally as a component too.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/money/money.svelte",
		anatomy: [{ n: 1, label: "Amount — tabular, nowrap, ink from its money role (kind)", selector: '[data-slot="money"]' }],
		keymap: [],
		canon: [{ size: "only", classes: "tabular-nums font-medium whitespace-nowrap; ink by kind", guard: "money.test.ts" }],
		tokens: [],
		related: ["Components/Fields/AmountField", "TransactionRow", "MonthGroup"],
		guards: ["packages/svelte/src/lib/components/ui/money/money.test.ts"],
		knownIssues: [
			{
				date: "2026-09-15",
				kind: "note",
				what: "The COMPONENT <Money> has no callers. What the app imports is formatMoney from the same module — the function is the canon, the component is not.",
				where: "packages/svelte/src/lib/components/ui/money/money.svelte",
			},
		],
		history: [
			{ date: "2026-06-05", ruling: "Money is born as one of four design-system primitives." },
			{
				date: "2026-07-14",
				ruling: "The transaction feed adopts the plate anatomy; its amounts get AA-safe type tones, not these.",
			},
			{ date: "2026-09-08", ruling: "Kit fences down, guards up — nine lint findings, eleven dead overlay parts." },
			{
				date: "2026-10-26",
				ruling: "No palette ink. `kind` einnahme | ausgabe (Mulberry) | spende | saldo | neutral reads the money roles; without kind an amount is ink-900. nowrap keeps the € on the number's line; negative zero prints 0,00 €; a negative Einnahme takes the expense ink and warns in dev. Then the kind carries the direction, so a stored (positive) Ausgabe prints −60,00 € in Mulberry and a negative one is a refund.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Money",
		component: Money,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			valueInCents: { control: "number", description: "INTEGER cents. 12345 → 123,45 €." },
			forceSign: { control: "inline-radio", options: SIGNS, description: "MoneyForceSign, money.svelte." },
			kind: { control: "inline-radio", options: KINDS, description: "The money role; none = ink-900." },
		},
		args: { valueInCents: 12345, forceSign: "auto", kind: "einnahme" },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<Money valueInCents={12345} kind="einnahme" />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Stacked, because that is where tabular-nums earns its keep: the
				     digits line up in columns and the minus aligns with the plus. -->
				<span class="flex flex-col items-end">
					{#each ANATOMY_AMOUNTS as c (c)}<Money valueInCents={c} forceSign="always" />{/each}
				</span>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

{#snippet moneyCell(row: Row, column: (typeof COLUMNS)[number])}
	{@const kind = row === "none" ? undefined : row}
	{#if column === CORRECTION_COLUMN}
		<span class="flex flex-col items-end">
			{#if CORRECTION[row] !== undefined}<Money valueInCents={CORRECTION[row]} {kind} />{:else}<span
					class="text-ink-500"
					aria-hidden="true">—</span
				><span class="sr-only">keine Korrektur</span>{/if}
		</span>
	{:else}
		<span class="flex flex-col items-end">
			{#each FIXTURE[row] as c (c)}<Money valueInCents={c} forceSign={column} {kind} />{/each}
		</span>
	{/if}
{/snippet}

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- One role per row, each with amounts true to it, as a record stores
		     them: the ausgabe row's 60,00 € prints −60,00 € in Mulberry. A
		     correction against the role (a Storno, a refund) has its own
		     column. From sm the matrix; on a phone each role stacks its label
		     above its amounts, so nothing hides under the scroll fade. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<!-- The last column is the correction, not a sign mode: its head is set
		     in sans and a hairline divides it from auto / always / never. Every
		     amount column's head sits right, over its right-aligned figures. -->
		<div
			class="max-sm:hidden [&_thead_th:not(:first-child)]:text-right [&_td:last-child]:border-l [&_td:last-child]:border-hairline [&_td:last-child]:pl-4 [&_th:last-child]:border-l [&_th:last-child]:border-hairline [&_th:last-child]:pl-4 [&_thead_th:last-child_code]:font-sans"
		>
			<VariantMatrix variants={ROWS} sizes={[...COLUMNS]}>
				{#snippet cell(row, column)}{@render moneyCell(row, column)}{/snippet}
			</VariantMatrix>
		</div>
		<div class="sm:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid list-none gap-3 p-0">
						{#each ROWS as row (row)}
							<li class="border-t border-hairline pt-3 first:border-t-0 first:pt-0">
								<code class="text-xs font-medium text-ink-700">{row}</code>
								<!-- Two columns on a phone: four put 1.234,56 € amounts 4px
								     apart, where they read as one run. -->
								<dl class="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-2">
									{#each COLUMNS as column (column)}
										<div class="flex min-w-0 flex-col items-end gap-0.5">
											<dt class="text-micro text-ink-500">{#if column === CORRECTION_COLUMN}{column}{:else}<code>{column}</code>{/if}</dt>
											<dd class="m-0 text-body">{@render moneyCell(row, column)}</dd>
										</div>
									{/each}
								</dl>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			The ink is the amount's ROLE, not its sign: an Einnahme is green, an
			Ausgabe Mulberry with its minus, a Saldo by its sign, no kind ink-900.
			Amounts as the record stores them; a negative one is a correction.
		-->
		<StatesRow
			states={["ruhe"]}
			rule="moneyInk(valueInCents, kind): the kind carries the direction and the value is the stored amount. No kind, neutral or zero → ink; a stored amount wears its role (an Ausgabe of 1850 prints −18,50 € in Mulberry); a negative value is a correction against the role (a Storno, a refund) and reads as what it does to the books, with a dev warning; saldo → by sign"
			ruleSource="money.svelte, moneyInk"
		>
			{#snippet specimen()}
				<span class="flex flex-col items-end">
					<Money valueInCents={6000} kind="einnahme" />
					<Money valueInCents={12450} kind="ausgabe" />
					<Money valueInCents={2500} kind="spende" />
					<Money valueInCents={-310} kind="saldo" />
					<Money valueInCents={-1850} forceSign="always" kind="ausgabe" />
					<Money valueInCents={123456789} />
				</span>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A record wears the colour of its BOOKING TYPE (kind einnahme, ausgabe, spende), AA-checked in both themes: the Spende stays violet beside a green Einnahme."
			badWhy="Every record passed as a signed saldo: the colour comes from the sign alone, so the Spende turns green and reads as an Einnahme. Only a balance takes its colour from the sign; a record passes its stored amount and its kind."
		>
			{#snippet good()}
				<span class="flex flex-col items-end">
					<Money valueInCents={6000} forceSign="always" kind="einnahme" />
					<Money valueInCents={2500} forceSign="always" kind="spende" />
					<Money valueInCents={12450} forceSign="always" kind="ausgabe" />
				</span>
			{/snippet}
			{#snippet bad()}
				<span class="flex flex-col items-end">
					<Money valueInCents={6000} forceSign="always" kind="saldo" />
					<Money valueInCents={2500} forceSign="always" kind="saldo" />
					<Money valueInCents={-12450} forceSign="always" kind="saldo" />
				</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
