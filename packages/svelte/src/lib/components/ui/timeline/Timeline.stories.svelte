<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Timeline, TimelineItem } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// The core tones (done / now are the deprecated words for success / open).
	const TONES = ["success", "open", "neutral", "info", "warn", "critical"] as const;
	const SIZES = ["sm", "md"] as const;
	/** Product copy per row, so the matrix reads like a real Verlauf. */
	const STEP_COPY: Record<(typeof TONES)[number], string> = {
		success: "Eingereicht",
		open: "In Prüfung",
		neutral: "Wird erstattet",
		info: "Betrag korrigiert",
		warn: "Beleg fehlt noch",
		critical: "Abgelehnt",
	};

	const EVENTS = [
		{ tone: "success" as const, time: "14.03.2026, 09:12", text: "Auslage eingereicht" },
		{ tone: "success" as const, time: "14.03.2026, 11:40", text: "Beleg geprüft" },
		{ tone: "open" as const, time: "15.03.2026, 08:05", text: "Wartet auf Überweisung" },
		{ tone: "neutral" as const, time: "als Nächstes", text: "Wird erstattet" },
	];

	const IMPORT_LINE = 'import { Timeline, TimelineItem } from "@aurora/svelte/timeline";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The vertical history rail — dot and seam in one column, with no magic numbers.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/timeline/TimelineItem.svelte",
		anatomy: [
			{ n: 1, label: "List — an ol, no bullets", selector: '[data-slot="timeline"]' },
			{ n: 2, label: "Item", selector: '[data-slot="timeline-item"]' },
			{ n: 3, label: "Dot — carries the state", selector: '[data-slot="timeline-dot"]' },
			{ n: 4, label: "Seam — ends at the last item", selector: '[data-slot="timeline-rail"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "dot size-3.5 — the compact status flow", guard: "timeline.test.ts" },
			{ size: "md", classes: "dot size-5 — history rails", guard: "timeline.test.ts" },
		],
		tokens: ["--card", "--border"],
		related: ["Components/StatusTimeline", "Components/Feedback/Checklist", "Components/Status & identity/StatusPill"],
		guards: ["packages/svelte/src/lib/components/ui/timeline/timeline.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-08-14",
				ruling:
					"Five copies with five rails become one. The ratified left-[19px] was MEASURABLY wrong: against a 20px dot it puts the rail's centre 9.5px to the right.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Timeline",
		component: Timeline,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {},
		args: {},
	});
</script>

{#snippet rail(size: "sm" | "md")}
	<Timeline>
		{#each EVENTS as e (e.text)}
			<!-- The stamp is the first line, in its own role: `line="micro"`
			     centres the marker on it. -->
			<TimelineItem tone={e.tone} {size} line="micro">
				<div class="text-micro font-semibold tabular-nums text-ink-500">{e.time}</div>
				<div class="mt-0.5 text-body font-bold text-ink-900">{e.text}</div>
			</TimelineItem>
		{/each}
	</Timeline>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}<div class="w-full max-w-sm">{@render rail("md")}</div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-sm">{@render rail("md")}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-full max-w-sm">{@render rail("md")}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Row labels sit on the step's first line, not on the middle of a
		     title that wraps to two lines at 390 („Wird / erstattet"): top-
		     aligned, and offset by the cell's 8px, the step's 2px and the
		     3px between the 14px label line and the 19.5px title line, so
		     both lines share one centre (guarded in status-feedback.spec). -->
		<div class="[&_tbody_td]:align-top [&_tbody_th]:pt-[13px] [&_tbody_th]:align-top">
		<VariantMatrix variants={[...TONES]} sizes={[...SIZES]}>
			{#snippet cell(tone, size)}
				<Timeline>
					<TimelineItem tone={tone as never} size={size as never}>
						<span class="text-body text-ink-900">{STEP_COPY[tone as (typeof TONES)[number]]}</span>
					</TimelineItem>
				</Timeline>
			{/snippet}
		</VariantMatrix>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="Dots carry STATE, never brand — „Dots neutral – NIE bg-primary“."
			ruleSource="TimelineItem.svelte, TimelineTone and SHAPE"
		>
			{#snippet specimen()}<div class="w-full max-w-sm">{@render rail("md")}</div>{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The dots carry the state: success green with a check, open with its four-dash ring, upcoming neutral. You see at a glance where the process stands."
			badWhy="Every dot in brand pink says 'important' about eleven identical log lines — that is exactly what ProjectVerlaufTab did, and it is the reason for the rule."
		>
			{#snippet good()}<div class="w-56">{@render rail("sm")}</div>{/snippet}
			{#snippet bad()}
				<div class="w-56">
					<Timeline>
						{#each EVENTS as e (e.text)}
							<TimelineItem size="sm" line="micro" class="[&_[data-slot=timeline-dot]]:!border-primary [&_[data-slot=timeline-dot]]:!bg-primary">
								<div class="text-micro font-semibold tabular-nums text-ink-500">{e.time}</div>
								<div class="mt-0.5 text-body font-bold text-ink-900">{e.text}</div>
							</TimelineItem>
						{/each}
					</Timeline>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
