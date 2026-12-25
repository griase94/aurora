<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { CloseButton, CLOSE_PLACEMENT } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { CloseButton } from "@aurora/svelte/close-button";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The one close gesture: a 32px button with a 16px glyph, 44px to the touch, in one logical corner placement.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/close-button/CloseButton.svelte",
		// CloseButton renders a kit Button, so its node is the Button's.
		anatomy: [{ n: 1, label: "The button: 32px drawn, 44px hit area under touch", selector: '[data-slot="button"]' }],
		keymap: [
			{ keys: "Enter / Space", effect: "Activates. Native button semantics.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "md (default)", classes: 'Button variant="ghost" size="sm" (size-8 + rounded-inner + hit-area); CLOSE_PLACEMENT in a corner', guard: "CloseButton.test.ts" },
			{ size: "sm", classes: "size-6 with a 14px glyph (toasts, chips); the hit area still reaches 44px under touch", guard: "CloseButton.test.ts" },
			{ size: "lg", classes: "size-10, for a surface drawn at arm's length", guard: "CloseButton.test.ts" },
		],
		tokens: ["--muted", "--ring"],
		related: ["Components/Overlays/Dialog", "Components/Overlays/Sheet", "Components/Actions/Button"],
		guards: [
			"tests/unit/overlay-canon.test.ts",
			"packages/svelte/src/lib/components/ui/close-button/CloseButton.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-12-15",
				ruling: "Three drawn sizes (sm 24, md 32, lg 40), logical placement (the end corner, so it mirrors in right-to-left), and an aria-disabled look for an overlay that refuses to close: the button stays focusable with a quiet glyph and no hover disc.",
			},
			{
				date: "2026-10-26",
				ruling: "32px drawn (`sm`, inner corner) with the Button's 44px hit area under a coarse pointer, one corner placement (CLOSE_PLACEMENT) shared by Dialog and Sheet: centred on the title's first line, the glyph's edge on the content edge.",
				ref: "CLOSE_PLACEMENT",
			},
			{
				date: "2026-09-08",
				ruling: "Contract tests for four kit primitives, and an axe scan that actually reaches the defects.",
			},
			{
				date: "2026-08-14",
				ruling: "Seven versions become one, and the hit area grows to 44.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/CloseButton",
		component: CloseButton,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			label: { control: "text", description: "Accessible name. Default: the `overlay` family's `close` (\"Close\" in English)." },
			disabled: { control: "boolean" },
		},
		args: { label: "Close", disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<CloseButton />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!--
					The outline shows the point: the glyph stays 16px and the area around
					it becomes 44. Sight area and hit area are deliberately NOT the same
					rectangle here.
				-->
				<span class="inline-block rounded-lg outline-2 outline-offset-2 outline-dashed outline-ring/40">
					<CloseButton />
				</span>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			One variant, and that IS the statement. Seven versions were in
			circulation before this component existed; offering a second would
			reopen the question this one closed.
		-->
		<VariantMatrix variants={["only"]} sizes={[]}>
			{#snippet cell()}<CloseButton />{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-6">
			{#each ["sm", "md", "lg"] as size (size)}
				<figure class="m-0 flex flex-col items-center gap-1">
					<CloseButton size={size as "sm" | "md" | "lg"} label="Close {size}" />
					<figcaption class="text-meta text-ink-500">{size}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- In a corner: the placement is logical, so right to left mirrors it. -->
<Story name="Placement" exportName="Placement" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-6">
			{#each [["ltr", "Left to right: the end corner is on the right"], ["rtl", "Right to left: it moves to the left"]] as [dir, label] (dir)}
				<figure class="m-0 flex flex-col gap-1">
					<div {dir} data-presentation="centered" class="bg-popover shadow-elev-4 relative h-24 w-56 rounded-surface">
						<CloseButton class={CLOSE_PLACEMENT} label="Close {dir}" />
					</div>
					<figcaption class="text-meta text-ink-500">{label}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "gesperrt"]}
			rule="variant='ghost' size='sm' (size-8 + rounded-inner + hit-area)"
			ruleSource="CloseButton"
		>
			{#snippet specimen(state)}<CloseButton disabled={state === "gesperrt"} />{/snippet}
		</StatesRow>
		<!-- Refusing: the overlay says no (a request in flight). The button stays
		     focusable and announces aria-disabled; the glyph goes quiet and the
		     hover disc is gone. -->
		<div class="mt-4 flex items-center gap-3">
			<CloseButton aria-disabled="true" />
			<span class="text-meta text-ink-500"><code>aria-disabled="true"</code>: focusable, refuses, quiet glyph</span>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const button = canvas.getByRole("button", { name: "Close" });
	await userEvent.tab();
	if (document.activeElement !== button) {
		throw new Error("The close button must be reachable with a single Tab");
	}
	// A native <button> activates on Enter and on Space; nothing here overrides
	// that, and the page says so rather than re-proving the browser.
	await userEvent.keyboard("{Enter}");
}}>
	{#snippet template()}<CloseButton />{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The glyph is 16px, the hit area 44. A thumb hits the area, the eye sees the glyph."
			badWhy="A 28px target was the old kit size and the only control in a dialog under the touch floor. It looks tidier and is simply harder to hit on a phone."
		>
			{#snippet good()}
				<span class="inline-block rounded-lg outline-2 outline-offset-2 outline-dashed outline-severity-success/50">
					<CloseButton />
				</span>
			{/snippet}
			{#snippet bad()}
				<span class="inline-block rounded-lg outline-2 outline-offset-2 outline-dashed outline-severity-critical/50">
					<CloseButton class="size-7 min-h-0 min-w-0" />
				</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
