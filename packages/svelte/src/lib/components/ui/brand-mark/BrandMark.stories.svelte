<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { BrandMark } from "@aurora/svelte/brand-mark";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_BRAND, FIELD_BRAND_PLAIN } from "../side-nav/demo-field-service-nav.js";

	/** With an `id` the root is a token scope, so its `mode` repaints. */
	const FIELD_BRAND_SCOPED = { ...FIELD_BRAND, id: "fieldwork" };
	const FIELD_BRAND_NO_MARK = { ...FIELD_BRAND, logo: { ...FIELD_BRAND.logo!, mark: undefined } };

	const SIZES = ["sm", "md", "lg", "xl"] as const;

	const kit: KitParameters = {
		importLine: 'import { BrandMark } from "@aurora/svelte/brand-mark";',
		status: "unverified",
		purpose:
			"Show the brand set in the Aurora context: its logo in Light or Dark, its square mark, or a monogram and the name.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/brand-mark/BrandMark.svelte",
		anatomy: [
			{ n: 1, label: "Brand mark", selector: '[data-slot="brand-mark"]' },
			{ n: 2, label: "Logo image", selector: '[data-slot="brand-mark-image"]' },
			{ n: 3, label: "Name", selector: '[data-slot="brand-mark-name"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "24 px tall", guard: "brand-mark.test.ts" },
			{ size: "md", classes: "28 px tall", guard: "brand-mark.test.ts" },
			{ size: "lg", classes: "40 px tall", guard: "brand-mark.test.ts" },
			{ size: "xl", classes: "96 px tall", guard: "brand-mark.test.ts" },
		],
		tokens: ["--au-primary-tint", "--au-primary-on-tint"],
		related: ["Components/Page frames/SideNav", "Components/Page frames/AuroraRoot"],
		guards: ["packages/svelte/src/lib/components/ui/brand-mark/brand-mark.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/BrandMark",
		component: BrandMark,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: ["auto", "full", "mark"] },
			size: { control: "inline-radio", options: [...SIZES] },
			showName: { control: "boolean" },
		},
		args: { variant: "full", size: "md", showName: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<AuroraRoot brand={FIELD_BRAND}><BrandMark {...args} /></AuroraRoot>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<AuroraRoot brand={FIELD_BRAND}><BrandMark variant="full" size="lg" /></AuroraRoot>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<AuroraRoot brand={FIELD_BRAND}><BrandMark variant="mark" size="lg" showName /></AuroraRoot>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Full and mark" exportName="FullAndMark" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot brand={FIELD_BRAND}>
			<div class="flex flex-wrap items-end gap-8">
				{#each ["full", "mark"] as const as variant (variant)}
					<figure class="m-0 flex flex-col items-start gap-1.5">
						<BrandMark {variant} />
						<figcaption class="text-meta text-ink-500"><code>variant="{variant}"</code></figcaption>
					</figure>
				{/each}
				<figure class="m-0 flex w-20 flex-col items-start gap-1.5">
					<BrandMark />
					<figcaption class="text-meta text-ink-500"><code>auto</code> in 5rem</figcaption>
				</figure>
				<figure class="m-0 flex w-48 flex-col items-start gap-1.5">
					<BrandMark />
					<figcaption class="text-meta text-ink-500"><code>auto</code> in 12rem</figcaption>
				</figure>
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Monogram" exportName="Monogram" tags={["!dev"]}>
	{#snippet template()}
		<!-- A brand without a logo: the first letter on the primary tint, and the name. -->
		<AuroraRoot brand={FIELD_BRAND_PLAIN}>
			<div class="flex flex-wrap items-center gap-8">
				<BrandMark />
				<BrandMark variant="mark" />
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Dark ground" exportName="DarkGround" tags={["!dev"]}>
	{#snippet template()}
		<!-- On a dark navigation ground the Dark logo shows, whatever the mode. -->
		<AuroraRoot brand={FIELD_BRAND}>
			<div data-nav-ground="dark" class="inline-flex rounded-xl bg-[oklch(0.22_0.02_285)] p-4">
				<BrandMark variant="full" />
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Nested modes" exportName="NestedModes" tags={["!dev"]}>
	{#snippet template()}
		<!-- The nearest mode decides, whichever way the page around it goes. -->
		<div class="flex flex-wrap gap-6">
			{#each [["dark", "light"], ["light", "dark"]] as const as [outer, inner] (outer)}
				<AuroraRoot brand={FIELD_BRAND_SCOPED} mode={outer} class="flex flex-col gap-4 rounded-xl p-4 {outer === 'dark' ? 'bg-[oklch(0.22_0.02_285)]' : 'bg-white'}">
					<div data-scope={outer}><BrandMark variant="full" /></div>
					<AuroraRoot brand={FIELD_BRAND_SCOPED} mode={inner} class="rounded-lg p-4 {inner === 'dark' ? 'bg-[oklch(0.22_0.02_285)]' : 'bg-white'}">
						<div data-scope="{outer}-{inner}"><BrandMark variant="full" /></div>
					</AuroraRoot>
				</AuroraRoot>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Rail" exportName="Rail" tags={["!dev"]}>
	{#snippet template()}
		<!-- A 4rem rail with its 28px mark in the middle: the square mark, the monogram of a logo without one, the monogram of a brand without a logo. The last parent hugs its content. -->
		<div class="flex items-center gap-6">
			{#each [["mark", FIELD_BRAND], ["no-mark", FIELD_BRAND_NO_MARK], ["no-logo", FIELD_BRAND_PLAIN]] as const as [id, brand] (id)}
				<AuroraRoot {brand}>
					<div data-rail={id} class="w-16 px-4.5 py-2"><BrandMark /></div>
				</AuroraRoot>
			{/each}
			<AuroraRoot brand={FIELD_BRAND}>
				<span data-rail="hug" class="inline-flex"><BrandMark /></span>
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot brand={FIELD_BRAND}>
			<div class="flex flex-wrap items-end gap-6">
				{#each SIZES as size (size)}
					<figure class="m-0 flex flex-col items-start gap-1.5">
						<BrandMark variant="full" {size} />
						<figcaption class="text-meta text-ink-500"><code>{size}</code></figcaption>
					</figure>
				{/each}
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The logo from the brand, with its sizes: it reserves its room and follows the mode."
			badWhy="A hand-placed image: no Dark version, no reserved size, no name for a screen reader."
		>
			{#snippet good()}<AuroraRoot brand={FIELD_BRAND}><BrandMark variant="full" /></AuroraRoot>{/snippet}
			{#snippet bad()}<img src={FIELD_BRAND.logo?.light} alt="" />{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- The direction comes from the locale: a `dir` around the root is overruled. -->
		<AuroraRoot brand={FIELD_BRAND_PLAIN} locale="ar"><BrandMark /></AuroraRoot>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">
			<AuroraRoot brand={FIELD_BRAND_PLAIN}><BrandMark size="lg" /></AuroraRoot>
		</div>
	{/snippet}
</Story>
