<!--
	A review's history on Aurora's Timeline: one item per step, its tone from
	the kit's step vocabulary (STEP_STATE_TONE). The dots are hidden from
	assistive tech, so each title carries its state in words. A docs-local
	stand-in built from the kit alone.
-->
<script lang="ts" module>
	export type TimelineState = 'done' | 'now' | 'reject' | 'pending';

	export interface TimelineEvent {
		title: string;
		/** Short timestamp above the title (tabular). */
		timestamp?: string;
		state?: TimelineState;
		/** Optional secondary line under the title. */
		detail?: string;
	}
</script>

<script lang="ts">
	import { Timeline, TimelineItem } from '@aurora/svelte/timeline';
	import { STEP_STATE_TONE, type StepState } from '@aurora/svelte/tone/vocabulary';

	let { events }: { events: TimelineEvent[] } = $props();

	const WORD: Record<TimelineState, string> = {
		done: 'Erledigt',
		now: 'Aktueller Schritt',
		reject: 'Abgelehnt',
		pending: 'Noch offen'
	};
	const STEP: Record<TimelineState, StepState> = {
		done: 'done',
		now: 'now',
		reject: 'rejected',
		pending: 'pending'
	};
</script>

<Timeline class="m-0 list-none p-0">
	{#each events as ev, i (ev.title + i)}
		{@const state = ev.state ?? 'pending'}
		<!-- The marker centres on the first line: the stamp's when there is one,
		     else the title's. -->
		<TimelineItem
			size="sm"
			tone={STEP_STATE_TONE[STEP[state]]}
			class={ev.timestamp
				? '[--timeline-gap:1.25rem] [--timeline-line:calc(var(--text-meta)*var(--text-meta--line-height))]'
				: '[--timeline-gap:1.25rem] [--timeline-line:calc(var(--text-body)*var(--text-body--line-height)+2px)]'}
			data-state={state}
		>
			{#if ev.timestamp}
				<div class="text-meta font-medium tabular-nums text-ink-500">{ev.timestamp}</div>
			{/if}
			<div class="mt-0.5 text-body font-semibold text-ink-900">
				<span class="sr-only">{WORD[state]}: </span><span>{ev.title}</span>
			</div>
			{#if ev.detail}
				<div class="mt-0.5 text-meta text-ink-500">{ev.detail}</div>
			{/if}
		</TimelineItem>
	{/each}
</Timeline>
