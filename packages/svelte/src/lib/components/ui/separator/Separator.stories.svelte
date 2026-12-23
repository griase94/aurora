<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Separator } from "@aurora/svelte/separator";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		importLine: 'import { Separator } from "@aurora/svelte/separator";',
		status: "unverified",
		purpose:
			"A hairline between groups that space alone cannot separate, decorative unless it names a boundary.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/separator/Separator.svelte",
		anatomy: [
			{ n: 1, label: "Line", selector: '[data-slot="separator-line"]' },
			{ n: 2, label: "Label", selector: '[data-slot="separator-label"]' },
		],
		keymap: [],
		canon: [],
		tokens: ["--au-separator-inset"],
		related: ["Components/Data display/Kbd"],
		guards: ["packages/svelte/src/lib/components/ui/separator/Separator.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Separator",
		component: Separator,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
			inset: { control: "inline-radio", options: ["none", "start", "both"] },
			decorative: { control: "boolean" },
		},
		args: { orientation: "horizontal", inset: "none", decorative: true },
	});
</script>

{#snippet group(title: string)}
	<p class="m-0 text-body font-medium text-ink-900">{title}</p>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="flex min-h-16 flex-col gap-3 {args.orientation === 'vertical' ? 'h-16 flex-row' : ''}">
			{@render group("Billing")}
			<Separator {...args} />
			{@render group("Shipping")}
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex max-w-sm flex-col gap-3">
					{@render group("Billing")}
					<Separator />
					{@render group("Shipping")}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="max-w-sm"><Separator>or</Separator></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			<figure class="m-0 flex flex-col gap-2">
				<Separator />
				<figcaption class="text-meta text-ink-500"><code>horizontal</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<Separator inset="start" />
				<figcaption class="text-meta text-ink-500"><code>inset="start"</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<Separator inset="both" />
				<figcaption class="text-meta text-ink-500"><code>inset="both"</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<Separator>or</Separator>
				<figcaption class="text-meta text-ink-500">with a label</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<div class="flex h-8 items-center gap-3 text-body text-ink-900">
					Edit<Separator orientation="vertical" />Copy<Separator orientation="vertical" />Delete
				</div>
				<figcaption class="text-meta text-ink-500"><code>vertical</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<div class="flex h-10 items-center gap-3 text-body text-ink-900">
					Bold<Separator orientation="vertical" class="my-2.5" />Link
				</div>
				<figcaption class="text-meta text-ink-500"><code>vertical</code> in a 40 px toolbar, <code>class="my-2.5"</code></figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!-- A separator has no interaction state: its one choice is whether it is exposed. -->
		<div class="flex max-w-md flex-col gap-6">
			<figure class="m-0 flex flex-col gap-2">
				<Separator />
				<figcaption class="text-meta text-ink-500">decorative (default): hidden from assistive technology</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<Separator decorative={false} />
				<figcaption class="text-meta text-ink-500"><code>decorative=&#123;false&#125;</code>: announced as a separator</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<Separator decorative={false}>Today</Separator>
				<figcaption class="text-meta text-ink-500">labelled and announced, named by its label</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<!-- One hairline at every scale: the line is 1 px, length is the parent's. -->
		<div class="flex flex-col gap-6">
			{#each ["12rem", "20rem", "100%"] as width (width)}
				<figure class="m-0 flex flex-col gap-2" style="width: {width}; max-width: 100%">
					<Separator />
					<figcaption class="text-meta text-ink-500">in {width}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A line only where space cannot separate: two groups of different kinds."
			badWhy="A line between every row of a list: the hairlines outweigh the content and the rows stop reading as a set."
		>
			{#snippet good()}
				<div class="flex max-w-xs flex-col gap-3 text-body text-ink-900">
					<span>Name</span><span>Email</span>
					<Separator />
					<span>Delete account</span>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex max-w-xs flex-col gap-3 text-body text-ink-900">
					<span>Name</span><Separator /><span>Email</span><Separator /><span>Delete account</span>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- The inset follows the writing direction: it sits at the right edge here. -->
		<div dir="rtl" class="flex max-w-sm flex-col gap-4">
			<Separator inset="start" />
			<Separator>أو</Separator>
			<div class="flex h-8 items-center gap-3 text-body text-ink-900">
				أول<Separator orientation="vertical" />ثان
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">
			<div class="flex flex-col gap-4">
				<Separator>or continue with</Separator>
				<Separator inset="both" />
				<div class="flex min-h-8 flex-wrap items-center gap-3 text-body text-ink-900">
					Edit<Separator orientation="vertical" />Copy<Separator orientation="vertical" />Delete
				</div>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<!-- The lines shrink first; the label wraps only when they are at their minimum. -->
		<div class="w-[320px] max-w-full">
			<Separator>Payments received in the last thirty days of the financial year</Separator>
		</div>
	{/snippet}
</Story>

<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		<!-- Text resized to 200 % in a 320 px column (WCAG 1.4.4, 1.4.10). -->
		<div class="w-[320px] max-w-full" style="font-size: 200%">
			<Separator>or</Separator>
		</div>
	{/snippet}
</Story>
