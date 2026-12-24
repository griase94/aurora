<script module lang="ts">
	import { COUNT_SIZE } from "../status-pill/StatusPill.svelte";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { CountBadge } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Both unions are hand-written on CountBadgeProps (CountBadge.svelte) — no
	// tv() here, so the lists are quoted with their source rather than derived.
	const VARIANTS = ["solid", "tint"] as const;
	const SIZES = ["sm", "md"] as const;

	const IMPORT_LINE = 'import { CountBadge } from "@aurora/svelte/count-badge";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"The ONE counter: a number that rides along beside a control without being one itself.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/count-badge/CountBadge.svelte",
		anatomy: [
			{ n: 1, label: "Capsule — grows into a lozenge instead of clipping", selector: '[data-slot="count-badge"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: COUNT_SIZE.sm, guard: "status-kit.test.ts" },
			{ size: "md", classes: COUNT_SIZE.md, guard: "status-kit.test.ts" },
		],
		tokens: ["--primary"],
		related: ["Components/Status & identity/Badge", "Components/Status & identity/StatusPill", "Components/Status & identity/IdChip"],
		guards: ["packages/svelte/src/lib/components/ui/status-kit.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-08-13",
				ruling:
					"Three anatomies for the same number become one; the checklist's 28px disc had no consumers at all and was deleted rather than migrated.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/CountBadge",
		component: CountBadge,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: VARIANTS, description: "CountBadgeVariant, CountBadge.svelte." },
			size: { control: "inline-radio", options: SIZES, description: "CountBadgeSize, CountBadge.svelte." },
			active: { control: "boolean", description: "The surrounding control is selected — only `tint` reacts to it." },
			decorative: { control: "boolean", description: "aria-hidden. Default true: normally the control already spells the number out." },
			count: { control: "text" },
		},
		args: { variant: "tint", size: "sm", active: false, decorative: true, count: 12 },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<span class="inline-flex items-center gap-2 text-sm font-medium text-ink-900">
					Offene Auslagen <CountBadge count={12} />
				</span>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<CountBadge count={118} size="md" />{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={[...VARIANTS]} sizes={[...SIZES]}>
			{#snippet cell(variant, size)}
				<CountBadge count={7} variant={variant as never} size={size as never} />
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			A CountBadge has no interaction state of its own — it is a span inside a
			control. Its one real state is `active`: the surrounding element is
			selected, and the tint counter then borrows the brand so it reads as
			part of the active tab rather than as a second, competing accent.
		-->
		<StatesRow
			states={["ruhe"]}
			rule="active ? 'bg-primary/10 text-primary-text' : 'bg-secondary text-ink-500'"
			ruleSource="CountBadge.svelte, toneClass"
		>
			{#snippet specimen()}
				<span class="flex items-center gap-6">
					<span class="inline-flex items-center gap-2 text-sm text-ink-500">
						Resting <CountBadge count={4} />
					</span>
					<span class="inline-flex items-center gap-2 text-sm font-semibold text-ink-900">
						Selected <CountBadge count={4} active />
					</span>
					<span class="inline-flex items-center gap-2 text-sm text-ink-500">
						Unread <CountBadge count={9} variant="solid" />
					</span>
				</span>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The number rides beside the word it counts, and the word spells it out for the screen reader."
			badWhy="Both flavours for the same kind of count on one surface: the reader hunts for a difference that does not exist. `solid` is the counter that must be found without looking for it — `tint` the one that rides inside a control that already has the eye."
		>
			{#snippet good()}
				<span class="inline-flex items-center gap-2 text-sm font-medium text-ink-900">
					Offene Auslagen <CountBadge count={12} />
				</span>
			{/snippet}
			{#snippet bad()}
				<span class="flex items-center gap-4">
					<span class="inline-flex items-center gap-2 text-sm text-ink-900">
						Offen <CountBadge count={12} variant="solid" />
					</span>
					<span class="inline-flex items-center gap-2 text-sm text-ink-900">
						Bezahlt <CountBadge count={28} variant="tint" />
					</span>
				</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Large counts" exportName="LargeCounts" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3">
			{#each VARIANTS as variant (variant)}
				<div class="flex flex-wrap items-center gap-4">
					{#each [99, 1701, 12345] as count (count)}
						<span class="inline-flex items-center gap-2 text-sm text-ink-900">
							Belege <CountBadge {count} {variant} decorative={false} />
						</span>
					{/each}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-wrap items-center gap-4">
			<span class="inline-flex items-center gap-2 text-sm text-ink-900">
				إيصالات مفتوحة <CountBadge count={12} decorative={false} />
			</span>
			<span class="inline-flex items-center gap-2 text-sm text-ink-900">
				رسائل جديدة <CountBadge count={1701} variant="solid" decorative={false} />
			</span>
		</div>
	{/snippet}
</Story>
