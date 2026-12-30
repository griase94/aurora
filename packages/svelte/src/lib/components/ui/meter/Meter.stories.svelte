<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import { Meter, StackedMeter } from "@aurora/svelte/meter";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AGES, euros, FEES, type DemoLang } from "./demo-meters.js";
	import type { MeterFill } from "./meter-looks.js";

	const SIZES = ["sm", "md", "lg"] as const;
	const FILLS: { fill: MeterFill; note: string }[] = [
		{ fill: "ink", note: "ships: the body ink" },
		{ fill: "brand", note: "the primary text colour" },
		{ fill: "soft", note: "the mark of the open tone" },
	];
	const eur = euros("en");

	/** The words of the card row, once per language. */
	const COPY = {
		en: {
			allowance: "Rental allowance",
			allowanceNote: "For the year, across all rooms",
			progress: "Year-end checks",
			receipts: "Receipts checked",
			statements: "Statements matched",
			travel: "Travel budget",
			fees: "Fees",
			ages: "Open invoices",
		},
		de: {
			allowance: "Freibetrag Vermietung",
			allowanceNote: "Für das Jahr, über alle Räume",
			progress: "Prüfungen zum Jahresende",
			receipts: "Belege geprüft",
			statements: "Auszüge abgeglichen",
			travel: "Reisebudget",
			fees: "Beiträge",
			ages: "Offene Rechnungen",
		},
	} as const;

	const kit: KitParameters = {
		importLine: 'import { Meter } from "@aurora/svelte/meter";',
		status: "unverified",
		purpose: "Show how much of a whole is reached, used up or left: the words give the answer, the bar the proportion.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/meter/Meter.svelte",
		anatomy: [
			{ n: 1, label: "Label", selector: '[data-slot="meter-label"]' },
			{ n: 2, label: "Readout, with the sign of its state", selector: '[data-slot="meter-readout"]' },
			{ n: 3, label: "Bar", selector: '[data-slot="meter-bar"]' },
			{ n: 4, label: "Captions of a limit", selector: '[data-slot="meter-captions"]' },
			{ n: 5, label: "Description", selector: '[data-slot="meter-description"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "4 px bar", guard: "in a dense row, or as a bare bar" },
			{ size: "md", classes: "8 px bar", guard: "the default of a line" },
			{ size: "lg", classes: "12 px bar", guard: "the default under a figure" },
		],
		tokens: [
			"--au-meter-fill",
			"--au-meter-track",
			"--au-meter-width",
			"--au-ink-2",
			"--au-chart-track",
			"--au-edge-rule",
			"--au-warn-mark",
			"--au-critical-mark",
			"--au-success-text",
			"--au-warn-text",
			"--au-critical-text",
		],
		related: [
			"Components/Data display/StackedMeter",
			"Components/Data display/StatCard",
			"Components/Status & identity/StatusPill",
		],
		guards: [
			"packages/svelte/src/lib/components/ui/meter/Meter.test.ts",
			"packages/svelte/src/lib/components/ui/meter/meter-math.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Meter",
		component: Meter,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			value: { control: "number" },
			max: { control: "number" },
			layout: { control: "inline-radio", options: ["line", "figure"] },
			meaning: { control: "inline-radio", options: ["goal", "limit"] },
			readout: { control: "inline-radio", options: ["of", "percent", "remaining"] },
			warnAt: { control: "inline-radio", options: ["early", "regular", "late"] },
			size: { control: "inline-radio", options: [...SIZES] },
			marks: { control: "boolean" },
			description: { control: "text" },
			loading: { control: "boolean" },
		},
		args: { label: "Receipts checked", value: 18, max: 24, layout: "line", meaning: "goal", readout: "of", warnAt: "regular" },
	});
</script>

{#snippet cardRow(lang: DemoLang)}
	{@const c = COPY[lang]}
	{@const money = euros(lang)}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] items-start gap-4">
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<Meter layout="figure" meaning="limit" label={c.allowance} value={41200} max={50000} format={money} description={c.allowanceNote} />
		</div>
		<div class="{CARD_SURFACE} {CARD_PAD} flex flex-col gap-6">
			<Meter label={c.receipts} value={18} max={24} />
			<Meter label={c.statements} value={12} max={12} />
			<Meter label={c.travel} meaning="limit" value={6900} max={6000} format={money} />
		</div>
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<StackedMeter
				label={c.fees}
				items={FEES[lang]}
				getKey={(p) => p.id}
				getLabel={(p) => p.name}
				getValue={(p) => p.amount}
				getTone={(p) => p.tone}
				legend="list"
				format={money}
			/>
		</div>
	</div>
{/snippet}

{#snippet goals(lang: DemoLang)}
	{@const label = COPY[lang].receipts}
	<div class="flex max-w-md flex-col gap-6">
		<Meter {label} value={0} max={24} />
		<Meter {label} value={3} max={2500} readout="percent" />
		<Meter {label} value={18} max={24} />
		<Meter {label} value={2490} max={2500} readout="percent" />
		<Meter {label} value={24} max={24} />
	</div>
{/snippet}

{#snippet limits(lang: DemoLang)}
	{@const label = COPY[lang].allowance}
	{@const money = euros(lang)}
	<div class="flex max-w-md flex-col gap-6">
		<Meter {label} meaning="limit" marks value={21500} max={50000} format={money} />
		<Meter {label} meaning="limit" marks value={41200} max={50000} format={money} />
		<Meter {label} meaning="limit" marks value={50000} max={50000} format={money} />
		<Meter {label} meaning="limit" marks value={51200} max={50000} format={money} />
		<Meter {label} meaning="limit" marks value={140000} max={50000} format={money} />
	</div>
{/snippet}

{#snippet readouts(lang: DemoLang)}
	{@const label = COPY[lang].allowance}
	{@const money = euros(lang)}
	<div class="grid max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-x-8 gap-y-6">
		{#each ["of", "percent", "remaining"] as const as readout (readout)}
			<Meter {label} meaning="limit" value={31200} max={50000} format={money} {readout} />
			<Meter {label} meaning="limit" layout="figure" value={31200} max={50000} format={money} {readout} />
		{/each}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-md">
			<Meter
				layout={args.layout === "figure" ? "figure" : "line"}
				label={args.label ?? ""}
				value={args.value ?? 0}
				max={args.max ?? 0}
				meaning={args.meaning}
				readout={args.readout}
				warnAt={args.warnAt}
				size={args.size}
				marks={args.marks}
				description={args.description}
				loading={args.loading}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render cardRow("en")}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-80 max-w-full">
					<Meter layout="figure" meaning="limit" label="Rental allowance" value={41200} max={50000} format={eur} description="For the year, across all rooms" />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Layouts" exportName="Layouts" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			<Meter label="Receipts checked" value={18} max={24} />
			<Meter layout="figure" label="Receipts checked" value={18} max={24} description="Ends on 31 March" />
			<div class="flex items-center gap-3 self-start text-body text-ink-700">
				<span id="{ctx.id}-bare" class="flex-none">Room for guests</span>
				<Meter layout="bare" aria-labelledby="{ctx.id}-bare" value={18} max={24} class="min-w-16 flex-1" />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="A goal" exportName="Goal" tags={["!dev"]}>
	{#snippet template()}{@render goals("en")}{/snippet}
</Story>

<Story name="A limit" exportName="Limit" tags={["!dev"]}>
	{#snippet template()}{@render limits("en")}{/snippet}
</Story>

<Story name="Warning mark" exportName="WarnAt" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			{#each ["early", "regular", "late", 0.5] as const as warnAt (warnAt)}
				<Meter label="Storage, {typeof warnAt === 'number' ? 'half' : warnAt}" meaning="limit" {warnAt} marks value={42} max={100} readout="percent" />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Readouts" exportName="Readouts" tags={["!dev"]}>
	{#snippet template()}{@render readouts("en")}{/snippet}
</Story>

<Story name="Missing figure" exportName="Missing" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md"><Meter label="Receipts checked" value={Number.NaN} max={24} /></div>
	{/snippet}
</Story>

<Story name="Own words" exportName="OwnWords" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md">
			<Meter label="Workshop places" value={11} max={16} readout={(s) => `${s.format(s.max - s.value)} places free`} />
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			{#each SIZES as size (size)}<Meter label={size} {size} value={18} max={24} />{/each}
		</div>
	{/snippet}
</Story>

<Story name="Resting fill" exportName="RestingFill" tags={["!dev"]}>
	{#snippet template()}
		<!-- The fill of a bar that asks for nothing, one card per candidate. -->
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4">
			{#each FILLS as { fill, note } (fill)}
				<figure class="m-0 flex min-w-0 flex-col gap-2">
					<div class="{CARD_SURFACE} {CARD_PAD} flex flex-col gap-6">
						<Meter layout="figure" label="Goal of the year" value={31200} max={50000} format={eur} restingFill={fill} />
						<Meter label="Receipts checked" value={18} max={24} restingFill={fill} />
						<Meter label="Statements matched" value={12} max={12} restingFill={fill} />
					</div>
					<figcaption class="text-meta text-ink-500"><code>{fill}</code> {note}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In a card" exportName="InCard" tags={["!dev"]}>
	{#snippet template()}
		<!-- A section of a record: one large figure, and what stands behind it. -->
		<section class="{CARD_SURFACE} {CARD_PAD} @container max-w-4xl">
			<p class="m-0 mb-4 text-title-s font-semibold text-ink-900">Funding</p>
			<div class="grid gap-6 @2xl:grid-cols-2 @2xl:gap-12">
				<Meter layout="figure" label="Raised so far" value={31200} max={50000} format={eur} description="Ends on 31 March" />
				<div class="flex flex-col gap-6">
					<Meter label="Pledges confirmed" value={42} max={60} />
					<Meter label="Room rent" meaning="limit" value={6900} max={6000} format={eur} />
				</div>
			</div>
		</section>
	{/snippet}
</Story>

<Story name="Loading" exportName="Loading" tags={["!dev"]}>
	{#snippet template()}
		<!-- Each skeleton beside what replaces it: nothing moves. -->
		<div class="grid max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			<Meter label="Receipts checked" value={0} max={0} loading />
			<Meter label="Receipts checked" value={18} max={24} />
			<Meter layout="figure" label="Rental allowance" meaning="limit" value={0} max={0} loading />
			<Meter layout="figure" label="Rental allowance" meaning="limit" value={31200} max={50000} format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The words say how much is used and of what. The bar only makes it quick to see."
			badWhy="A bar alone: everybody guesses a number, and a screen reader hears nothing it can use."
		>
			{#snippet good()}
				<Meter label="Travel budget" meaning="limit" value={4100} max={6000} format={eur} />
			{/snippet}
			{#snippet bad()}
				<Meter layout="bare" aria-label="Budget" value={4100} max={6000} />
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{@render cardRow("de")}
			{@render limits("de")}
			{@render readouts("de")}
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["10rem", "20rem", "32rem"] as width (width)}
				<div class="flex max-w-full min-w-0 flex-col gap-6" style:width>
					<Meter label="Receipts checked" value={18} max={24} />
					<Meter layout="figure" meaning="limit" label="Rental allowance" value={1234567} max={2000000} format={eur} />
					<Meter label="Travel budget" meaning="limit" marks value={10500} max={6000} format={eur} />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex w-[320px] max-w-full flex-col gap-6">
			<Meter
				label="Aufwandsentschädigungen und Übungsleiterpauschalen im laufenden Geschäftsjahr"
				meaning="limit"
				marks
				value={1234567}
				max={1500000}
				format={euros("de")}
				description="Donaudampfschifffahrtsgesellschaftskapitänsvereinigung, alle Abteilungen"
			/>
			<Meter
				layout="figure"
				label="Aufwandsentschädigungen und Übungsleiterpauschalen"
				meaning="limit"
				value={1234567890}
				max={1500000000}
				format={euros("de")}
			/>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex max-w-md flex-col gap-6">
			<Meter label="الإيصالات" value={18} max={24} readout="percent" />
			<Meter label="الميزانية" meaning="limit" value={41} max={50} readout="percent" />
			<Meter label="الميزانية" meaning="limit" marks value={60} max={50} readout="percent" />
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex flex-col gap-6 rounded-xl bg-(--au-surface) p-4">
			{@render cardRow("en")}
			<StackedMeter label={COPY.en.ages} items={AGES.en} getKey={(p) => p.id} getLabel={(p) => p.name} getValue={(p) => p.amount} format={eur} />
		</AuroraRoot>
	{/snippet}
</Story>
