<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { IconButton } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Download from "@lucide/svelte/icons/download";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Trash2 from "@lucide/svelte/icons/trash-2";

	const IMPORT_LINE = 'import { IconButton } from "@aurora/svelte/icon-button";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "beta",
		purpose: "A square button with one glyph and a required name, on the same size map as Button and Input.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/icon-button/IconButton.svelte",
		anatomy: [
			{ n: 1, label: "The square: side from the control token (44px at md; 40px in a row scope)", selector: '[data-slot="icon-button"]' },
			{ n: 2, label: "The glyph, aria-hidden, optically sized per step", selector: '[data-slot="icon-button"] svg' },
		],
		keymap: [{ keys: "Enter / Space", effect: "Activates. Native button semantics.", provenBy: "Keyboard" }],
		canon: [
			{ size: "sm", classes: "size-control-sm hit-area, 16px glyph", guard: "control-height-canon.test.ts" },
			{ size: "md (default)", classes: "size-control-md, 20px glyph", guard: "control-height-canon.test.ts" },
			{ size: "lg", classes: "size-control-lg (52px), 24px glyph", guard: "control-height-canon.test.ts" },
			{ size: "xl", classes: "size-control-xl (64px), 28px glyph", guard: "control-height-canon.test.ts" },
		],
		tokens: ["--au-control-h-sm", "--au-control-h-md", "--au-control-h-lg", "--au-control-h-xl"],
		related: ["Components/Actions/Button", "Components/Actions/CloseButton"],
		guards: ["tests/unit/control-height-canon.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-12-16",
				ruling: "A new entry: Button's square sizes (`icon*`) move here, with a required accessible name and Button's variant, tone, pending and gated.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/IconButton",
		component: IconButton,
		tags: ["status:beta"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: ["sm", "md", "lg", "xl"] },
			variant: { control: "inline-radio", options: ["primary", "secondary", "ghost"] },
			disabled: { control: "boolean" },
		},
		args: { icon: Download, "aria-label": "Exportieren", size: "md", variant: "ghost", disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<IconButton icon={Download} aria-label="Exportieren" />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<IconButton icon={Download} variant="secondary" aria-label="Exportieren" />{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["primary", "secondary", "ghost"]} sizes={[]}>
			{#snippet cell(variant)}
				<IconButton icon={Pencil} variant={variant as "primary" | "secondary" | "ghost"} aria-label="Bearbeiten ({variant})" />
			{/snippet}
		</VariantMatrix>
		<div class="mt-4 flex items-center gap-3">
			<IconButton icon={Trash2} variant="secondary" tone="critical" aria-label="Löschen" />
			<span class="text-meta text-ink-500"><code>variant="secondary" tone="critical"</code></span>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			{#each ["sm", "md", "lg", "xl"] as const as size (size)}
				<figure class="m-0 flex flex-col items-center gap-1">
					<IconButton {size} icon={Download} variant="secondary" aria-label="Exportieren ({size})" />
					<figcaption class="text-meta text-ink-500">{size}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "gesperrt", "laeuft"]}
			rule="Button's states on a square: ghost by default, pending keeps the side, disabled the Button's off look."
			ruleSource="IconButton"
		>
			{#snippet specimen(state)}
				<IconButton
					icon={Download}
					variant="secondary"
					aria-label="Exportieren"
					disabled={state === "gesperrt"}
					pending={state === "laeuft"}
				/>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const button = canvas.getByRole("button", { name: "Exportieren" });
	await userEvent.tab();
	if (document.activeElement !== button) {
		throw new Error("The icon button must be reachable with a single Tab");
	}
	await userEvent.keyboard("{Enter}");
}}>
	{#snippet template()}<IconButton icon={Download} aria-label="Exportieren" />{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The name says what happens: a screen reader reads „Beleg exportieren“, and the glyph only repeats it."
			badWhy="A square with a word squeezed in is a Button: give the word room, or drop it and name the square."
		>
			{#snippet good()}<IconButton icon={Download} variant="secondary" aria-label="Beleg exportieren" />{/snippet}
			{#snippet bad()}<IconButton icon={Download} variant="secondary" aria-label="Export" class="w-auto px-2" />{/snippet}
		</DoDont>
	{/snippet}
</Story>
