<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';
	import { OpenRing, toneStyle, type Tone } from '../_shared/tone.js';
	import { legacyTone } from '../../../styles/tone.js';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';

	/**
	 * Dots carry STATE, never brand („Dots neutral — NIE bg-primary").
	 * ProjectVerlaufTab painted every event with a flat `bg-primary` dot, which
	 * said "important" about eleven identical log lines.
	 *
	 * A core Tone, and each state differs in SHAPE, not only in hue (the
	 * done green and the refused red measure the same luminance on the card):
	 *   success   a filled dot with a check
	 *   critical  a filled dot with a cross
	 *   open      the step the record waits at: the open tone's own mark
	 *             (OpenRing, the four-dash ring every open chip and callout
	 *             wears) with a centre dot (a target: „you are here")
	 *   neutral   a step not reached yet: a quiet 1.5px ink-300 ring
	 *   info      a 2px ring around a bare i
	 *   warn      a 2px ring around a bare !
	 * so no two states differ by hue alone. `brand` is not a state and draws
	 * as neutral. `done` and `now` are the deprecated words for success and
	 * open. The marker sits on the centre of the content's first line: it is
	 * centred in a box one line tall, `--timeline-line`, by default `1lh` of
	 * the item (exact for a first line that inherits the item's type, as an
	 * inline stamp does). A first line in its own type role (a time stamp
	 * over the title) names that role with `line`, so the marker centres on
	 * the stamp, not between stamp and title; StatusTimeline sets the
	 * property itself.
	 */
	export type TimelineTone = Tone | 'done' | 'now';

	/** The type role of the content's first line (app.css `--text-*`). */
	export type TimelineLine = 'micro' | 'meta' | 'body' | 'lead';

	/** One line of a type role: its size times its line height. */
	export function timelineLine(role: TimelineLine): string {
		return `--timeline-line: calc(var(--text-${role}) * var(--text-${role}--line-height))`;
	}

	/** `sm` = the compact status flow (14px), `md` = history rails (20px). */
	export type TimelineDotSize = 'sm' | 'md';

	export interface TimelineItemProps {
		/** The step's state, drawn as a shape as well as a hue: success, critical, open (you are here), neutral (not reached), info, warn. */
		tone?: TimelineTone;
		/** The dot: `sm` (14 px) for a compact status flow, `md` (20 px) for a history rail. */
		size?: TimelineDotSize;
		/**
		 * The type role of the first line when it is not the item's own (a
		 * `text-micro` stamp over the title): the marker centres on it.
		 * Default: `1lh` of the item.
		 */
		line?: TimelineLine;
		/** Replaces the dot entirely (a glyph in a ring, an icon). */
		dot?: Snippet;
		children: Snippet;
		class?: string;
		'data-testid'?: string;
		[key: `data-${string}`]: unknown;
	}

	/** Filled dot for a settled end, a ring for the rest; open is its own four-dash ring. */
	const SHAPE: Record<Tone, string> = {
		neutral: 'border-[1.5px] border-ink-300 bg-card',
		// The ring is OpenRing's (an svg, so no border), with its centre dot.
		// No halo: around four dashes it read as a second, busier ring.
		open: 'bg-card text-(--tone-dot)',
		info: 'border-2 border-(--tone-dot) bg-card text-(--tone-dot)',
		success: 'border-2 border-(--tone-dot) bg-(--tone-dot) text-card',
		warn: 'border-2 border-(--tone-dot) bg-card text-(--tone-dot)',
		critical: 'border-2 border-(--tone-dot) bg-(--tone-dot) text-card',
		brand: 'border-[1.5px] border-ink-300 bg-card'
	};

	const DOT_SIZE: Record<TimelineDotSize, string> = {
		sm: 'size-3.5 [&_svg]:size-2.5',
		md: 'size-5 [&_svg]:size-3'
	};

	/**
	 * OpenRing's stroke per size, so the dashed ring is 2px like the other
	 * rings (24 units over 14 and 20px).
	 */
	const OPEN_STROKE: Record<TimelineDotSize, number> = { sm: 3.4, md: 2.4 };

</script>

<script lang="ts">
	let {
		tone = 'neutral',
		size = 'md',
		line,
		dot,
		children,
		class: className,
		'data-testid': testId,
		...restProps
	}: TimelineItemProps = $props();

	const resolved = $derived<Tone>(((t) => (t === 'brand' ? 'neutral' : t))(legacyTone(tone)));
</script>

<!-- The gap to the next step is the item's own bottom padding, named
     `--timeline-gap` so the rail can run through it: one continuous line
     from step to step, not a stub under each dot. -->
<li
	class={cn(
		'group/timeline-item relative flex gap-3 [--timeline-gap:1rem] pb-(--timeline-gap) last:pb-0',
		className
	)}
	data-slot="timeline-item"
	data-tone={resolved}
	data-testid={testId}
	style={line ? timelineLine(line) : undefined}
	{...restProps}
>
	<!-- Dot + rail share one column, so the rail is centred by construction
	     instead of by a hand-tuned `left-[…]` offset. -->
	<div class="flex shrink-0 flex-col items-center" aria-hidden="true">
		{#if dot}
			{@render dot()}
		{:else}
			<!-- One line tall, so the marker centres on the first line of the
			     content beside it whatever the marker's own size. -->
			<span
				data-slot="timeline-marker-line"
				class="grid h-(--timeline-line,1lh) shrink-0 place-items-center"
			>
				<span
					data-slot="timeline-dot"
					data-shape={resolved === 'success' || resolved === 'critical' ? 'filled' : resolved === 'open' ? 'target' : 'ring'}
					class={cn(
						'timeline-dot box-border grid shrink-0 place-items-center rounded-full',
						DOT_SIZE[size],
						SHAPE[resolved],
						resolved === 'open' && '[&_svg]:size-full'
					)}
					style={toneStyle(resolved)}
				>
					{#if resolved === 'success'}<Check strokeWidth={3.5} />{:else if resolved === 'critical'}<X
							strokeWidth={3.5}
						/>{:else if resolved === 'open'}<OpenRing core strokeWidth={OPEN_STROKE[size]} />{:else if resolved === 'info'}<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="3.5"
							stroke-linecap="round"
							data-glyph="info"><path d="M12 11v6" /><path d="M12 6.5h.01" /></svg
						>{:else if resolved === 'warn'}<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="3.5"
							stroke-linecap="round"
							data-glyph="warn"><path d="M12 6v7" /><path d="M12 17.5h.01" /></svg
						>{/if}
				</span>
			</span>
		{/if}
		<!-- Down through the item's gap to the next item's top, where the next
		     marker's own line box leaves the same few pixels above its dot as
		     mt-1 leaves below this one. -->
		<span
			data-slot="timeline-rail"
			class="mt-1 -mb-(--timeline-gap) w-px flex-1 bg-border group-last/timeline-item:hidden"
		></span>
	</div>

	<div class="min-w-0 flex-1">
		{@render children()}
	</div>
</li>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora-states {
		/* Forced colours paint backgrounds as Canvas: the filled ends would turn
		   into plain rings. Keep the marks in system colours: filled ends as CanvasText
		   discs, the open step's dashes and centre in CanvasText. */
		@media (forced-colors: active) {
			.timeline-dot {
				forced-color-adjust: none;
				border-color: CanvasText !important;
				color: CanvasText !important;
				background: Canvas !important;
			}
			.timeline-dot[data-shape='filled'] {
				background: CanvasText !important;
				color: Canvas !important;
			}
		}
	}
</style>
