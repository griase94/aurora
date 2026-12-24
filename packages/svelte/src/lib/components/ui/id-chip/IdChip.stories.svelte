<script module lang="ts">
	import { StatusPill } from "../status-pill/index.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { IdChip } from "./index.js";
	import ReceiptIcon from "@lucide/svelte/icons/receipt-euro";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// `pending` is the only axis this component has — there is no tv() and no
	// size union. Listed as two states rather than dressed up as variants.
	const IDS = ["B-2026-014", "AUS-2026-0031", "R-2026-007"];

	const IMPORT_LINE = 'import { IdChip } from "@aurora/svelte/id-chip";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"Show an identifier as a fact — tabular, unbreakable and never in a status colour.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/id-chip/IdChip.svelte",
		anatomy: [
			{ n: 1, label: "Capsule — tabular figures, no break inside the token", selector: '[data-slot="id-chip"]' },
		],
		keymap: [],
		canon: [{ size: "only", classes: "padding 3px 10px, radius 999px, 12px/700", guard: "unpinned — IdChip.test.ts checks the class and pending, not the measures" }],
		tokens: [],
		related: ["Components/Status & identity/Badge", "Components/Status & identity/StatusPill", "Components/Actions/CopyField"],
		guards: ["packages/svelte/src/lib/components/ui/id-chip/IdChip.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-07-21",
				ruling:
					"The Zuwendungsbestätigung gets the DocSheet anatomy, and the identifier becomes a component of its own.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/IdChip",
		component: IdChip,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			value: { control: "text", description: "The identifier. With `pending`, the placeholder — IdChip.svelte:17." },
			pending: { control: "boolean", description: "Not yet assigned: the placeholder with a dashed underline." },
		},
		args: { value: "B-2026-014", pending: false },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<IdChip value="B-2026-014" />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<IdChip value="AUS-2026-0031">
					{#snippet icon()}<ReceiptIcon aria-hidden="true" />{/snippet}
				</IdChip>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["assigned", "pending"]} sizes={[]}>
			{#snippet cell(variant)}
				<IdChip value={variant === "pending" ? "B-2026-…" : "B-2026-014"} pending={variant === "pending"} />
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Two states, and the second is the one that matters: `pending` means "not
			yet assigned". The placeholder stands there — never an invented number
			that turns out to be a different one later.
		-->
		<StatesRow
			states={["ruhe"]}
			rule="The Kennung is a FACT, never a state: it is toned neutrally, never in a status colour."
			ruleSource="IdChip.svelte, header comment"
		>
			{#snippet specimen()}
				<span class="flex flex-wrap items-center gap-3">
					{#each IDS as k (k)}<IdChip value={k} />{/each}
					<IdChip value="B-2026-…" pending />
				</span>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The identifier is toned neutrally. It says WHICH row this is — not how it is doing."
			badWhy="An identifier in a status colour claims the number itself is in a state. The state belongs on a pill of its own beside it, which can also change."
		>
			{#snippet good()}
				<span class="inline-flex items-center gap-2">
					<IdChip value="AUS-2026-0031" />
					<StatusPill tone="open">In Prüfung</StatusPill>
				</span>
			{/snippet}
			{#snippet bad()}
				<IdChip value="AUS-2026-0031" class="!bg-severity-warn-tint !text-severity-warn-text !border-severity-warn/30" />
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-48 max-w-full">
			<IdChip value="a3f9c2e17b8d4056a1c9e2f4b7d80c13" />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="he" class="flex items-center gap-2 text-sm text-ink-900">
			קבלה <IdChip value="B-2026-014" />
		</div>
	{/snippet}
</Story>
