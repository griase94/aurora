<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Quote } from "@aurora/svelte/quote";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIZES = ["sm", "md"] as const;
	const REQUESTS = [
		{ item: "Tile saw", author: "Ada Amsel", words: "Could I keep it until Friday?" },
		{ item: "Long ladder", author: "Bo Birke", words: "One rung is loose, I tied a ribbon to it." },
	];

	const kit: KitParameters = {
		importLine: 'import { Quote } from "@aurora/svelte/quote";',
		status: "unverified",
		purpose: "Set a person's own words off from the text around them.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/quote/Quote.svelte",
		anatomy: [
			{ n: 1, label: "Words", selector: '[data-slot="quote-text"]' },
			{ n: 2, label: "Author", selector: '[data-slot="quote-author"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "text-body, 8 px from the line", guard: "for a row in a list" },
			{ size: "md", classes: "text-lead, 12 px from the line", guard: "on its own; the default" },
		],
		tokens: ["--au-edge-input", "--au-ink-1", "--au-ink-3"],
		related: ["Components/Data display/Separator", "Components/Feedback/Callout"],
		guards: ["packages/svelte/src/lib/components/ui/quote/Quote.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Quote",
		component: Quote,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			author: { control: "text" },
			size: { control: "inline-radio", options: [...SIZES] },
		},
		args: { author: "Ada Amsel", size: "md" },
	});
</script>

{#snippet requests()}
	<ul class="m-0 flex max-w-sm list-none flex-col gap-4 p-0">
		{#each REQUESTS as r (r.item)}
			<li class="flex flex-col gap-2 text-body text-ink-900">
				{r.item}
				<Quote author={r.author} size="sm">{r.words}</Quote>
			</li>
		{/each}
	</ul>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<Quote {...args}>Could I keep it until Friday?</Quote>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex max-w-sm flex-col gap-4 text-lead text-ink-900">
					The tile saw is due back on Tuesday.
					<Quote author="Ada Amsel">Could I keep it until Friday?</Quote>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<Quote author="Ada Amsel">Could I keep it until Friday?</Quote>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-sm flex-col gap-6">
			<Quote author="Ada Amsel">With the author under the words.</Quote>
			<Quote>Without one, when the text around it names the person.</Quote>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-sm flex-col gap-6">
			{#each SIZES as size (size)}
				<div class="flex flex-col gap-1.5">
					<code class="text-meta text-ink-500">{size}</code>
					<Quote author="Ada Amsel" {size}>Could I keep it until Friday?</Quote>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In a list" exportName="InList" tags={["!dev"]}>
	{#snippet template()}{@render requests()}{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="What the person wrote, word for word. The app's own sentence stands outside."
			badWhy="The app's own sentence in a quote: it reads as if somebody had said it."
		>
			{#snippet good()}
				<div class="flex max-w-xs flex-col gap-3 text-body text-ink-900">
					Asks for more time.
					<Quote author="Ada Amsel" size="sm">Could I keep it until Friday?</Quote>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex max-w-xs flex-col gap-3 text-body text-ink-900">
					<Quote size="sm">Asks for more time.</Quote>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- The line stands at the start edge, which is the right one here. -->
		<div dir="rtl" lang="ar" class="max-w-sm">
			<Quote author="منى عادل">هل يمكنني الاحتفاظ به حتى يوم الجمعة؟</Quote>
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">{@render requests()}</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<!-- A word without a break wraps instead of running out of the box. -->
		<div class="w-[320px] max-w-full">
			<Quote author="Maximiliana Featherstonehaugh-Cholmondeley of the Upper Orchard Cooperative">
				The code on the box is KX-2048-LONGLADDER-UPPER-ORCHARD-STORE-ROOM-SHELF-FOUR, and I could not
				find it in the list. Is it the one with the red handle?
			</Quote>
		</div>
	{/snippet}
</Story>
