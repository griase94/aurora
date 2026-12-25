<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import FactsTable from "./FactsTable.svelte";
	import FactsRow from "./FactsRow.svelte";
	import { StatusPill } from "../status-pill/index.js";
	import type { FactRow } from "./FactsTable.svelte";
	import { formatMoney } from "../money/money.svelte";

	const ROWS: FactRow[] = [
		{ label: "Mitglied", value: "Huber, Anna" },
		{ label: "Mitgliedsnummer", value: "M-0001", variant: "num" },
		{ label: "Eintritt", value: "01.04.2024", variant: "date" },
		{ label: "Beitrag", value: formatMoney(6_900), variant: "amount", tone: "einnahme" },
		{ label: "IBAN", value: "DE02 1203 0000 0000 2020 51", variant: "iban" },
		{
			label: "Notiz",
			value: "Zahlt seit 2025 per Dauerauftrag, jeweils zum 5. des Monats; Rückfragen an die Kassenwärtin.",
		},
	];

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { FactsTable } from "@aurora/svelte/facts-table";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The key/value block: every value sits on ONE right-hand ruler, baselines aligned.",
		source: "packages/svelte/src/lib/components/ui/facts-table/FactsTable.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The list — carries the label width as --facts-lbl", selector: '[data-slot="facts-table"]' },
			{ n: 2, label: "The row — label on the left, value on the right-hand ruler", selector: '[data-slot="kv"]' },
			{ n: 3, label: "The block row — long free text, label on top, text left-aligned below", selector: '[data-slot="kv-block"]' },
		],
		keymap: [],
		canon: [
			{ size: "Row", classes: "min-h-10 py-2.5, hairline as an inset shadow", guard: "unpinned — FactsTable.test.ts checks the ruler, the IBAN and the block row, not the row height" },
			{ size: "Label column", classes: "150px (labelWidth, FactsTable.svelte:109)", guard: "unpinned — no test reads the default width" },
		],
		tokens: ["--hairline", "--ink-500", "--ink-900", "--money-expense-text", "--einnahme-text", "--spende-text"],
		related: ["EntityRow", "IdChip", "Money"],
		guards: ["packages/svelte/src/lib/components/ui/facts-table/FactsTable.test.ts"],
		history: [
			{
				date: "2026-09-15",
				ruling:
					"One ruler: every value is right-aligned, plain text included. Free text over ~40 characters drops to the full width instead of squeezing onto the ruler.",
				ref: "packages/svelte/src/lib/components/ui/facts-table/FactsTable.svelte:4",
			},
			{
				date: "2026-09-15",
				ruling: "An IBAN is tabular, never wraps and is NEVER elided in the middle.",
				ref: "packages/svelte/src/lib/components/ui/facts-table/FactsTable.svelte:8-10",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/FactsTable",
		component: FactsTable,
		tags: ["status:stable"],
		parameters: {
			kit,
		},
		argTypes: {
			labelWidth: { control: "text" },
			rows: { control: "object" },
			children: { control: false },
		},
		args: { rows: ROWS, labelWidth: "150px" },
	});
</script>

<Story name="Playground" exportName="Playground" />

<!-- The five `FactVariant` values, the forced block row and the total row,
     each on a real German label; the caption names the variant in code.
     An amount is unsigned in its role ink; the total row is a ledger's
     result and lives in „With total", where its operators make the sum
     (a signed „Saldo" here was a second sum grammar). -->
<Story name="All variants" exportName="AllVariants" asChild>
	<div class="max-w-xl">
		<p class="mb-2 text-caps-label">
			text · num · date · amount einnahme · amount ausgabe · amount spende · iban · masked iban · email · block auto · block
		</p>
		<FactsTable
			rows={[
				{ label: "Mitglied", value: "Huber, Anna" },
				{ label: "Mitgliedsnummer", value: "M-0001", variant: "num" },
				{ label: "Eintritt", value: "01.04.2024", variant: "date" },
				{ label: "Beitrag", value: formatMoney(6_900), variant: "amount", tone: "einnahme" },
				{ label: "Erstattung", value: formatMoney(12_840), variant: "amount", tone: "ausgabe" },
				{ label: "Spende", value: formatMoney(25_000), variant: "amount", tone: "spende" },
				{ label: "IBAN", value: "DE02 1203 0000 0000 2020 51", variant: "iban" },
				{ label: "Geht auf", value: "DE02 •••• 2051", variant: "iban" },
				{ label: "E-Mail", value: "anna.huber@example.de", variant: "email" },
				{ label: "Zweck", value: "Moderationskarten und Stifte fürs Plenum", block: "auto" },
				{ label: "Notiz", value: "Kurz, aber als Block gesetzt.", block: true },
			]}
		/>
	</div>
</Story>

<!-- The total row: text-lead 600 behind a 1px ink-900/20 rule, not a band.
     A ledger: the „davon" part indented under its Einnahmen, the operator in
     front of the line that subtracts, every amount unsigned in its role ink,
     and the result in the Einnahme green (1.868,57 − 972,40 = 896,17). -->
<Story name="With total" exportName="WithTotal" asChild>
	<div class="max-w-xl">
		<FactsTable
			rows={[
				{ label: "Einnahmen", value: formatMoney(186_857), variant: "amount", tone: "einnahme" },
				{ label: "davon Spenden", value: formatMoney(25_000), variant: "amount", indent: true },
				{ label: "Ausgaben", value: formatMoney(97_240), variant: "amount", tone: "ausgabe", operator: "−" },
				{ label: "Überschuss", value: formatMoney(89_617), variant: "amount", tone: "einnahme", total: true, operator: "=" },
			]}
		/>
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<div class="flex max-w-xl flex-col gap-8">
		<div>
			<p class="mb-2 text-caps-label">Full</p>
			<FactsTable rows={ROWS} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				Empty — the list draws nothing rather than showing blank rows
			</p>
			<FactsTable rows={[]} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				With extra rows — the children slot appends them, on the same ruler
			</p>
			<FactsTable rows={ROWS.slice(0, 3)} children={extraRow} />
		</div>
	</div>
</Story>

{#snippet extraRow()}
	<!-- A row whose value is markup, on the table's own metrics (FactsRow). -->
	<FactsRow label="Beitragskonto">
		<a class="text-primary-text underline-offset-2 hover:underline" href="/app/mitglieder/m-01">Verlauf öffnen</a>
	</FactsRow>
{/snippet}

<Story name="Rich rows" exportName="RichRows" asChild>
	<!-- FactsRow: a value that is a link with a pill, a masked IBAN with
	     a note under it, a sentence. `align="start"` reads them from the left;
	     a table keeps one alignment for all its rows. -->
	<div class="flex max-w-xl flex-col gap-6">
		<FactsTable labelWidth="10rem">
			<FactsRow label="Bezahlt von" align="start">
				<span class="inline-flex flex-wrap items-center gap-1.5 font-normal">
					<a class="font-medium text-primary-text hover:underline" href="/app/mitglieder/m-01">Anna Huber</a>
					<StatusPill tone="info">Mitglied</StatusPill>
				</span>
				<span class="mt-0.5 block text-meta font-normal text-ink-500">anna.huber@example.de</span>
			</FactsRow>
			<FactsRow label="IBAN" align="start">
				<span class="text-id">DE02 •••• •••• 2051</span>
				<span class="mt-0.5 block text-meta font-normal text-ink-500">Vollständig nur auf Anfrage einsehbar.</span>
			</FactsRow>
			<FactsRow label="Eingereicht" align="start" tabular>12.10.2026, 14:05</FactsRow>
			<FactsRow label="Wofür" block>Getränke und Brotzeit für die Helfer:innen beim Sommerfest im Hinterhof.</FactsRow>
		</FactsTable>
	</div>
</Story>

<Story name="Stack auto" exportName="StackAuto" asChild>
	<!-- FactsRow stack="auto": in a 22.5rem aside a long value takes
	     its own line under the label instead of wrapping into the value
	     column; a short one keeps the right-hand ruler. -->
	<div class="flex flex-col gap-6 sm:flex-row">
		<div class="w-full max-w-[22.5rem]">
			<p class="mb-2 text-caps-label">stack="narrow" (default)</p>
			<FactsTable>
				<FactsRow label="Fällig bis" tabular>18.11.2026</FactsRow>
				<FactsRow label="Kategorie">Workshop / Kursgebühr</FactsRow>
				<FactsRow label="Kund:in">Kulturkreis Pankow e.&nbsp;V.</FactsRow>
				<FactsRow label="An">rechnungen.kulturkreis-pankow@example.de</FactsRow>
			</FactsTable>
		</div>
		<div class="w-full max-w-[22.5rem]">
			<p class="mb-2 text-caps-label">stack="auto"</p>
			<FactsTable>
				<FactsRow label="Fällig bis" tabular stack="auto">18.11.2026</FactsRow>
				<FactsRow label="Kategorie" stack="auto">Workshop / Kursgebühr</FactsRow>
				<FactsRow label="Kund:in" stack="auto">Kulturkreis Pankow e.&nbsp;V.</FactsRow>
				<FactsRow label="An" stack="auto" class="[overflow-wrap:anywhere]">rechnungen.kulturkreis-pankow@example.de</FactsRow>
			</FactsTable>
		</div>
	</div>
</Story>

<Story name="Label width" exportName="LabelWidth" asChild>
	<div class="flex max-w-xl flex-col gap-6">
		<div>
			<p class="mb-2 text-caps-label">labelWidth 150px (kit default)</p>
			<FactsTable rows={ROWS.slice(0, 4)} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				labelWidth 210px — for blocks with long field names
			</p>
			<FactsTable rows={ROWS.slice(0, 4)} labelWidth="210px" />
		</div>
		<div class="w-72 max-w-full">
			<p class="mb-2 text-caps-label">labelWidth max-content, in a narrow card</p>
			<FactsTable labelWidth="max-content" rows={ROWS.slice(0, 2)} data-testid="keyword-width">
				<FactsRow label="Betrag" tabular>42,00&nbsp;€</FactsRow>
			</FactsTable>
		</div>
	</div>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check
	still sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<FactsTable rows={ROWS} />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<FactsTable rows={ROWS} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The IBAN stands in full, tabular and unwrapped — you can hold it against the bank statement."
			badWhy="A shortened IBAN is useless for the one job it has; the row looks tidy and helps nobody."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<FactsTable rows={[{ label: "IBAN", value: "DE02 1203 0000 0000 2020 51", variant: "iban" }]} />
{/snippet}

{#snippet dodontBad()}
	<FactsTable rows={[{ label: "IBAN", value: "DE02 …20 51" }]} />
{/snippet}
