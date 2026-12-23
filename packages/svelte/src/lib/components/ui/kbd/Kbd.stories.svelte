<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Kbd } from "@aurora/svelte/kbd";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIZES = ["sm", "md", "lg", "xl"] as const;
	const VARIANTS = ["cap", "plain", "inverse"] as const;

	const kit: KitParameters = {
		importLine: 'import { Kbd } from "@aurora/svelte/kbd";',
		status: "unverified",
		purpose:
			"Show a keyboard shortcut as one cap per key, spoken as words and drawn for the reader's platform.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/kbd/Kbd.svelte",
		anatomy: [
			{ n: 1, label: "Combination", selector: '[data-slot="kbd"]' },
			{ n: 2, label: "Key", selector: '[data-slot="kbd-key"]' },
			{ n: 3, label: "Joiner (drawn off Apple)", selector: '[data-slot="kbd-joiner"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "20 px tall, text-micro", guard: "Kbd.test.ts" },
			{ size: "md", classes: "24 px tall, text-meta", guard: "Kbd.test.ts" },
			{ size: "lg", classes: "28 px tall, text-meta", guard: "Kbd.test.ts" },
			{ size: "xl", classes: "36 px tall, text-body", guard: "Kbd.test.ts" },
		],
		tokens: [],
		related: ["Components/Data display/Separator"],
		guards: ["packages/svelte/src/lib/components/ui/kbd/Kbd.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Kbd",
		component: Kbd,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			keys: { control: "object" },
			size: { control: "inline-radio", options: [...SIZES] },
			variant: { control: "inline-radio", options: [...VARIANTS] },
			platform: { control: "inline-radio", options: [undefined, "apple", "other"] },
		},
		args: { keys: ["mod", "K"], size: "md", variant: "cap" },
	});
</script>

{#snippet row(label: string, variant: "cap" | "plain" | "inverse" = "cap")}
	<span class="flex items-center gap-3 rounded-lg p-3 text-body {variant === 'inverse' ? 'bg-[oklch(0.22_0.02_285)] text-white' : 'text-ink-900'}">
		{label}
		<Kbd keys={["mod", "K"]} {variant} />
	</span>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<span class="flex items-center gap-3 text-body text-ink-900 {args.variant === 'inverse' ? 'rounded-lg bg-[oklch(0.22_0.02_285)] p-3 text-white' : ''}">
			Search <Kbd {...args} />
		</span>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<span class="flex items-center gap-3 text-body text-ink-900">
					Search <Kbd keys={["mod", "K"]} />
				</span>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<Kbd keys={["control", "shift", "P"]} platform="other" size="lg" />{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-2">
			{@render row("cap", "cap")}
			{@render row("plain", "plain")}
			{@render row("inverse", "inverse")}
			<!-- `inverse` follows the text around it, so it holds on a pale surface too. -->
			<span class="flex items-center gap-3 rounded-lg bg-[oklch(0.92_0.06_95)] p-3 text-body text-[oklch(0.25_0.03_95)]">
				inverse, on a pale surface
				<Kbd keys={["mod", "K"]} variant="inverse" />
			</span>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!-- A key cap has no interaction state; what changes is which keys it names. -->
		<div class="flex flex-wrap items-center gap-4 text-body text-ink-900">
			<Kbd keys={["K"]} />
			<Kbd keys={["mod", "K"]} platform="other" />
			<Kbd keys={["mod", "K"]} platform="apple" />
			<Kbd keys={["shift", "enter"]} platform="other" />
			<Kbd keys={["arrowUp", "arrowDown"]} />
			<Kbd keys={["escape"]} />
			<Kbd>?</Kbd>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-4">
			{#each SIZES as size (size)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<Kbd keys={["mod", "K"]} {size} />
					<figcaption class="text-meta text-ink-500"><code>{size}</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Platform" exportName="Platform" tags={["!dev"]}>
	{#snippet template()}
		<!-- The same keys on each keyboard family: symbols without a plus on Apple, words and a drawn plus elsewhere. -->
		<div class="grid gap-4 sm:grid-cols-2">
			{#each ["apple", "other"] as const as platform (platform)}
				<figure class="m-0 flex flex-col gap-2">
					<span class="flex flex-wrap items-center gap-3 text-body text-ink-900">
						<Kbd keys={["mod", "K"]} {platform} />
						<Kbd keys={["mod", "shift", "P"]} {platform} />
						<Kbd keys={["alt", "enter"]} {platform} />
					</span>
					<figcaption class="text-meta text-ink-500"><code>platform="{platform}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In menu" exportName="InMenu" tags={["!dev"]}>
	{#snippet template()}
		<!-- A menu item's trailing shortcut is quiet text, never a cap. -->
		<ul class="m-0 flex w-64 list-none flex-col gap-1 rounded-lg p-1 text-body text-ink-900">
			{#each [["Copy", ["mod", "C"]], ["Paste", ["mod", "V"]], ["Select all", ["mod", "A"]]] as [label, keys] (label)}
				<li class="flex items-center justify-between px-2 py-1">
					{label}
					<Kbd keys={keys as string[]} variant="plain" />
				</li>
			{/each}
		</ul>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Keys are named, so the platform picks the symbol and a screen reader hears a word."
			badWhy="A hand-typed symbol is wrong off Apple and is read aloud as a glyph."
		>
			{#snippet good()}
				<span class="flex items-center gap-3 text-body text-ink-900">Search <Kbd keys={["mod", "K"]} /></span>
			{/snippet}
			{#snippet bad()}
				<span class="flex items-center gap-3 text-body text-ink-900">Search <Kbd keys={["⌘K"]} /></span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- A combination keeps its key order: keys are pressed, not read. Arrows are literal directions. -->
		<div dir="rtl" class="flex flex-wrap items-center gap-4 text-body text-ink-900">
			بحث <Kbd keys={["mod", "K"]} platform="other" />
			<Kbd keys={["arrowLeft", "arrowRight"]} />
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">
			<p class="m-0 text-body text-ink-900">
				Press <Kbd keys={["control", "shift", "P"]} platform="other" /> to open the palette, or
				<Kbd keys={["mod", "K"]} size="lg" /> to search.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<!-- A combination never wraps inside itself; in prose it wraps as one word. -->
		<div class="w-[320px] max-w-full">
			<p class="m-0 text-body text-ink-900">
				Hold <Kbd keys={["control", "shift", "K"]} platform="other" /> and then press
				<Kbd keys={["control", "shift", "J"]} platform="other" /> to move the selected window to the next screen.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		<!-- Text resized to 200 % in a 320 px column (WCAG 1.4.4, 1.4.10). -->
		<div class="w-[320px] max-w-full" style="font-size: 200%">
			<p class="m-0 text-body text-ink-900">Search <Kbd keys={["mod", "K"]} platform="other" /></p>
		</div>
	{/snippet}
</Story>
