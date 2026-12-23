<script lang="ts" module>
	import type { StatusMessages } from '../skeleton/messages.js';
	import { cn } from '../../../utils.js';
	import { CARD_SURFACE } from '../card-class.js';
	import { getContext, setContext, type Snippet } from 'svelte';
	import { Skeleton } from '../skeleton/index.js';
	import { ENTITY_ROW_PHONE_LAYOUT, type EntityRowPhoneLayout } from './phone-row.js';

	/** Matches `EntityRow`'s variant — `cards` hosts `card` rows, `ledger` hosts `flush` rows. */
	export type EntityListVariant = 'cards' | 'ledger';

	export interface EntityListProps {
		/** Overrides of this instance's words (the status family). */
		messages?: Partial<StatusMessages>;
		/** The accessible name of the list ("Kundenliste"). */
		label: string;
		/**
		 * `ledger` (the default): one card, rows separated by hairlines
		 * that start at the text column. `cards`: one framed card per row, the
		 * exception for fewer than five heterogeneous items (a dashboard's mixed
		 * shortcuts, not a list of things of one kind).
		 */
		variant?: EntityListVariant;
		/**
		 * Where the rows put status and amount on a phone (below 30rem).
		 * `compact`: beside the name and the meta where they fit. `regular`:
		 * always on a line of their own. A row's own `phoneLayout` wins; unset,
		 * the context's `entityRowPhoneLayout` applies, else `compact`.
		 */
		phoneLayout?: EntityRowPhoneLayout;
		/**
		 * Optional column header (ledger only): one quiet row of column names
		 * above the first entry, sticky while the list scrolls under it (below a
		 * sticky ListHead bar on a phone: it pins at `--list-head-h`, as
		 * MonthGroup does). Lay it out with the same columns the rows use: a
		 * `data-slot="entity-row-grid" data-row-head` child stands on the rows'
		 * own grid (the header is a size container like each row, and drops its
		 * own inset so the grid's inset is the one).
		 */
		header?: Snippet;
		/**
		 * Loading: the ledger card holds Skeleton rows at the rows' real
		 * metrics (`loadingRows`, default 7) instead of the list, so nothing
		 * jumps when the rows arrive. The card is `aria-busy`; the list role
		 * waits for real rows (a list of placeholders is not a list).
		 */
		loading?: boolean;
		/** How many skeleton rows `loading` shows (default 7). */
		loadingRows?: number;
		/** The rows. Optional while `loading`. */
		children?: Snippet;
		class?: string;
		'data-testid'?: string;
	}

	const VARIANT_KEY = Symbol('entity-list-variant');

	/** The variant of the EntityList around a row, or undefined outside one. */
	export function entityListVariant(): EntityListVariant | undefined {
		return getContext<(() => EntityListVariant) | undefined>(VARIANT_KEY)?.();
	}

	const PHONE_KEY = Symbol('entity-list-phone-layout');

	/** Reads the phone layout of the EntityList around a row, if it names one. */
	export function useListPhoneLayout(): () => EntityRowPhoneLayout | undefined {
		return getContext<(() => EntityRowPhoneLayout | undefined) | undefined>(PHONE_KEY) ?? (() => undefined);
	}
</script>

<script lang="ts">
	import { statusMessages } from '../skeleton/messages.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { onMount } from 'svelte';
	import { stuck } from '../../../actions/stuck.js';
	/**
	 * EntityList — one list wrapper for every entity list.
	 *
	 * An owner decision (24.10.2026): a ledger by default. One `--card` surface at
	 * `elev-1`, `rounded-surface`, and hairlines between rows inset to the text
	 * column (EntityRow draws them, so a row with a leading avatar starts its
	 * rule after the avatar). A row inside the list takes its variant from here
	 * (context), so flipping the list flips the rows and a ledger can never hold
	 * nested cards. `overflow-clip`, not `hidden`: clip keeps the rounded
	 * corners without becoming a scroll container, so the sticky column header
	 * still sticks to the page's scroller.
	 */
	let {
		label,
		variant = 'ledger',
		phoneLayout,
		header,
		loading = false,
		loadingRows = 7,
		children,
		class: className,
		'data-testid': testId,
		messages: ownMessages,
	}: EntityListProps = $props();
	const t = useMessages(statusMessages, () => ownMessages);

	setContext(VARIANT_KEY, () => variant);
	setContext(PHONE_KEY, () => phoneLayout);
	const aurora = useAurora();
	const phone = $derived(phoneLayout ?? aurora.entityRowPhoneLayout ?? ENTITY_ROW_PHONE_LAYOUT);

	/**
	 * The column header is pinned chrome while it sticks: opaque fill, its
	 * rule drops out (the 1px stays reserved, so no row moves) and the rows
	 * fade into it instead. `data-stuck` comes from the stuck action, whose
	 * edge is the header's own `top`: `--list-head-h`, which a sticky ListHead
	 * publishes once it has measured its bar, and changes when the bar does.
	 */
	let headerEl = $state<HTMLElement>();
	let headTop = $state<number>();
	onMount(() => {
		if (!headerEl) return;
		const el = headerEl;
		const read = () => (headTop = parseFloat(getComputedStyle(el).top) || 0);
		const frame = requestAnimationFrame(read);
		window.addEventListener('resize', read);
		// ListHead writes `--list-head-bar-h` (and the class that turns it into
		// `--list-head-h`) on its scope: read again whenever those change, after
		// the write, so the edge is never a step behind the bar.
		const scope = el.closest('[data-testid="list-head-scope"]');
		const mo =
			scope && typeof MutationObserver !== 'undefined' ? new MutationObserver(read) : null;
		if (scope) mo?.observe(scope, { attributes: true, attributeFilter: ['style', 'class'] });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('resize', read);
			mo?.disconnect();
		};
	});
</script>

{#if loading}
	<div
		data-testid={testId}
		data-slot="entity-list"
		data-variant="ledger"
		data-loading=""
		data-phone-layout={phone}
		aria-busy="true"
		class={cn(CARD_SURFACE, 'overflow-clip', className)}
	>
		<Skeleton shape="row" count={loadingRows} label={t.loadingList(label)} />
	</div>
{:else if variant === 'ledger'}
	<div
		data-testid={testId}
		data-slot="entity-list"
		data-variant="ledger"
		class={cn(CARD_SURFACE, 'overflow-clip', header && '@container', className)}
	>
		{#if header}
			<div
				bind:this={headerEl}
				use:stuck={{ offset: headTop }}
				data-slot="entity-list-header"
				class="sticky top-(--list-head-h,0px) z-10 @container border-b border-hairline chrome-pinned pinned-fade-below px-(--card-pad) py-2 text-meta font-medium text-ink-500 data-stuck:border-transparent has-[>[data-row-head]]:px-0"
			>
				{@render header()}
			</div>
		{/if}
		<!-- The first row draws no rule (rows-selection.css), so the rule only
		     ever shows BETWEEN rows and the card's top edge stays one line. -->
		<div role="list" aria-label={label}>
			{@render children?.()}
		</div>
	</div>
{:else}
	<div
		data-testid={testId}
		data-slot="entity-list"
		data-variant="cards"
		class={cn('flex flex-col gap-2', className)}
		role="list"
		aria-label={label}
	>
		{@render children?.()}
	</div>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* A compact phone row (phone-row.ts writes `data-phone-trail` on the
		   grids it measured). The regular one, the trail on a third line, is
		   rows-selection.css; these rules live here because a row always loads its
		   list's styles. `:not([data-row-head])` outweighs that sheet's phone
		   rule, `!important` the utilities a caller puts on the trail (a
		   `self-start` would lay it over the first facts). */
		@container (width < 30rem) {
			:global([data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail]),
			[data-loading][data-phone-layout='compact']
				:global([data-slot='skeleton-row'] [data-slot='entity-row-grid']) {
				grid-template-areas:
					'lead title value act'
					'lead meta meta act';
			}
			:global([data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='meta']) {
				grid-template-areas:
					'lead title title act'
					'lead meta meta act';
			}
			/* A list gives its status and amount a minimum width so that they line up
			   as columns from 30rem. Here each ends its own line, so that width only
			   costs the room beside the facts: measured and drawn without it. */
			:global(
				[data-slot='entity-row-grid']:not([data-row-head]):is([data-phone-trail], [data-phone-measure])
					> [data-slot='entity-row-trail']
					> *
			) {
				min-width: 0 !important;
			}
			/* On the name's line: centred on its first line, whatever the part's
			   own height, so a pill does not make the line taller. */
			:global([data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='title'] > [data-slot='entity-row-trail']),
			:global(
				[data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='split'] > [data-slot='entity-row-trail'] > :last-child
			),
			[data-loading][data-phone-layout='compact']
				:global([data-slot='skeleton-row'] [data-slot='entity-row-trail']) {
				grid-area: value;
				justify-self: end;
				align-self: start;
				margin: 0;
				margin-inline-start: 0.75rem;
				translate: 0 calc(var(--text-lead) * var(--text-lead--line-height) / 2 - 50%);
			}
			:global([data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='split'] > [data-slot='entity-row-trail']) {
				display: contents !important;
			}
			/* On the meta's last line, over the strip reserved below. */
			:global([data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='meta'] > [data-slot='entity-row-trail']),
			:global(
				[data-slot='entity-row-grid']:not([data-row-head])[data-phone-trail='split']
					> [data-slot='entity-row-trail']
					> :not(:last-child)
			) {
				grid-area: meta;
				justify-self: end;
				align-self: end !important;
				margin: 0;
			}
		}
		/* The strip: the last thing in the meta's wrapping line, so where the
		   facts leave no room it takes a line of its own, and the trail with it. */
		:global(
			[data-slot='entity-row-grid']:is([data-phone-trail='meta'], [data-phone-trail='split'])
				> [data-slot='entity-row-meta']::after
		) {
			content: '';
			flex: none;
			width: var(--phone-trail-w);
			height: var(--phone-trail-h);
		}
	}

	@layer aurora-states {
		/* Forced colours paint no shadow and no background: the ledger card lost
		   its edge (a shadow) and its rules (a 1px background on each title's
		   ::before), and the rows ran together as loose paragraphs (at 390 and
		   1440). Both come back in the system's text colour. */
		@media (forced-colors: active) {
			[data-slot='entity-list'][data-variant='ledger'] {
				border: 1px solid CanvasText;
			}
			[data-slot='entity-list'][data-variant='ledger'] :global([data-slot='entity-row-title']::before) {
				forced-color-adjust: none;
				background: CanvasText;
			}
		}
	}
</style>
