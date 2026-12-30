<script lang="ts" module>
	import type { StatusMessages } from './messages.js';
	import { cn } from '../../../utils.js';
	import type { HTMLAttributes } from 'svelte/elements';

	/**
	 * The loading shapes (list pages consume it):
	 *  - `line`: text lines at a type role's line box (`lines` of them, the
	 *    last one shorter, as a paragraph ends).
	 *  - `block`: one rectangle; size it with `class` (an avatar, a thumbnail).
	 *  - `row`: one EntityRow on EntityRow's own container and grid slots,
	 * so it takes the row's metrics at every width: on a phone
	 *    in the layout its list or the app names for the rows, the stacked row to 48rem, the one-line band
	 *    from there (heights pinned against a real row by
	 *    apps/docs/tests/kit/status-feedback.spec.ts at 390 and 1440). A phone row whose
	 *    long title wraps grows with its content; a skeleton cannot know the
	 *    wrap, so it draws the one-line name.
	 *  - `stat`: the inside of a StatCard: a micro label, a figure-s value, a
	 *    micro sub line.
	 *  - `chart`: a chart frame: bars on a baseline, sized by `class`.
	 */
	export type SkeletonShape = 'line' | 'block' | 'row' | 'stat' | 'chart';

	/** The type role a `line` takes its line box from. */
	export type SkeletonLineRole = 'micro' | 'meta' | 'body' | 'lead';

	export interface SkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
		/** Overrides of this instance's words (the status family). */
		messages?: Partial<StatusMessages>;
		/** What the placeholder stands for: `line` a text line, `block` a rectangle you size with `class`, `row` a list row, `stat` the inside of a StatCard, `chart` a chart frame. */
		shape?: SkeletonShape;
		/** Repeat the shape (rows of a list, tiles of a strip). Default 1. */
		count?: number;
		/** `line` only: how many lines. Default 1. */
		lines?: number;
		/** `line` only: the type role whose line box the bars sit in. Default `body`. */
		lineRole?: SkeletonLineRole;
		/** `row` only: a leading 36px disc (an avatar or a type icon). */
		leading?: boolean;
		/**
		 * What a screen reader hears, once, if the frame is still up after
		 * {@link ANNOUNCE_AFTER_MS}; default: the status family's `loading`
		 * ("Loading…" in English). Pass `null` when a parent
		 * skeleton already speaks for this region.
		 */
		label?: string | null;
	}

	/** A load faster than this never speaks: no chatter on a quick page. */
	export const ANNOUNCE_AFTER_MS = 400;

	/**
	 * Frames that come up together speak once: a screen with a list, a stat
	 * strip and a chart frame says „Lädt …" one time, not three. An
	 * identical label within this window after the last one is dropped.
	 */
	export const ANNOUNCE_DEDUPE_MS = 1000;

	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- module-level announce memo, never read reactively
	const lastSpoken = new Map<string, number>();

	/**
	 * Announce a loading label unless the same label was announced within
	 * {@link ANNOUNCE_DEDUPE_MS}. Returns whether it spoke. Pure apart from
	 * the clock and the shared map, so the rule is testable.
	 */
	export function announceLoading(
		label: string,
		speak: (label: string) => void,
		now: number = Date.now()
	): boolean {
		const last = lastSpoken.get(label);
		if (last !== undefined && now - last < ANNOUNCE_DEDUPE_MS) return false;
		lastSpoken.set(label, now);
		speak(label);
		return true;
	}

	/** One pass of the sweep. */
	const SWEEP_MS = 1400;

	/**
	 * Line boxes per role, so a bar sits where the text will: a line of
	 * `text-body` is as tall as a skeleton line of `body`, and the bar is the
	 * x-height band in the middle of it.
	 */
	const ROLE: Record<SkeletonLineRole, string> = {
		micro: 'text-micro',
		meta: 'text-meta',
		body: 'text-body',
		lead: 'text-lead'
	};

	/** Ragged widths: identical bars read as a pattern, not as text. */
	const WIDTHS = ['w-[92%]', 'w-full', 'w-[84%]', 'w-[96%]', 'w-[88%]'];
	const CHART_BARS = [48, 72, 56, 88, 64, 40, 76];
</script>

<script lang="ts">
	import { statusMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { useEntityRowPhoneLayout } from '../entity-row/phone-layout.js';
	/**
	 * Skeleton — the ONE loading frame (new).
	 *
	 * A placeholder in the shape of what will arrive, at its real metrics, so
	 * nothing jumps when the data lands. The fill is `--skeleton` (ink at the
	 * token's `--skeleton-mix`: 13 % in Light, 10 % in Dark, over
	 * whatever ground it sits on). ONE soft band sweeps across the whole
	 * frame every 1.4 s, linear: a single layer moved by `transform`, so the
	 * compositor runs it and every bar shows the same band at the same place.
	 * Every frame on the page shares one phase (set from the document clock
	 * on mount), so a list that mounts late joins the sweep in step. Under
	 * reduced motion the frame rests as the static tint.
	 *
	 * The frame is `aria-busy` and its bars are hidden from assistive tech; a
	 * screen reader hears „Lädt …" once, through the shared polite region, if
	 * the frame is still up after {@link ANNOUNCE_AFTER_MS}, and once per
	 * screen: frames that come up together share one announcement
	 * ({@link announceLoading}).
	 */
	import { onMount } from 'svelte';
	import { announce } from '../../../a11y/announce.js';

	let {
		shape = 'line',
		count = 1,
		lines = 1,
		lineRole = 'body',
		leading = false,
		label: labelProp,
		class: className,
		messages: ownMessages,
		...restProps
	}: SkeletonProps = $props();
	const t = useMessages(statusMessages, () => ownMessages);
	const phoneLayout = useEntityRowPhoneLayout();
	// `null` asks for no label at all; only a missing one falls back to the pack.
	const label = $derived(labelProp === undefined ? t.loading : labelProp);

	let root = $state<HTMLDivElement | null>(null);

	onMount(() => {
		// One phase for every frame: a negative delay of the document clock
		// modulo the sweep, so a frame mounted later is already in step.
		root?.style.setProperty('--skeleton-phase', `-${Math.round(performance.now() % SWEEP_MS)}ms`);
		if (!label) return;
		const spoken = label;
		const t = setTimeout(
			() => announceLoading(spoken, (l) => announce(l, { from: root ?? undefined })),
			ANNOUNCE_AFTER_MS
		);
		return () => clearTimeout(t);
	});

	const items = $derived(Array.from({ length: Math.max(1, count) }, (_, i) => i));
	const lineItems = $derived(Array.from({ length: Math.max(1, lines) }, (_, i) => i));
</script>

{#snippet bar(cls: string)}
	<span class={cn('skeleton-bar block rounded-inner', cls)}></span>
{/snippet}

<!-- A bar inside a line box: the zero-width space gives the box the role's
     real line height, the bar fills the x-height band in its middle. -->
{#snippet textLine(roleName: SkeletonLineRole, width: string)}
	<span class={cn('flex items-center', ROLE[roleName])}>
		<span class={cn('skeleton-bar inline-block h-[0.62em] rounded-inner', width)}></span>&#8203;
	</span>
{/snippet}

<div
	bind:this={root}
	data-slot="skeleton"
	data-shape={shape}
	aria-busy="true"
	class={cn(
		'skeleton-frame',
		shape === 'block' && 'flex flex-col gap-2',
		shape === 'line' && 'flex flex-col',
		shape === 'stat' && 'grid gap-3',
		shape === 'chart' && 'flex h-40 flex-col gap-2',
		className
	)}
	{...restProps}
>
	{#if label}<span class="sr-only">{label}</span>{/if}
	{#each items as i (i)}
		{#if shape === 'line'}
			<span class="flex flex-col" aria-hidden="true">
				{#each lineItems as l (l)}
					{@render textLine(
						lineRole,
						lines > 1 && l === lines - 1 ? 'w-3/5' : (WIDTHS[(l + i) % WIDTHS.length] ?? 'w-full')
					)}
				{/each}
			</span>
		{:else if shape === 'block'}
			<span aria-hidden="true" class="contents">
				{@render bar('h-full min-h-6 w-full rounded-control')}
			</span>
		{:else if shape === 'row'}
			<!-- EntityRow's own anatomy: the same container and the same
			     grid slots, so rows-selection.css sets its line boxes, insets and
			     band at every width exactly as for the row that replaces it. Each
			     cell holds a bar on a zero-width space at the cell's type role. -->
			<span data-slot="skeleton-row" class="skeleton-row block @container" aria-hidden="true">
				<span data-slot="entity-row-grid" data-phone-layout={phoneLayout()}>
					{#if leading}
						<span data-slot="entity-row-lead">
							{@render bar('block size-9 rounded-full')}
						</span>
					{/if}
					<span data-slot="entity-row-body">
						<span data-slot="entity-row-title" class="flex min-w-0 items-center text-lead font-medium">
							<span
								class={cn(
									'skeleton-bar inline-block h-[0.62em] rounded-inner',
									['w-2/5', 'w-1/2', 'w-1/3'][i % 3]
								)}
							></span>&#8203;
						</span>
						<span data-slot="entity-row-meta" class="text-meta">
							<span class="flex items-center"
								><span
									class={cn(
										'skeleton-bar inline-block h-[0.62em] rounded-inner',
										['w-24', 'w-20', 'w-28'][i % 3]
									)}
								></span>&#8203;</span
							>
						</span>
						<span data-slot="entity-row-trail">
							<span class="flex items-center text-lead font-semibold"
								><span class="skeleton-bar inline-block h-[0.62em] w-16 rounded-inner"></span>&#8203;</span
							>
						</span>
					</span>
				</span>
			</span>
		{:else if shape === 'stat'}
			<span data-slot="skeleton-stat" class="flex flex-col gap-1.5" aria-hidden="true">
				{@render textLine('micro', 'w-2/5')}
				<span class="flex items-center text-figure-s">
					<span class="skeleton-bar inline-block h-[0.7em] w-3/5 rounded-inner"></span>&#8203;
				</span>
				{@render textLine('micro', 'w-1/3')}
			</span>
		{:else}
			<span
				data-slot="skeleton-chart"
				class="flex h-full min-h-0 flex-1 items-end gap-[6%] border-b border-hairline px-1"
				aria-hidden="true"
			>
				{#each CHART_BARS as h, b (b)}
					<span class="skeleton-bar block flex-1 rounded-t-inner" style="height: {h}%"></span>
				{/each}
			</span>
		{/if}
	{/each}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The fill. The sweep is not painted per bar: see .skeleton-frame. */
		.skeleton-bar {
			background-color: var(--skeleton);
		}
		/* ONE band over the whole frame, in the card's colour: over a bar it is a
		   light passing (Light) or a darker pass (Dark); over the card between the
		   bars it is the card itself, so it shows only where there is a bar. Moved
		   by transform, so it never repaints the bars. */
		.skeleton-frame {
			position: relative;
			overflow: clip;
			/* The bars are shares of the frame, so the frame brings the width: all
			   the room there is (margins left out, which 100% would not), and in a
			   parent as wide as its content 4rem, not nothing. */
			inline-size: 100%;
			inline-size: -moz-available;
			inline-size: -webkit-fill-available;
			contain: inline-size;
			contain-intrinsic-inline-size: 4rem;
		}
		@media (prefers-reduced-motion: no-preference) {
			.skeleton-frame::after {
				content: '';
				position: absolute;
				inset: 0;
				pointer-events: none;
				background: linear-gradient(
					100deg,
					transparent 30%,
					color-mix(in oklab, var(--card) 55%, transparent) 50%,
					transparent 70%
				);
				transform: translateX(-100%);
				animation: skeleton-sweep 1.4s linear infinite;
				animation-delay: var(--skeleton-phase, 0ms);
				will-change: transform;
			}
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			/* A placeholder still has a shape when colours are forced. */
			.skeleton-bar {
				background: none;
				outline: 1px solid GrayText;
				outline-offset: -1px;
			}
			.skeleton-frame::after {
				content: none;
			}
		}
	}

	@layer aurora.components {
		@keyframes skeleton-sweep {
			from {
				transform: translateX(-100%);
			}
			to {
				transform: translateX(100%);
			}
		}
	}
</style>
