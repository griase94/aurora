<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Delta } from "@aurora/svelte/delta";
	import { de } from "@aurora/svelte/locales/de";
	import { StatCard, StatCardStrip } from "@aurora/svelte/stat-card";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const VARIANTS = ["plain", "tint"] as const;
	const SIZES = ["sm", "md"] as const;
	const euro = (n: number) =>
		new Intl.NumberFormat("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
	const euroDe = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);
	const shekel = (n: number) => new Intl.NumberFormat("he", { style: "currency", currency: "ILS" }).format(n);

	const kit: KitParameters = {
		importLine: 'import { Delta } from "@aurora/svelte/delta";',
		status: "unverified",
		purpose: "Say how far a figure moved and against what, without taking up for good.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/delta/Delta.svelte",
		anatomy: [
			{ n: 1, label: "Arrow: the direction, or a dash", selector: '[data-slot="delta-arrow"]' },
			{ n: 2, label: "Number: with its sign, and the verdict where there is one", selector: '[data-slot="delta-number"]' },
			{ n: 3, label: "Period: what it is compared with", selector: '[data-slot="delta-period"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "12 px text, 9 px arrow", guard: "under a figure, in the meta slot of a StatCard" },
			{ size: "md", classes: "13 px text, 9 px arrow", guard: "the default, in a line of body text" },
		],
		tokens: [
			"--au-ink-2",
			"--au-ink-3",
			"--au-success-text",
			"--au-success-tint",
			"--au-success-on-tint",
			"--au-chart-negative-strong",
			"--au-neutral-tint",
			"--au-neutral-on-tint",
			"--au-tint-mix",
			"--au-tint-ground",
			"--au-radius-inner",
		],
		related: ["Components/Charts/Sparkline", "Components/Data display/StatCard", "Components/Status & identity/StatusPill"],
		guards: [
			"packages/svelte/src/lib/components/ui/delta/reading.test.ts",
			"packages/svelte/src/lib/components/ui/delta/Delta.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/Delta",
		component: Delta,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			measure: { control: "inline-radio", options: ["percent", "amount", "both"] },
			better: { control: "inline-radio", options: ["neither", "up", "down"] },
			variant: { control: "inline-radio", options: [...VARIANTS] },
			size: { control: "inline-radio", options: [...SIZES] },
			format: { control: false },
		},
		args: {
			value: 4120,
			previous: 3650,
			measure: "percent",
			period: "last year",
			better: "neither",
			variant: "plain",
			size: "md",
		},
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-64 max-w-full">
					<StatCard label="Donations" value="€4,120" format="money" sub="this year">
						{#snippet meta()}<Delta size="sm" value={4120} previous={3650} period="last year" />{/snippet}
					</StatCard>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<Delta value={4120} previous={3650} period="last year" />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Measures" exportName="Measures" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-3">
			<code class="text-meta text-ink-500">percent</code>
			<Delta value={4120} previous={3650} format={euro} period="last year" />
			<code class="text-meta text-ink-500">amount</code>
			<Delta measure="amount" value={4120} previous={3650} format={euro} period="last year" />
			<code class="text-meta text-ink-500">both</code>
			<Delta measure="both" value={4120} previous={3650} format={euro} period="last year" />
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col items-start gap-3">
			<Delta value={4120} previous={3650} period="last year" />
			<Delta value={3180} previous={3650} period="last year" />
			<Delta value={3650} previous={3650} period="last year" />
			<Delta value={3655} previous={3650} period="last year" />
			<!-- The same small change, told as an amount. -->
			<Delta measure="both" value={3655} previous={3650} format={euro} period="last year" />
			<!-- From zero and from below zero there is no useful percentage: the amount. -->
			<Delta value={420} previous={0} format={euro} period="last year" />
			<Delta value={-120} previous={-900} format={euro} period="last year" />
			<Delta change={-35} period="last week" />
		</div>
	{/snippet}
</Story>

<Story name="Better" exportName="Better" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-3 text-body text-ink-700">
			<span>Members</span>
			<Delta better="up" value={128} previous={114} period="last year" />
			<span>Donations</span>
			<Delta better="up" value={3180} previous={3650} period="last year" />
			<span>Open dues</span>
			<Delta better="down" value={6} previous={9} period="last month" />
			<span>Days until paid</span>
			<Delta better="down" measure="amount" value={19} previous={14} period="last month" />
			<span>Spending</span>
			<Delta value={2210} previous={1980} period="last year" />
		</div>
	{/snippet}
</Story>

<Story name="Variants" exportName="Variants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col items-start gap-4">
			{#each VARIANTS as variant (variant)}
				{#each SIZES as size (size)}
					<div class="flex flex-wrap items-center gap-3">
						<code class="w-32 text-meta text-ink-500">{variant} {size}</code>
						<Delta {variant} {size} value={4120} previous={3650} period="last year" />
						<Delta {variant} {size} better="up" value={4120} previous={3650} period="last year" />
						<Delta {variant} {size} better="up" value={3180} previous={3650} period="last year" />
					</div>
				{/each}
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="In a strip"
	exportName="InAStrip"
	tags={["!dev"]}
	play={async ({ canvasElement, step }) => {
		await step("Two cards beside each other start their figures on one line", async () => {
			const tops = (slot: string) =>
				[...canvasElement.querySelectorAll(`[data-slot="${slot}"]`)].map((el) => el.getBoundingClientRect().top);
			const [card, neighbour] = tops("stat-card");
			/* Very narrow, the cards stand under each other and share no line. */
			if (card !== neighbour) return;
			const [first, second] = tops("delta-figure");
			await expect(first).toBeCloseTo(second ?? Number.NaN, 0);
		});
	}}
>
	{#snippet template()}
		<div lang="de">
			<AuroraRoot locale="de-DE" messages={de}>
				<StatCardStrip label="Kennzahlen des Jahres">
					<StatCard label="Spenden" value={euroDe(4120)} format="money" sub="dieses Jahr">
						{#snippet meta()}<Delta size="sm" better="up" value={4120} previous={3650} period="im Vorjahr" against="zum Vorjahr" />{/snippet}
					</StatCard>
					<StatCard label="Ausgaben" value={euroDe(2210.4)} format="money" sub="dieses Jahr">
						{#snippet meta()}<Delta size="sm" value={2210.4} previous={2380} period="im Vorjahr" against="zum Vorjahr" />{/snippet}
					</StatCard>
					<StatCard label="Offene Beiträge" value="9" format="count" sub="heute">
						{#snippet meta()}<Delta size="sm" better="down" measure="amount" value={9} previous={6} period="im Vormonat" against="zum Vormonat" />{/snippet}
					</StatCard>
				</StatCardStrip>
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de">
			<AuroraRoot locale="de-DE" messages={de} class="flex max-w-56 flex-col items-start gap-4">
				<Delta
					measure="both"
					value={12_345_678.9}
					previous={9_876_543.21}
					format={euroDe}
					better="up"
					period="in den ersten neun Monaten des letzten Jahres"
					against="zu den ersten neun Monaten des letzten Jahres"
				/>
				<Delta
					variant="tint"
					value={3180}
					previous={3650}
					better="up"
					period="in den ersten neun Monaten des letzten Jahres"
					against="zu den ersten neun Monaten des letzten Jahres"
				/>
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="he" class="flex flex-col items-start gap-3">
			<Delta
				value={4120}
				previous={3650}
				measure="both"
				format={shekel}
				period="שנה שעברה"
				messages={{ more: ({ figure, period }) => `${figure} יותר מאשר ${period}`, against: ({ period }) => `לעומת ${period}` }}
			/>
			<Delta
				variant="tint"
				value={3180}
				previous={3650}
				period="שנה שעברה"
				messages={{ less: ({ figure, period }) => `${figure} פחות מאשר ${period}`, against: ({ period }) => `לעומת ${period}` }}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [120, 200, 320] as width (width)}
				<div class="max-w-full" style:inline-size="{width}px">
					<Delta measure="both" better="up" value={4120} previous={3650} format={euro} period="last year" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<div class="flex flex-col items-start gap-4">
			<Delta value={4120} previous={3650} period="the same months of last year" />
			<Delta variant="tint" better="down" value={4120} previous={3650} period="the same months of last year" />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The caller says which direction is good. Fewer open dues are good news, so the fall is green and the word better stands beside the number."
			badWhy="Up is taken for good: more open dues in green. Leave better out where a direction has no verdict."
		>
			{#snippet good()}
				<div class="w-56 max-w-full">
					<StatCard label="Open dues" value="6" format="count" sub="today">
						{#snippet meta()}<Delta size="sm" better="down" value={6} previous={9} period="last month" />{/snippet}
					</StatCard>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-56 max-w-full">
					<StatCard label="Open dues" value="9" format="count" sub="today">
						{#snippet meta()}<Delta size="sm" better="up" value={9} previous={6} period="last month" />{/snippet}
					</StatCard>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
