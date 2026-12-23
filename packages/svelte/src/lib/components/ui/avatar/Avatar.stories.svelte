<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Avatar } from "@aurora/svelte/avatar";
	import { PageHeader } from "@aurora/svelte/page-header";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { BROKEN_PICTURE, PALE_PORTRAIT, PORTRAIT, PORTRAIT_2 } from "./demo-portraits.js";

	const SIZES = ["sm", "md", "lg"] as const;
	const SHAPES = ["circle", "rounded"] as const;
	const HUES = Array.from({ length: 12 }, (_, step) => 15 + step * 30);
	const PEOPLE = [
		{ name: "Imani Rookwood", meta: "Mill Road 4", src: PORTRAIT },
		{ name: "Pavel Novak", meta: "Quarry Street 12", src: undefined },
		{ name: "Noor Tanaka", meta: "Orchard Row 7", src: undefined },
	];
	/** What a name can look like, and what the avatar makes of it. */
	const NAMES = [
		{ name: "Harbour", note: "one word, one letter" },
		{ name: "Ana Maria Quill", note: "the first and the last word" },
		{ name: "Kathrin Wimmer-Grasegger", note: "a double name is one word" },
		{ name: "🚲 Rental", note: "an emoji is no letter" },
		{ name: "Élodie Ångström", note: "letters keep their marks" },
		{ name: "4711", note: "no letter: the icon" },
	];

	const kit: KitParameters = {
		importLine: 'import { Avatar } from "@aurora/svelte/avatar";',
		status: "unverified",
		purpose:
			"Help the eye find a person or an organisation again: their picture or their initials beside the name.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/avatar/Avatar.svelte",
		anatomy: [
			{ n: 1, label: "Avatar", selector: '[data-slot="avatar"]' },
			{ n: 2, label: "Initials", selector: '[data-slot="avatar-initials"]' },
			{ n: 3, label: "Picture", selector: '[data-slot="avatar-image"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "2rem box, 12 px letters", guard: "for a dense row or a line of facts" },
			{ size: "md", classes: "2.5rem box, 15 px letters", guard: "for a row; the default" },
			{ size: "lg", classes: "3rem box, 18 px letters", guard: "for the head of a page" },
		],
		tokens: [
			"--au-avatar-size",
			"--au-avatar-fill",
			"--au-avatar-ink",
			"--au-avatar-radius",
			"--au-neutral-tint",
			"--au-neutral-on-tint",
			"--au-radius-surface",
		],
		related: ["Components/Status & identity/BrandMark", "Components/Status & identity/IdChip"],
		guards: [
			"packages/svelte/src/lib/components/ui/avatar/Avatar.test.ts",
			"packages/svelte/src/lib/components/ui/avatar/Avatar.picture.test.ts",
		],
		knownIssues: [
			{
				kind: "note",
				date: "2026-12-23",
				what: "There is no group yet: several people in one place, overlapping and with a count for the rest, have no component.",
				where: "packages/svelte/src/lib/components/ui/avatar/index.ts",
			},
		],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/Avatar",
		component: Avatar,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			name: { control: "text" },
			src: { control: "text" },
			alt: { control: "text" },
			size: { control: "inline-radio", options: [...SIZES] },
			shape: { control: "inline-radio", options: [...SHAPES] },
			hue: { control: { type: "number", min: 0, max: 360, step: 15 } },
		},
		args: { name: "Imani Rookwood", size: "md", shape: "circle" },
	});
</script>

{#snippet person(p: { name: string; meta: string; src?: string })}
	<div class="flex items-center gap-3 py-2">
		<Avatar name={p.name} src={p.src} />
		<div class="min-w-0">
			<p class="m-0 text-body font-medium text-ink-900 [overflow-wrap:anywhere]">{p.name}</p>
			<p class="m-0 text-meta text-ink-500">{p.meta}</p>
		</div>
	</div>
{/snippet}

{#snippet people()}
	<div class="flex max-w-sm flex-col">
		{#each PEOPLE as p (p.name)}{@render person(p)}{/each}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<span class="flex items-center gap-3 text-body text-ink-900"><Avatar {...args} name={args.name ?? ""} />{args.name}</span>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex flex-col gap-4">
					<div class="flex items-center gap-3">
						<Avatar name="Harbour Bakery" size="lg" shape="rounded" />
						<span class="text-title-s font-semibold text-ink-900">Harbour Bakery</span>
					</div>
					{@render people()}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="flex gap-10">
					<Avatar name="Pavel Novak" style="--au-avatar-size: 5rem" />
					<Avatar name="Imani Rookwood" src={PORTRAIT} style="--au-avatar-size: 5rem" />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="In a row" exportName="InRow" tags={["!dev"]}>
	{#snippet template()}{@render people()}{/snippet}
</Story>

<Story name="In a page head" exportName="InPageHead" tags={["!dev"]}>
	{#snippet template()}
		<PageHeader title="Harbour Bakery" headingLevel={2} description="Customer since spring, Mill Road 4.">
			{#snippet leading()}<Avatar name="Harbour Bakery" size="lg" shape="rounded" />{/snippet}
		</PageHeader>
	{/snippet}
</Story>

<Story name="Shapes" exportName="Shapes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-8">
			{#each SHAPES as shape (shape)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<span class="flex items-end gap-3">
						{#each SIZES as size (size)}
							<Avatar name={shape === "circle" ? "Noor Tanaka" : "Harbour Bakery"} {shape} {size} />
						{/each}
					</span>
					<figcaption class="text-meta text-ink-500"><code>shape="{shape}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Hues" exportName="Hues" tags={["!dev"]}>
	{#snippet template()}
		<!-- Every hue a name can get, and the neutral one: equally loud, equally readable. -->
		<div class="flex max-w-xl flex-wrap gap-4">
			{#each HUES as hue (hue)}
				<figure class="m-0 flex w-14 flex-col items-center gap-1.5">
					<Avatar name="Anna Huber" {hue} />
					<figcaption class="text-meta text-ink-500 tabular-nums">{hue}</figcaption>
				</figure>
			{/each}
			<figure class="m-0 flex w-14 flex-col items-center gap-1.5">
				<Avatar name="Anna Huber" hue="neutral" />
				<figcaption class="text-meta text-ink-500">neutral</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Picture and fallback" exportName="Picture" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-6">
			{#each [["a picture", PORTRAIT_2], ["a pale picture keeps its edge", PALE_PORTRAIT], ["a picture that fails", BROKEN_PICTURE], ["no picture", undefined]] as const as [label, src] (label)}
				<figure class="m-0 flex w-28 flex-col items-start gap-1.5">
					<Avatar name="Leyla Fields" size="lg" {src} />
					<figcaption class="text-meta text-ink-500">{label}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			{#each SIZES as size (size)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<Avatar name="Pavel Novak" {size} />
					<figcaption class="text-meta text-ink-500"><code>{size}</code></figcaption>
				</figure>
			{/each}
			<figure class="m-0 flex flex-col items-start gap-1.5">
				<span class="flex flex-wrap items-end gap-3">
					<Avatar name="Pavel Novak" style="--au-avatar-size: 5rem" />
					<Avatar name="Harbour Bakery" shape="rounded" style="--au-avatar-size: 5rem" />
				</span>
				<figcaption class="text-meta text-ink-500"><code>--au-avatar-size: 5rem</code></figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Names" exportName="Names" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-sm flex-col">
			{#each NAMES as n (n.name)}{@render person({ name: n.name, meta: n.note })}{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The name picks the hue, so a person looks the same in every list. A pill says how things stand."
			badWhy="A hue that stands for a state: nobody can read it, and the same person changes colour."
		>
			{#snippet good()}
				<span class="flex items-center gap-3 text-body text-ink-900"><Avatar name="Noor Tanaka" />Noor Tanaka, invoice overdue</span>
			{/snippet}
			{#snippet bad()}
				<span class="flex items-center gap-3 text-body text-ink-900"><Avatar name="Noor Tanaka" style="--au-avatar-fill: var(--au-critical-fill); --au-avatar-ink: var(--au-critical-on-fill)" />Noor Tanaka</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- Two Arabic initials stand apart instead of joining into a word. -->
		<div dir="rtl" class="flex max-w-sm flex-col">
			<div lang="ar">{@render person({ name: "منى عادل", meta: "شارع البستان ٧" })}</div>
			<div lang="he">{@render person({ name: "נועה לוי", meta: "רחוב הגן 4" })}</div>
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">{@render people()}</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<!-- The name wraps; the avatar never gives up its width. -->
		<div class="w-[320px] max-w-full">
			{@render person({ name: "Maximiliana Featherstonehaugh-Cholmondeley of the Upper Orchard Cooperative", meta: "Quarry Street 12" })}
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex flex-col gap-4 rounded-xl bg-(--au-surface-raised) p-4">
			{@render people()}
			<div class="flex flex-wrap gap-3">
				{#each HUES as hue (hue)}<Avatar name="Anna Huber" {hue} />{/each}
				<Avatar name="Anna Huber" hue="neutral" />
			</div>
		</AuroraRoot>
	{/snippet}
</Story>
