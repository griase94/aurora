<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { FacetDef, FacetOption, FacetValue, ListQueryContext } from '../../../engines/query/types.js';

	export interface FacetRailProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The facet definitions to render, in order. */
		facets: readonly FacetDef[];
		/** The current value of each facet, by facet key. */
		values: Readonly<Record<string, FacetValue | undefined>>;
		/** Called with a facet's key and its new value, or `null` to clear it. */
		onChange: (key: string, value: FacetValue | null) => void;
		/** Called to drop every filter. */
		onReset?: () => void;
		/** Per-option result counts, by facet key and then option value. */
		counts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
		/** The options of entity and enum facets that load at run time, by facet key. */
		options?: Readonly<Record<string, readonly FacetOption[] | undefined>>;
		/** Recently used values per facet, by facet key. */
		recent?: Readonly<Record<string, readonly string[] | undefined>>;
		/** The list query's context: the scope year and today's date. */
		ctx?: ListQueryContext;
		/** A height cap from the host (ListHead docks it sticky, at most one window tall). */
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * FacetRail: every facet open at once, docked in the PageShell rail from
	 * 2240px (`rail`). It turns the ultrawide's spare width into the board
	 * user's filter panel instead of a lost island: the same bodies as the
	 * phone sheet, with their counts, applied at once (no batching on a
	 * desk). The query row hides its inline triggers while the rail is
	 * docked; the search stays in the row.
	 */
	import FacetBody from './FacetBody.svelte';
	import { cn } from '../../../utils.js';
	import { LQ_LINK_BOX } from './link-class.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let {
		facets,
		values,
		onChange,
		onReset,
		counts = {},
		options = {},
		recent = {},
		ctx,
		class: className,
		messages: ownMessages,
	}: FacetRailProps = $props();

	const uid = $props.id();
	const t = useMessages(listMessages, () => ownMessages);
	const anyActive = $derived(facets.some((f) => values[f.key] !== undefined));

	// ── scroll edges ───────────────────────────────────────────────────────
	// Capped by its host, the rail scrolls on its own; a fade at an edge
	// says more facets wait past it, and leaves once that edge is reached.
	let railEl = $state<HTMLElement | null>(null);
	let moreAbove = $state(false);
	let moreBelow = $state(false);
	function edges() {
		const el = railEl;
		if (!el) return;
		moreAbove = el.scrollTop > 1;
		moreBelow = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
	}
	$effect(() => {
		const el = railEl;
		if (!el) return;
		edges();
		const ro = new ResizeObserver(edges);
		ro.observe(el);
		// The content grows too (a facet's list opens): watch it as well.
		for (const child of el.children) ro.observe(child);
		return () => ro.disconnect();
	});
</script>

<!-- Capped by its host, the panel scrolls on its own (contained, so the
     page does not scroll on past its end), and a fade at the bottom (and,
     once scrolled, the top) edge says more facets wait past it. -->
<aside
	bind:this={railEl}
	aria-labelledby="{uid}-title"
	class={cn('lq-rail relative overflow-y-auto overscroll-contain rounded-surface bg-card p-(--card-pad) shadow-elev-1', className)}
	data-slot="facet-rail"
	data-testid="list-query-rail"
	data-more-above={moreAbove || undefined}
	data-more-below={moreBelow || undefined}
	onscroll={edges}
>
	<!-- The edges ride the scrollport (sticky) and take no room (the
	     negative margin): they cover the content, never push it. -->
	<div
		aria-hidden="true"
		class={cn(
			'lq-edge pointer-events-none sticky top-[calc(-1*var(--card-pad))] z-10 -mx-(--card-pad) -mt-(--card-pad) mb-[calc(var(--card-pad)-3rem)] h-12 bg-linear-to-b from-card to-transparent opacity-0 forced-colors:hidden',
			moreAbove && 'opacity-100'
		)}
		data-testid="list-query-rail-fade-top"
	></div>
	<div class="flex items-baseline justify-between gap-3">
		<h2 id="{uid}-title" class="text-title-s font-semibold text-ink-900">{t.filters}</h2>
		{#if anyActive && onReset}
			<button
				type="button"
				class={cn(LQ_LINK_BOX, '-me-1 text-body')}
				onclick={onReset}
				data-testid="list-query-rail-reset"
			>
				{t.resetAll}
			</button>
		{/if}
	</div>
	{#each facets as facet, i (facet.key)}
		<div role="group" class={cn('py-4', i > 0 ? 'border-t border-hairline' : 'mt-2')} aria-labelledby={facet.kind === 'flag' ? undefined : `${uid}-${facet.key}-h`} aria-label={facet.kind === 'flag' ? facet.label : undefined}>
			<!-- A flag's own row already says its words: no heading, the group
			     is named instead. -->
			{#if facet.kind !== 'flag'}
				<h3 id="{uid}-{facet.key}-h" class="mb-3 text-body font-semibold text-ink-900">{facet.label}</h3>
			{/if}
			<FacetBody
				{facet}
				value={values[facet.key]}
				onChange={(v) => onChange(facet.key, v)}
				counts={counts[facet.key]}
				options={options[facet.key]}
				recent={recent[facet.key]}
				{ctx}
				idPrefix="{uid}-{facet.key}"
				host="rail"
			/>
		</div>
	{/each}
	<div
		aria-hidden="true"
		class={cn(
			'lq-edge pointer-events-none sticky bottom-[calc(-1*var(--card-pad))] z-10 -mx-(--card-pad) -mt-12 h-12 bg-linear-to-t from-card to-transparent opacity-0 forced-colors:hidden',
			moreBelow && 'opacity-100'
		)}
		data-testid="list-query-rail-fade-bottom"
	></div>
</aside>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.lq-edge {
			transition: opacity var(--dur-fast) var(--ease-out);
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.lq-rail {
				background: Canvas;
				border: 1px solid CanvasText;
			}
		}
	}
</style>
