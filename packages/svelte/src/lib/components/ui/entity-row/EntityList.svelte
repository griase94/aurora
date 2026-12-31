<script lang="ts" module>
	import type { StatusMessages } from '../skeleton/messages.js';
	import { cn } from '../../../utils.js';
	import { CARD_SURFACE } from '../card-class.js';
	import { getContext, setContext, type Snippet } from 'svelte';
	import { Skeleton } from '../skeleton/index.js';
	import type { EntityRowPhoneLayout } from './phone-layout.js';

	/** Matches `EntityRow`'s variant — `cards` hosts `card` rows, `ledger` hosts `flush` rows. */
	export type EntityListVariant = 'cards' | 'ledger';

	export interface EntityListProps {
		/** Overrides of this instance's words (the status family). */
		messages?: Partial<StatusMessages>;
		/** The accessible name of the list (“Customer list”). */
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
		 * `compact`: the amount beside the name, the status after the meta.
		 * `status-first`: the status before the first fact.
		 * `regular`: on a line of their own. A row's own `phoneLayout` wins;
		 * unset, the context's `entityRowPhoneLayout` applies, else `compact`.
		 */
		phoneLayout?: EntityRowPhoneLayout;
		/**
		 * How the rows' facts (`meta`) stand where the row is one line, from
		 * 48rem. `line`: one run with a dot between two facts. `columns`: each
		 * fact in a column the whole list shares, as wide as its widest fact,
		 * without dots; the name takes the rest. Fact n stands in column n; with
		 * `data-row-fact="<name>"` it stands in its name's, so a row without
		 * one of them shifts nothing, and with `data-row-fact-end` (a flag) at
		 * the end of the last. Where the columns do not fit beside the names, or
		 * a fact is a `w-full` line, all rows keep the line.
		 * @default "line"
		 */
		facts?: 'line' | 'columns';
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
</script>

<script lang="ts">
	import { statusMessages } from '../skeleton/messages.js';
	import { setListPhoneLayout } from './phone-layout.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { tick, untrack } from 'svelte';
	import { stuck } from '../../../actions/stuck.js';
	import { stickyLine } from '../_shared/sticky-line.js';
	// The cap where no page column gives one: --au-list-max-width.
	import '../_shared/list-measure.css';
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
		facts = 'line',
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
	setListPhoneLayout(() => phoneLayout);

	/**
	 * A list that loads again shows its placeholders in the form its rows had: a
	 * list that stood on two lines (row-fit.ts wrote it) keeps that height. Asked
	 * once, while the placeholders are built and the rows still stand: the rows
	 * take the mark with them, and an effect may run only after that.
	 */
	let ledgerEl = $state<HTMLElement>();
	const lastBand = () =>
		untrack(() => (ledgerEl?.dataset.rowBand === 'off' ? 'off' : undefined));

	/**
	 * The column header is pinned chrome while it sticks: opaque fill, its
	 * rule drops out (the 1px stays reserved, so no row moves) and the rows
	 * fade into it instead. `data-stuck` comes from the stuck action, whose
	 * edge is the line the header pins on: its own `top`, `--list-head-h`, which a
	 * sticky ListHead publishes once it has measured its bar and which changes when
	 * the bar does, plus the padding of the container it scrolls in.
	 */
	let headerEl = $state<HTMLElement>();
	let headTop = $state<number>();
	let ownBox = $state(false);
	// An effect, not onMount: a list that mounts while loading gets its header later.
	$effect(() => {
		if (!headerEl) return;
		const el = headerEl;
		const scope = el.closest('[data-testid="list-head-scope"]');
		// A box between the ListHead and this list that scrolls by itself has
		// nothing pinned over its top.
		const inOwnBox = () => {
			if (!scope) return false;
			for (let p = el.parentElement; p && p !== scope; p = p.parentElement) {
				if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) return true;
			}
			return false;
		};
		// The box is asked again each time: one that scrolls only from md up
		// comes and goes when a tablet turns. `top` is read once that is written.
		const read = async () => {
			ownBox = inOwnBox();
			await tick();
			headTop = stickyLine(el);
		};
		const frame = requestAnimationFrame(read);
		window.addEventListener('resize', read);
		// ListHead writes `--list-head-bar-h` (and the class that turns it into
		// `--list-head-h`) on its scope: read again whenever those change, after
		// the write, so the edge is never a step behind the bar.
		const mo =
			scope && typeof MutationObserver !== 'undefined' ? new MutationObserver(read) : null;
		if (scope) {
			mo?.observe(scope, { attributes: true, attributeFilter: ['style', 'class'] });
			// An app shell's measured bar is part of it and is written on the root element.
			mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
		}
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
		data-list-measure=""
		data-variant="ledger"
		data-loading=""
		data-row-band={lastBand()}
		aria-busy="true"
		class={cn(CARD_SURFACE, 'overflow-clip', className)}
	>
		<Skeleton shape="row" count={loadingRows} label={t.loadingList(label)} />
	</div>
{:else if variant === 'ledger'}
	<div
		bind:this={ledgerEl}
		data-testid={testId}
		data-slot="entity-list"
		data-list-measure=""
		data-variant="ledger"
		data-row-facts={facts === 'columns' ? 'columns' : undefined}
		class={cn(CARD_SURFACE, 'overflow-clip', header && '@container', className)}
	>
		{#if header}
			<div
				bind:this={headerEl}
				use:stuck={{ offset: headTop }}
				style:--list-head-h={ownBox ? '0px' : undefined}
				data-slot="entity-list-header"
				class="sticky top-(--list-head-h,0px) z-10 @container border-b border-hairline chrome-pinned pinned-fade-below [--_pinned-border:1px] px-(--card-pad) py-2 text-meta font-medium text-ink-500 data-stuck:border-transparent has-[>[data-row-head]]:px-0"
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
		data-list-measure=""
		data-variant="cards"
		data-row-facts={facts === 'columns' ? 'columns' : undefined}
		class={cn('flex flex-col gap-2', className)}
		role="list"
		aria-label={label}
	>
		{@render children?.()}
	</div>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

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
