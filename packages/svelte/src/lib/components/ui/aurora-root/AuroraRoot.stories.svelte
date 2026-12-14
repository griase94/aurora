<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { AuroraRoot } from "@aurora/svelte/aurora-root";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"Provide the context once and stamp the language, direction, density, colour mode and brand on the page's root element.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/aurora-root/AuroraRoot.svelte",
		anatomy: [
			{
				n: 1,
				label: "Root element: lang, dir, density, mode, color-scheme and brand",
				selector: '[data-slot="aurora-root"]',
			},
		],
		keymap: [],
		canon: [],
		tokens: [],
		related: ["Start/Context and languages"],
		guards: [
			"packages/svelte/src/lib/components/ui/aurora-root/AuroraRoot.test.ts",
			"packages/svelte/src/lib/components/ui/aurora-root/AuroraRoot.ssr.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/AuroraRoot",
		component: AuroraRoot,
		tags: ["status:unverified"],
		parameters: { kit },
		args: { locale: "en", density: "comfortable", mode: "system" },
		argTypes: {
			locale: { control: "text" },
			density: { control: "inline-radio", options: ["compact", "comfortable", "touch", "kiosk"] },
			mode: { control: "inline-radio", options: ["light", "dark", "system"] },
		},
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<AuroraRoot {...args}>
			<p class="text-body text-ink-700">Everything inside reads this root's language, density and mode.</p>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<AuroraRoot locale="de-DE" brand={{ id: "default", name: "Demo" }}>
					<p class="text-body text-ink-700">Hallo Welt</p>
				</AuroraRoot>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<AuroraRoot locale="en" density="touch">
					<p class="text-body text-ink-700">Page content</p>
				</AuroraRoot>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["compact", "comfortable", "touch", "kiosk"]} sizes={[]}>
			{#snippet cell(density)}
				<AuroraRoot density={density as "compact"}>
					<p class="text-body text-ink-700">{density}</p>
				</AuroraRoot>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One root provides the context and stamps the page: the server's HTML already has the right language, direction and colour scheme."
			badWhy="A provider with a hand-written wrapper repeats the attributes by hand, and the first paint can disagree with the context."
		>
			{#snippet good()}
				<AuroraRoot locale="de-DE" mode="light">
					<p class="text-body text-ink-700">Hallo Welt</p>
				</AuroraRoot>
			{/snippet}
			{#snippet bad()}
				<div lang="en" dir="ltr">
					<p class="text-body text-ink-700">Hallo Welt</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
