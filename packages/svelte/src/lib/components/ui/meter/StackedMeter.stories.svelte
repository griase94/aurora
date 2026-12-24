<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import { StackedMeter } from "@aurora/svelte/meter";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AGES, euros, FEES, type DemoLang, type DemoPart } from "./demo-meters.js";

	const SIZES = ["sm", "md", "lg"] as const;
	const LEGENDS = ["inline", "list", "none"] as const;
	const eur = euros("en");
	const read = {
		getKey: (p: DemoPart) => p.id,
		getLabel: (p: DemoPart) => p.name,
		getValue: (p: DemoPart) => p.amount,
	};
	const readTone = { ...read, getTone: (p: DemoPart) => p.tone };
	/** Parts so small beside the first that only their least width shows them. */
	const SMALL: DemoPart[] = [
		{ id: "a", name: "Main hall", amount: 9940 },
		{ id: "b", name: "Studio", amount: 40 },
		{ id: "c", name: "Cellar", amount: 20 },
	];
	const LONG: DemoPart[] = [
		{ id: "a", name: "Übungsleiterpauschalen und Aufwandsentschädigungen", amount: 1234567 },
		{ id: "b", name: "Donaudampfschifffahrtsgesellschaft", amount: 845120 },
		{ id: "c", name: "Versicherungen", amount: 98400 },
	];

	const kit: KitParameters = {
		importLine: 'import { StackedMeter } from "@aurora/svelte/meter";',
		status: "unverified",
		purpose: "Show how one whole splits into a few parts, each with its name, its value and its share.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/meter/StackedMeter.svelte",
		anatomy: [
			{ n: 1, label: "Label", selector: '[data-slot="meter-label"]' },
			{ n: 2, label: "Readout: the total", selector: '[data-slot="meter-readout"]' },
			{ n: 3, label: "Bar", selector: '[data-slot="stacked-meter-bar"]' },
			{ n: 4, label: "Legend", selector: '[data-slot="stacked-meter-legend"]' },
			{ n: 5, label: "Swatch", selector: '[data-slot="stacked-meter-swatch"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "4 px bar", guard: "in a dense row" },
			{ size: "md", classes: "8 px bar", guard: "the default of a line" },
			{ size: "lg", classes: "12 px bar", guard: "the default under a figure" },
		],
		tokens: [
			"--au-meter-width",
			"--au-stacked-meter-track",
			"--au-ink-1",
			"--au-ink-2",
			"--au-ink-3",
			"--au-surface-raised",
			"--au-chart-track",
			"--au-edge-rule",
			"--au-edge-hairline",
			"--au-radius-inner",
		],
		related: ["Components/Data display/Meter", "Components/Data display/FactsTable"],
		guards: [
			"packages/svelte/src/lib/components/ui/meter/StackedMeter.test.ts",
			"packages/svelte/src/lib/components/ui/meter/meter-math.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/StackedMeter",
		component: StackedMeter,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			max: { control: "number" },
			layout: { control: "inline-radio", options: ["line", "figure"] },
			legend: { control: "inline-radio", options: [...LEGENDS] },
			readout: { control: "inline-radio", options: ["total", "none"] },
			size: { control: "inline-radio", options: [...SIZES] },
			loading: { control: "boolean" },
		},
		args: { label: "Fees", layout: "line", legend: "inline", readout: "total" },
	});
</script>

{#snippet cards(lang: DemoLang)}
	{@const money = euros(lang)}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] items-start gap-4">
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<StackedMeter label={lang === "de" ? "Beiträge" : "Fees"} items={FEES[lang]} {...readTone} legend="list" format={money} />
		</div>
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<StackedMeter layout="figure" label={lang === "de" ? "Offene Rechnungen" : "Open invoices"} items={AGES[lang]} {...read} format={money} />
		</div>
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-md">
			<StackedMeter
				label={args.label ?? ""}
				items={FEES.en}
				{...readTone}
				format={eur}
				max={args.max}
				layout={args.layout}
				legend={args.legend}
				readout={args.readout}
				size={args.size}
				loading={args.loading}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render cards("en")}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-80 max-w-full"><StackedMeter label="Fees" items={FEES.en} {...readTone} legend="list" format={eur} /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Legends" exportName="Legends" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			{#each LEGENDS as legend (legend)}
				<figure class="m-0 flex flex-col gap-2">
					<StackedMeter label="Fees" items={FEES.en} {...readTone} {legend} format={eur} />
					<figcaption class="text-meta text-ink-500"><code>legend="{legend}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Colours" exportName="Colours" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			<figure class="m-0 flex flex-col gap-2">
				<StackedMeter label="Open invoices" items={AGES.en} {...read} format={eur} />
				<figcaption class="text-meta text-ink-500">nothing given: steps of ink, up to four of them clearly apart</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<StackedMeter label="Fees" items={FEES.en} {...readTone} format={eur} />
				<figcaption class="text-meta text-ink-500"><code>getTone</code>: how a part stands</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<StackedMeter
					label="Income"
					items={SMALL.slice(0, 1).concat({ id: "d", name: "Donations", amount: 4100 })}
					{...read}
					getFill={(p) => (p.id === "d" ? "var(--au-info-mark)" : undefined)}
					format={eur}
				/>
				<figcaption class="text-meta text-ink-500"><code>getFill</code>: a colour the part has everywhere</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Parts of a larger whole" exportName="LargerWhole" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md"><StackedMeter label="Budget planned" items={AGES.en} {...read} max={6000} format={eur} /></div>
	{/snippet}
</Story>

<Story name="Edges" exportName="Edges" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			<StackedMeter label="Small parts" items={SMALL} {...read} legend="list" format={eur} />
			<StackedMeter label="Small parts, large bar" size="lg" items={SMALL} {...read} format={eur} />
			<StackedMeter label="Nothing yet" items={FEES.en.map((p) => ({ ...p, amount: 0 }))} {...readTone} format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Own entries" exportName="OwnEntries" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md">
			<StackedMeter label="Fees" items={FEES.en} {...readTone} format={eur}>
				{#snippet item(p, state)}
					<span class="tabular-nums"><b class="font-semibold text-ink-900">{state.share}</b> {p.name.toLowerCase()}</span>
				{/snippet}
			</StackedMeter>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			{#each SIZES as size (size)}<StackedMeter label={size} {size} items={FEES.en} {...readTone} format={eur} />{/each}
		</div>
	{/snippet}
</Story>

<Story name="Loading" exportName="Loading" tags={["!dev"]}>
	{#snippet template()}
		<!-- Each skeleton beside what replaces it. -->
		<div class="grid max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			<StackedMeter label="Fees" items={[] as DemoPart[]} {...readTone} legend="list" loading />
			<StackedMeter label="Fees" items={FEES.en} {...readTone} legend="list" format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A few parts of one sum, each with its name and its value."
			badWhy="Colours without names: nobody can tell which part is which."
		>
			{#snippet good()}<StackedMeter label="Fees" items={FEES.en} {...readTone} format={eur} />{/snippet}
			{#snippet bad()}<StackedMeter label="Fees" items={FEES.en} {...readTone} legend="none" readout="none" />{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}{@render cards("de")}{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["10rem", "20rem", "32rem"] as width (width)}
				<div class="flex max-w-full min-w-0 flex-col gap-6" style:width>
					<StackedMeter label="Fees" items={FEES.en} {...readTone} format={eur} />
					<StackedMeter label="Open invoices" items={AGES.en} {...read} legend="list" format={eur} />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex w-[320px] max-w-full flex-col gap-8">
			<StackedMeter label="Ausgaben im laufenden Geschäftsjahr" items={LONG} {...read} format={euros("de")} />
			<StackedMeter label="Ausgaben im laufenden Geschäftsjahr" items={LONG} {...read} legend="list" format={euros("de")} />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="max-w-md">
			<StackedMeter
				label="الرسوم"
				items={[
					{ id: "a", name: "مدفوع", amount: 5240 },
					{ id: "b", name: "مفتوح", amount: 1860, tone: "open" },
				] satisfies DemoPart[]}
				{...readTone}
				legend="list"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="rounded-xl bg-(--au-surface) p-4">
			{@render cards("en")}
		</AuroraRoot>
	{/snippet}
</Story>
