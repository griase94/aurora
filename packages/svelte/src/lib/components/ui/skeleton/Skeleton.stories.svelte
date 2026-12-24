<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Skeleton } from "./index.js";
	import { EntityRow } from "../entity-row/index.js";
	import IdChip from "../id-chip/IdChip.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SHAPES = ["line", "block", "row", "stat", "chart"] as const;

	const IMPORT_LINE = 'import { Skeleton } from "@aurora/svelte/skeleton";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Hold the place of content that is still loading, in its real shape, so nothing jumps when it lands.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/skeleton/Skeleton.svelte",
		anatomy: [
			{ n: 1, label: "Frame: aria-busy, one hidden „Lädt …“", selector: '[data-slot="skeleton"]' },
			{ n: 2, label: "Row: EntityRow's inset and line boxes", selector: '[data-slot="skeleton-row"]' },
			{ n: 3, label: "Bar: bg-skeleton with the sweep", selector: ".skeleton-bar" },
		],
		keymap: [],
		canon: [
			{ size: "line", classes: "a bar of 0.62em in the line box of text-micro | meta | body | lead", guard: "skeleton.test.ts" },
			{ size: "row", classes: "px-(--card-pad) py-3 gap-3 sm:gap-4; title text-lead leading-tight; meta text-body mt-0.5", guard: "skeleton.test.ts" },
			{ size: "stat", classes: "text-micro label, text-figure-s value, text-micro sub; gap-1.5", guard: "skeleton.test.ts" },
			{ size: "chart", classes: "seven bars on a hairline baseline; h-40 unless the caller sizes it", guard: "skeleton.test.ts" },
		],
		tokens: ["--skeleton", "--card", "--hairline"],
		related: ["Components/Feedback/EmptyState", "Components/Data display/EntityRow", "Components/Data display/StatCard"],
		guards: ["packages/svelte/src/lib/components/ui/skeleton/skeleton.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"New: the one loading frame. Shapes line, block, row, stat and chart at the real metrics of the content they stand for; a 1.4 s linear sweep that rests under reduced motion; one polite „Lädt …“ after 400 ms.",
			},
			{
				date: "2026-10-27",
				ruling:
					"The row shape stands on EntityRow's own container and grid slots, so it takes the row's metrics at every width (the row's anatomy changes its height below 30rem, to 48rem and in the band); its insets now come from rows-selection.css.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Skeleton",
		component: Skeleton,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			shape: { control: "inline-radio", options: SHAPES, description: "What is loading." },
			count: { control: { type: "number", min: 1, max: 8 }, description: "Repeat the shape." },
			lines: { control: { type: "number", min: 1, max: 6 }, description: "`line` only." },
			lineRole: { control: "inline-radio", options: ["micro", "meta", "body", "lead"], description: "`line` only: the type role." },
			leading: { control: "boolean", description: "`row` only: a 36px leading disc." },
		},
		args: { shape: "row", count: 3, lines: 3, lineRole: "body", leading: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-2xl rounded-surface bg-card shadow-elev-1">
			<Skeleton {...args} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="rounded-surface bg-card shadow-elev-1" style="width: min(36rem, 100%)">
					<Skeleton shape="row" count={3} />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="Skeleton, shape='row'">
			{#snippet specimen()}
				<div class="w-80 rounded-surface bg-card shadow-elev-1"><Skeleton shape="row" /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- One shape per row, no size axis: each frame at a card's width. -->
		<VariantMatrix variants={[...SHAPES]} sizes={[]}>
			{#snippet cell(v)}
				<div class="rounded-surface bg-card p-4 shadow-elev-1" style="width: 100%; max-width: 28rem; min-width: 16rem">
					{#if v === "line"}
						<Skeleton shape="line" lines={3} />
					{:else if v === "block"}
						<Skeleton shape="block" class="h-24" />
					{:else if v === "row"}
						<div class="-mx-4"><Skeleton shape="row" count={2} leading /></div>
					{:else if v === "stat"}
						<Skeleton shape="stat" />
					{:else}
						<Skeleton shape="chart" />
					{/if}
				</div>
			{/snippet}
		</VariantMatrix>
		<!-- The row at the width it loads at in a real list: the whole content
		     column, so the ragged title and meta bars show their desktop
		     proportions (the matrix cell above is a card's width). -->
		<div class="mt-6 w-full rounded-surface bg-card py-2 shadow-elev-1" data-testid="skeleton-row-wide">
			<Skeleton shape="row" count={3} leading label={null} />
		</div>
	{/snippet}
</Story>

<!-- The no-jump proof: the loading row and the row that replaces it, one
     under the other, at the same width. Their heights match. -->
<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["laeuft", "ruhe"]}
			rule="The frame takes the content's own box: the row skeleton and the EntityRow that replaces it (a chip in its meta, as most rows carry) are the same height, so the list does not jump when the data lands. apps/docs/tests/kit/status-feedback.spec.ts measures both at 390 and 1440."
			ruleSource="Skeleton.svelte, EntityRow.svelte"
		>
			{#snippet specimen()}
				<div class="grid gap-3" style="width: min(36rem, 90vw)">
					<div class="rounded-surface bg-card shadow-elev-1" data-testid="skeleton-loading">
						<Skeleton shape="row" label={null} />
					</div>
					<div class="rounded-surface bg-card shadow-elev-1" data-testid="skeleton-loaded">
						<EntityRow variant="flush" title="Kabelbinder und Gaffa">
							{#snippet meta()}<IdChip value="AUS-2026-0031" /><span>12.03.2026</span>{/snippet}
							{#snippet trailing()}<span class="text-lead font-semibold tabular-nums text-ink-900">−48,60 €</span>{/snippet}
						</EntityRow>
					</div>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The frame has the shape of the list that will arrive: rows at their real height, so the page does not move when the data lands, and the reader already sees what kind of thing is coming."
			badWhy="A spinner in the middle of an empty card. It says „wait“ without saying for what, and when the rows arrive the card grows and everything below it jumps."
		>
			{#snippet good()}
				<div class="w-64 rounded-surface bg-card shadow-elev-1"><Skeleton shape="row" count={2} label={null} /></div>
			{/snippet}
			{#snippet bad()}
				<div class="grid h-24 w-64 place-items-center rounded-surface bg-card shadow-elev-1">
					<span class="size-5 rounded-full border-2 border-ink-300 border-t-transparent"></span>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- A flex item takes the row's width. In a parent as wide as its content the
     frame keeps 4rem of its own. A margin and a size of the caller's count. -->
<Story name="Shrinking parents" exportName="ShrinkingParents">
	{#snippet template()}
		<div class="grid w-full max-w-lg grid-cols-[minmax(0,1fr)] gap-4">
			<div class="flex" data-testid="flex-item"><Skeleton shape="row" label={null} /></div>
			<div><div class="inline-flex" data-testid="inline-flex"><Skeleton shape="line" lines={2} label={null} /></div></div>
			<div data-testid="margin"><Skeleton class="mx-4" shape="line" label={null} /></div>
			<div class="flex" data-testid="sized"><Skeleton class="w-24" shape="line" label={null} /></div>
		</div>
	{/snippet}
</Story>
