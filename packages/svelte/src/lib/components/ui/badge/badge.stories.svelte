<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Badge } from "./index.js";
	import { StatusPill } from "../status-pill/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	/** The three variants the kit keeps; `secondary` is a deprecated alias of neutral. */
	const VARIANTS: string[] = ["neutral", "outline", "count"];

	const IMPORT_LINE = 'import { Badge } from "@aurora/svelte/badge";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"A thin alias over StatusPill for a classification or a count; new code uses StatusPill with an intent.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/badge/badge.svelte",
		anatomy: [
			{ n: 1, label: "Shell: StatusPill (classification or count), an a once href is set", selector: '[data-slot="badge"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "StatusPill sm: h-5.5 px-2 text-meta font-medium, rounded-inner", guard: "status-kit.test.ts" },
			{ size: "md", classes: "StatusPill md: h-7 px-2.5 text-body font-medium, rounded-inner", guard: "status-kit.test.ts" },
		],
		tokens: [],
		related: ["Components/Status & identity/StatusPill", "Components/Status & identity/CountBadge", "Components/Status & identity/IdChip"],
		guards: ["packages/svelte/src/lib/components/ui/status-kit.test.ts"],
		knownIssues: [
			{
				date: "2026-10-26",
				kind: "note",
				what: "Still no app caller. Kept as a thin alias so existing imports keep compiling; the next major version removes it once no caller is left.",
				where: "packages/svelte/src/lib/components/ui/badge/badge.svelte",
			},
		],
		history: [
			{
				date: "2026-05-18",
				ruling: "Taken over from the shadcn scaffold, unchanged.",
			},
			{
				date: "2026-10-26",
				ruling:
					"Renders through StatusPill. The pink `default` (brand never marks a category) and the red `destructive` (a red chip is a status, StatusPill `critical`, with its icon) are gone; `neutral`, `outline` and `count` stay, `secondary` is an alias of neutral.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/Badge",
		component: Badge,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			variant: {
				control: "select",
				options: VARIANTS,
				description: "neutral (classification), outline (a quieter second classification), count.",
			},
			href: {
				control: "text",
				description:
					"Set ⇒ the shell becomes an <a> with an underline and the focus ring.",
			},
		},
		args: { variant: "neutral" },
	});
</script>

<!--
	GOTCHA: `component` is set above, so a STATIC <Story> child becomes the
	component's own children snippet. Every composition here uses
	{#snippet template()}.
-->

<Story name="Playground" exportName="Playground" args={{ children: undefined }}>
	{#snippet template(args)}
		<Badge {...args}>Fördermitglied</Badge>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<Badge>Fördermitglied</Badge>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<Badge variant="outline">Fördermitglied</Badge>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={VARIANTS} sizes={[]}>
			{#snippet cell(variant)}
				<Badge variant={variant as never}>{variant === "count" ? "12" : variant === "outline" ? "Fördermitglied" : "Ehrenmitglied"}</Badge>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Only two states are reachable at all, and saying so is more honest than
			six identical tiles: a badge without href is a span, so it is neither
			focusable nor hoverable. The [a]:-prefixed hover branches and the focus
			ring only apply once href is set.
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus"]}
			rule="Only a badge with href is focusable and hoverable: underlined at rest, the ink darkens on hover, the focus ring is the kit's outline"
			ruleSource="badge.svelte"
		>
			{#snippet specimen(state)}
				<Badge variant="neutral" href={state === "ruhe" ? undefined : "#beitragsjahr-2026"}>
					{state === "ruhe" ? "Ordentliches Mitglied" : "Beitragsjahr 2026"}
				</Badge>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A property that does not change while you look at it."
			badWhy="„Beitrag offen“ is a state with a history. It belongs on the StatusPill, a number on the CountBadge, an identifier on the IdChip. The badge knows no status."
		>
			{#snippet good()}<Badge variant="neutral">Ehrenmitglied</Badge>{/snippet}
			{#snippet bad()}<StatusPill intent="classification" tone="critical" class="bg-(--tone-tint) text-(--tone-on-tint)">Beitrag offen</StatusPill>{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the *.stories.svelte
     fence in src/app.css). This file is its only writer and the app's CSS must
     never contain it: rotate-[11deg] -->

<Story name="Linked" exportName="Linked" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-x-6 gap-y-4">
			{#each [["Rest", undefined], ["Focus", "focus-visible"]] as const as [label, force] (label)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<div data-force-state={force}><Badge href="#beitragsjahr-2026">Beitragsjahr 2026</Badge></div>
					<figcaption class="text-meta text-ink-500">{label}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-48 max-w-full flex-col items-start gap-2" lang="de">
			<Badge>Fördermitgliedschaft auf Lebenszeit mit Ehrennadel</Badge>
			<Badge variant="outline">Rechnungsempfängeranschrift</Badge>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-wrap items-center gap-2">
			<Badge>عضو داعم</Badge>
			<Badge variant="outline">عضو فخري</Badge>
			<Badge variant="count">12</Badge>
		</div>
	{/snippet}
</Story>
