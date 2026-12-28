<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ProblemFlag from "./ProblemFlag.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const TONES = ["critical", "warn"] as const;

	const IMPORT_LINE = 'import { ProblemFlag } from "@aurora/svelte/problem-flag";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "Name a gap that holds someone up, and link to the place where it gets closed.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/ProblemFlag.svelte",
		anatomy: [],
		keymap: [],
		canon: [
			{
				size: "only",
				classes: "StatusPill md with py-1 and a 14px corner: a pill at one line (28), a card's corner at two; the link adds a 14px chevron and hit-area (44 on a coarse pointer); tone from toneStyle()",
				guard: "tests/unit/control-height-canon.test.ts",
			},
		],
		tokens: ["--ring"],
		related: ["Components/Feedback/Callout", "Components/Feedback/Checklist", "Components/Feedback/EmptyState", "Components/Status & identity/StatusPill"],
		guards: ["tests/unit/control-height-canon.test.ts"],
		knownIssues: [
			{
				kind: "note",
				date: "2026-09-15",
				what: "No data-slot of its own: the flag is a StatusPill md (data-slot status-pill), wrapped in a link when it has an href, so the anatomy is described in prose. The testid is a prop default, not a literal attribute, so nothing in the source can be pinned.",
				where: "packages/svelte/src/lib/components/ui/ProblemFlag.svelte:47, 74, 89",
			},
		],
		history: [
			{
				date: "2026-08-14",
				ruling: "Pulled out of the Überweisungs-Werkstatt: a blocker is never neutral grey, and it carries the way to the fix with it.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/ProblemFlag",
		component: ProblemFlag,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			tone: { control: "inline-radio", options: TONES, description: "ProblemTone: critical stops the flow, warn does not (crit is the deprecated alias)." },
			href: { control: "text", description: "Where the gap gets closed. Leave it out and the flag becomes a statement." },
		},
		args: { tone: "critical", href: "#mitglied-bearbeiten" },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<ProblemFlag {...args}>Keine IBAN hinterlegt</ProblemFlag>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<ProblemFlag href="#mitglied-bearbeiten">Keine IBAN hinterlegt</ProblemFlag>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3 text-[13px] text-ink-700">
			<ProblemFlag href="#mitglied-bearbeiten">Keine IBAN hinterlegt</ProblemFlag>
			<p>
				The tone's glyph, text, and depending on <strong>href</strong> an <strong>a</strong> with a
				chevron at its end or a <strong>span</strong>. No data-slot: the flag is a single node, and none is retrofitted for this
				page.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={[...TONES]} sizes={[]}>
			{#snippet cell(tone)}
				<ProblemFlag tone={tone as never} href="#fix">
					{tone === "critical" ? "Keine IBAN hinterlegt" : "Beleg unleserlich"}
				</ProblemFlag>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus"]}
			rule="With href an <a> with a chevron, hover:underline and a focus ring; without href a <span> with none of them."
			ruleSource="ProblemFlag.svelte, the href branch"
		>
			{#snippet specimen(state)}
				{#if state === "ruhe"}
					<ProblemFlag>Keine IBAN hinterlegt</ProblemFlag>
				{:else}
					<ProblemFlag href="#mitglied-bearbeiten">Keine IBAN hinterlegt</ProblemFlag>
				{/if}
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="critical for the hard block (without an IBAN nothing is reimbursed), and an href to the place where the IBAN is entered."
			badWhy="Neutral grey for a blocker reads as „inactive“, not as „you cannot get past this“. And without a target the Vorstand is left alone with the problem."
		>
			{#snippet good()}
				<ProblemFlag href="#mitglied-bearbeiten">Keine IBAN hinterlegt</ProblemFlag>
			{/snippet}
			{#snippet bad()}
				<span class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-hairline bg-secondary px-3 text-[12.5px] font-semibold text-ink-500">
					Keine IBAN hinterlegt
				</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- Longer than its column, as a link and as a statement: the corner stays a
     card's, and the chevron keeps its place at the end. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		<div lang="de" class="flex w-56 max-w-full flex-col items-start gap-3">
			<ProblemFlag href="#mitglied-bearbeiten" data-testid="link-one">Keine IBAN</ProblemFlag>
			<ProblemFlag href="#mitglied-bearbeiten" data-testid="link-two">Keine Zuwendungsbestätigung hinterlegt</ProblemFlag>
			<ProblemFlag tone="warn" data-testid="text-one">Beleg fehlt</ProblemFlag>
			<ProblemFlag tone="warn" data-testid="text-two">Zuwendungsbestätigungsformular unleserlich</ProblemFlag>
		</div>
	{/snippet}
</Story>
