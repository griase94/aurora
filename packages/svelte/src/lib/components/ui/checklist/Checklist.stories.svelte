<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Checklist } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const ROW_OK = { ok: true, label: "Anschrift der Spenderin", sub: "Gartenweg 4, 86999 Wolkenstein" };
	const ROW_MISSING = {
		ok: false,
		label: "Anschrift der Spenderin fehlt",
		sub: "Ohne Anschrift ist die Bestätigung nicht gültig.",
		fixHref: "#mitglied-bearbeiten",
		fixLabel: "Eintragen",
	};

	const COMPLETE = [
		ROW_OK,
		{ ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" },
		{ ok: true, label: "Datum der Zuwendung", sub: "14.03.2026" },
		{ ok: true, label: "Freistellungsbescheid", sub: "vom 09.11.2024, gültig" },
	];

	const WITH_GAPS = [
		{ ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" },
		ROW_MISSING,
		{ ok: true, label: "Datum der Zuwendung", sub: "14.03.2026" },
		{
			ok: false,
			label: "Kein gültiger Freistellungsbescheid",
			sub: "Der letzte ist vom 09.11.2019.",
			fixHref: "#verein-bearbeiten",
			fixLabel: "Bescheid hinterlegen",
		},
	];

	const IMPORT_LINE = 'import { Checklist } from "@aurora/svelte/checklist";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Show what an issue still lacks, and where to click to close the gap.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/checklist/Checklist.svelte",
		anatomy: [{ n: 1, label: "List: rows separated by hairlines", selector: '[data-slot="checklist"]' }],
		keymap: [],
		canon: [{ size: "only", classes: "grid-cols-[22px_minmax(0,1fr)_auto], gap 11px, py 10px", guard: "—" }],
		tokens: ["--hairline", "--ink-500", "--primary-text", "--ring"],
		related: ["Components/Feedback/EmptyState", "Components/Feedback/Callout", "Components/Feedback/ProblemFlag", "Components/Page frames/FormFooter"],
		guards: ["packages/svelte/src/lib/components/ui/checklist/Checklist.test.ts"],
		knownIssues: [
			{
				date: "2026-09-15",
				kind: "note",
				what: "One caller. The component is well documented and still used in one place only; the threshold for stable is three.",
				where: "the reference app's donation receipt card",
			},
			{
				date: "2026-09-29",
				what: "The verdict is not in the text. The component renders only label and sub, with the icons aria-hidden, and the one caller keeps the requirement as the label whether the row is satisfied or not („Name & Anschrift der spendenden Person“, „Zuwendungsart bescheinigbar“). A screen reader hears a positive-sounding label on a missing row; the difference is carried by colour and icon (WCAG 1.4.1). Either the rows must name the gap, as chapter 08 asks, or the component needs a visually hidden verdict.",
				where: "the reference app's receipt page, where it builds the rows",
			},
		],
		history: [
			{
				date: "2026-07-21",
				ruling: "The component is born with the Zuwendungsbestätigung on the DocSheet anatomy, as the client-side preview of the server's issue gate.",
			},
			{
				date: "2026-08-13",
				ruling: "The Pflichtangaben list of the Zuwendungsbestätigung gets its own anatomy.",
			},
			{
				date: "2026-09-02",
				ruling: "The satisfied tick is drawn in --einnahme-ink-aa instead of --type-einnahme, part of the ink that stops claiming to be readable.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Checklist",
		component: Checklist,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { items: { control: "object" } },
		args: { items: WITH_GAPS },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<div class="w-full max-w-md"><Checklist {...args} /></div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-md"><Checklist items={WITH_GAPS} /></div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-full max-w-md"><Checklist items={WITH_GAPS} /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants on the component. The real axis is the two ROW KINDS,
		     satisfied and missing. Each row label sits on its item's first
		     line, as in Timeline: top-aligned and offset to share that line's
		     centre, not centred on a row that wraps to three lines at 390. -->
		<div class="[&_tbody_td]:align-top [&_tbody_th]:pt-[19px] [&_tbody_th]:align-top">
		<VariantMatrix variants={["satisfied", "missing"]} sizes={[]}>
			{#snippet cell(v)}
				<div class="w-full max-w-lg">
					<Checklist
						items={v === "satisfied"
							? [ROW_OK]
							: [ROW_MISSING]}
					/>
				</div>
			{/snippet}
		</VariantMatrix>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="A missing row is NEVER neutral grey: red = blocker."
			ruleSource="Checklist.svelte, header comment"
		>
			{#snippet specimen()}
				<div class="flex w-full flex-col gap-6">
					<div class="max-w-md">
						<p class="mb-1 text-meta font-medium text-ink-500">Complete</p>
						<Checklist items={COMPLETE} />
					</div>
					<div class="max-w-md">
						<p class="mb-1 text-meta font-medium text-ink-500">With gaps</p>
						<Checklist items={WITH_GAPS} />
					</div>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The missing row is red and carries a link to exactly where the gap is closed. Naming a problem without offering the way sends the Vorstand searching."
			badWhy="Set in grey, the missing row reads as inactive or not yet due, not as a stop. And without fixHref nobody knows where the address is actually kept."
		>
			{#snippet good()}
				<div class="w-full max-w-sm"><Checklist items={[ROW_MISSING]} /></div>
			{/snippet}
			{#snippet bad()}
				<div class="w-full max-w-sm">
					<div class="grid grid-cols-[22px_minmax(0,1fr)] items-start gap-[11px] px-0.5 py-2.5">
						<span class="mt-px grid size-[22px] place-items-center rounded-full bg-secondary text-ink-500">–</span>
						<div>
							<span class="block text-[13.5px] font-medium text-ink-500">Anschrift der Spenderin fehlt</span>
						</div>
					</div>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
