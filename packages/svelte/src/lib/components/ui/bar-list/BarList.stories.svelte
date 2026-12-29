<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { BarList } from "@aurora/svelte/bar-list";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import type { BarListRuler } from "@aurora/svelte/studio-looks";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AREAS, AREAS_BEFORE, COSTS, euros, FLOWS, type DemoBar, type DemoLang } from "./demo-bars.js";

	const SIZES = ["sm", "md", "lg"] as const;
	const RULERS: { ruler: BarListRuler; note: string }[] = [
		{ ruler: "track", note: "a quiet track in every row, with a mark at zero (the default)" },
		{ ruler: "line", note: "no track, one line at zero" },
	];
	const eur = euros("en");
	const cents = euros("en", 2);
	const read = {
		getKey: (b: DemoBar) => b.id,
		getLabel: (b: DemoBar) => b.name,
		getValue: (b: DemoBar) => b.amount,
	};
	const readDetail = { ...read, getDetail: (b: DemoBar) => b.detail };
	/** An amount, twice it, and what is hardly there on either side of zero. */
	const SCALE: DemoBar[] = [
		{ id: "one", name: "Once", amount: 1000 },
		{ id: "two", name: "Twice", amount: 2000 },
		{ id: "back", name: "Once, below", amount: -1000 },
		{ id: "little", name: "One euro", amount: 1 },
		{ id: "less", name: "One euro, below", amount: -1 },
	];
	const LONG: DemoBar[] = [
		{ id: "a", name: "Übungsleiterpauschalen und Aufwandsentschädigungen", amount: 1234567.89, detail: "128 Buchungen" },
		{ id: "b", name: "Donaudampfschifffahrtsgesellschaft", amount: -845120.5, detail: "7 Buchungen" },
		{ id: "c", name: "Versicherungen", amount: 0, detail: "keine" },
	];
	const FILLS: Record<string, string> = { rent: "oklch(0.6 0.11 240)", fees: "oklch(0.6 0.13 330)" };

	const kit: KitParameters = {
		importLine: 'import { BarList } from "@aurora/svelte/bar-list";',
		status: "unverified",
		purpose: "Compare a few amounts of one kind on one ruler, above and below zero.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/bar-list/BarList.svelte",
		anatomy: [
			{ n: 1, label: "Label", selector: '[data-slot="bar-list-label"]' },
			{ n: 2, label: "Name", selector: '[data-slot="bar-list-name"]' },
			{ n: 3, label: "Bar on its track", selector: '[data-slot="bar-list-track"]' },
			{ n: 4, label: "Zero mark", selector: '[data-slot="bar-list-zero"]' },
			{ n: 5, label: "Amount", selector: '[data-slot="bar-list-value"]' },
			{ n: 6, label: "Detail", selector: '[data-slot="bar-list-detail"]' },
			{ n: 7, label: "Result", selector: '[data-slot="bar-list-result"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "4 px bars", guard: "in a dense card" },
			{ size: "md", classes: "8 px bars", guard: "the default" },
			{ size: "lg", classes: "12 px bars", guard: "two or three amounts alone in a card" },
		],
		tokens: [
			"--au-bar-list-width",
			"--au-bar-list-track",
			"--au-ink-1",
			"--au-ink-2",
			"--au-ink-3",
			"--au-chart-track",
			"--au-edge-rule",
		],
		related: ["Components/Data display/StackedMeter", "Components/Data display/Meter", "Components/Data display/FactsTable"],
		guards: [
			"packages/svelte/src/lib/components/ui/bar-list/BarList.test.ts",
			"packages/svelte/src/lib/components/ui/bar-list/bar-list-math.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/BarList",
		component: BarList,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			min: { control: "number" },
			max: { control: "number" },
			size: { control: "inline-radio", options: [...SIZES] },
			loading: { control: "boolean" },
		},
		args: { label: "Result by area", size: "md" },
	});
</script>

{#snippet cards(lang: DemoLang)}
	{@const money = euros(lang)}
	{@const de = lang === "de"}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] items-start gap-4">
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<BarList label={de ? "Ergebnis je Bereich" : "Result by area"} items={AREAS[lang]} {...read} format={money} />
		</div>
		<div class="{CARD_SURFACE} {CARD_PAD}">
			<BarList
				label={de ? "Einnahmen und Ausgaben" : "Income and expenses"}
				items={FLOWS[lang]}
				{...read}
				result={{ label: de ? "Differenz" : "Difference", value: -1200 }}
				format={money}
			/>
		</div>
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-xl">
			<BarList
				label={args.label || "Result by area"}
				items={AREAS.en}
				{...readDetail}
				format={eur}
				min={args.min}
				max={args.max}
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
				<div class="w-96 max-w-full">
					<BarList
						label="Result by area"
						items={AREAS.en}
						{...readDetail}
						result={{ label: "All areas", value: 2800 }}
						format={eur}
					/>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Below zero" exportName="BelowZero" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-xl"><BarList label="Result by area" items={AREAS.en} {...read} format={eur} /></div>
	{/snippet}
</Story>

<Story name="Two amounts" exportName="TwoAmounts" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md">
			<BarList
				label="Income and expenses"
				items={FLOWS.en}
				{...read}
				result={{ label: "Difference", value: -1200 }}
				size="lg"
				format={cents}
			/>
		</div>
	{/snippet}
</Story>

<Story name="One ruler for two lists" exportName="SharedRuler" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			<BarList label="This year" items={AREAS.en} {...read} min={-1860} max={3180} format={eur} />
			<BarList label="Last year" items={AREAS_BEFORE} {...read} min={-1860} max={3180} format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Detail" exportName="Detail" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-xl flex-col gap-8">
			<BarList label="Costs" items={COSTS.en} {...readDetail} format={eur} />
			<BarList label="Result by area" items={AREAS.en} {...readDetail} format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Colours" exportName="Colours" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-xl flex-col gap-8">
			<figure class="m-0 flex flex-col gap-2">
				<BarList label="Costs" items={COSTS.en} {...read} format={eur} />
				<figcaption class="text-meta text-ink-500">nothing given: every bar in the same ink</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<BarList label="Costs" items={COSTS.en.slice(0, 2)} {...read} getFill={(b) => FILLS[b.id]} format={eur} />
				<figcaption class="text-meta text-ink-500"><code>getFill</code>: a colour the item has everywhere</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<BarList
					label="Open fees"
					items={[
						{ id: "open", name: "Open", amount: 1860, tone: "open" },
						{ id: "overdue", name: "Overdue", amount: 420, tone: "critical" },
					] satisfies DemoBar[]}
					{...read}
					getTone={(b: DemoBar) => b.tone}
					format={eur}
				/>
				<figcaption class="text-meta text-ink-500"><code>getTone</code>: how an item stands</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Own amounts" exportName="OwnAmounts" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-xl">
			<BarList label="Result by area" items={AREAS.en} {...read} format={cents}>
				{#snippet amount(_b, state)}
					{@const at = state.value.lastIndexOf(".")}
					{state.value.slice(0, at)}<span class="font-normal text-ink-500">{state.value.slice(at)}</span>
				{/snippet}
			</BarList>
		</div>
	{/snippet}
</Story>

<Story name="Ruler looks" exportName="RulerLooks" tags={["!dev"]}>
	{#snippet template()}
		<!-- What the bars stand on, one column per candidate, narrow and with room. -->
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			{#each RULERS as { ruler, note } (ruler)}
				<figure class="m-0 flex min-w-0 flex-col gap-6">
					<BarList label="Result by area" items={AREAS.en} {...read} {ruler} format={eur} />
					<BarList label="Costs" items={COSTS.en} {...read} {ruler} format={eur} />
					<figcaption class="text-meta text-ink-500"><code>{ruler}</code> {note}</figcaption>
				</figure>
			{/each}
		</div>
		<div class="mt-10 flex flex-col gap-8">
			{#each RULERS as { ruler } (ruler)}
				<BarList label="Result by area" items={AREAS.en} {...read} {ruler} format={eur} />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Edges" exportName="Edges" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			<BarList label="All below zero" items={AREAS_BEFORE.slice(2)} {...read} format={eur} />
			<BarList label="Short, and too small to draw" items={[COSTS.en[0]!, { id: "short", name: "Materials", amount: -160 }, { id: "between", name: "Postage", amount: -60 }, { id: "less", name: "Food and drink", amount: -1 }]} {...read} format={eur} />
			<BarList label="Too small to draw, above zero" size="sm" items={[COSTS.en[0]!, { id: "less", name: "Food and drink", amount: 1 }]} {...read} format={eur} />
			<BarList label="Too small to draw, on one line" ruler="line" items={[COSTS.en[0]!, { id: "less", name: "Food and drink", amount: 1 }]} {...read} format={eur} />
			<BarList label="Hardly anything below zero" items={[COSTS.en[0]!, { id: "less", name: "Rounding", amount: -1 }]} {...read} format={eur} />
			<BarList label="Nothing yet" items={AREAS.en.map((b) => ({ ...b, amount: 0 }))} {...read} format={eur} />
			<BarList label="A figure is missing" items={AREAS.en.map((b, i) => (i === 1 ? { ...b, amount: Number.NaN } : b))} {...read} format={eur} />
		</div>
	{/snippet}
</Story>

<Story name="Scale" exportName="Scale" tags={["!dev"]}>
	{#snippet template()}
		<BarList label="Once and twice" items={SCALE} {...read} format={eur} />
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			{#each SIZES as size (size)}<BarList label={size} {size} items={AREAS.en} {...read} format={eur} />{/each}
		</div>
	{/snippet}
</Story>

<Story name="Loading" exportName="Loading" tags={["!dev"]}>
	{#snippet template()}
		<!-- Each skeleton beside what replaces it. -->
		<div class="grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-8">
			<BarList label="Costs" items={COSTS.en} {...readDetail} format={eur} loading />
			<BarList label="Costs" items={COSTS.en} {...readDetail} format={eur} />
			<div class="col-span-full flex flex-col gap-8">
				<BarList label="Result by area" items={AREAS.en} {...read} result={{ label: "All areas", value: 2800 }} format={eur} loading />
				<BarList label="Result by area" items={AREAS.en} {...read} result={{ label: "All areas", value: 2800 }} format={eur} />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One ink for every bar: the minus and the side of zero say the sign."
			badWhy="Red for a minus reads as an error, and green for a plus as approval."
		>
			{#snippet good()}<BarList label="Result by area" items={AREAS.en} {...read} format={eur} />{/snippet}
			{#snippet bad()}
				<BarList label="Result by area" items={AREAS.en} {...read} getTone={(b) => (b.amount < 0 ? "critical" : "success")} format={eur} />
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}{@render cards("de")}{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<!-- A card on a phone of 320 and of 390 px, and one with room for a single line. -->
		<div class="flex flex-wrap items-start gap-8">
			{#each ["10rem", "16rem", "20.5rem", "36rem"] as width (width)}
				<div class="flex max-w-full min-w-0 flex-col gap-8" style:width>
					<BarList label="Result by area" items={AREAS.en} {...readDetail} format={eur} />
					<BarList label="Income and expenses" items={FLOWS.en} {...read} result={{ label: "Difference", value: -1200 }} format={cents} />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{#each ["20rem", "36rem"] as width (width)}
				<div class="max-w-full" style:width>
					<BarList
						label="Ergebnis der Tätigkeitsbereiche im laufenden Geschäftsjahr"
						items={LONG}
						{...readDetail}
						result={{ label: "Jahresergebnis vor Rücklagenbildung", value: 389447.39 }}
						format={euros("de", 2)}
					/>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words, large text" exportName="LargeText" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<!-- A phone of 320 px at 200 % text, in the proportions of the usual text size. -->
		<div class="w-40 max-w-full">
			<BarList
				label="Ergebnis der Tätigkeitsbereiche"
				items={LONG}
				{...readDetail}
				result={{ label: "Jahresergebnis", value: 389447.39 }}
				format={euros("de", 2)}
			/>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-col gap-8">
			{#each ["18rem", "36rem"] as width (width)}
				<div class="max-w-full" style:width>
					<BarList
						label="النتيجة"
						items={[
							{ id: "a", name: "حفلات", amount: 3180, detail: "14" },
							{ id: "b", name: "ورش", amount: -1240, detail: "6" },
						] satisfies DemoBar[]}
						{...readDetail}
					/>
				</div>
			{/each}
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
