<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import '../_shared/list-measure.css'; // the cap, --au-list-max-width
	/**
	 * Layout axis: the strip couples to the rail.
	 *
	 * - `horizontal` — the strip sits above its content at every width.
	 * - `rail` — horizontal up to the `rail` breakpoint (2240px), then a stacked
	 *   320px supporting pane beside the list. SAME children, SAME DOM;
	 *   only this container's axis changes, which is what makes rail tiles and
	 *   strip tiles byte-identical.
	 */
	export type StatCardStripOrientation = 'horizontal' | 'rail';

	/**
	 * `card` — N framed cards at every width.
	 * `compact` — ONE card whose cells are divided by inset hairlines BELOW md,
	 *   and the framed cards again from md. Four framed cards
	 *   cost 168px on a 375px screen; the same four figures cost 56 in one card.
	 *
	 * It is a breakpoint switch inside ONE DOM, not two strips behind media
	 * queries. Two would put every figure in the document twice — which the
	 * strip-grammar guard counts, a screen reader would read, and a `getByText`
	 * would resolve to two elements. What changes is the container's layout and
	 * the cells' skin; the cards themselves are the same nodes.
	 */
	export type StatCardStripDensity = 'card' | 'compact';

	export interface StatCardStripProps {
		children: Snippet;
		/** `horizontal` (default) lays the cards in a row that wraps; `rail` is a side column that flips to a column at very wide screens. */
		orientation?: StatCardStripOrientation;
		/** `card` (default) gives every cell its own card; `compact` shares one surface and is tighter. */
		density?: StatCardStripDensity;
		/**
		 * A 4px bar across the top of a compact strip: the same figures as a
		 * proportion. Renders inside the card, above the cells.
		 */
		meter?: Snippet;
		/**
		 * Fold the cells behind a 44px summary row (“Total −€972.40 · 3 categories
		 * ▾”). The summary is what a phone reads first; the cells are the detail
		 * behind it. The open state is deliberately NOT in the URL — it is a
		 * posture, not a view.
		 */
		collapsible?: boolean;
		/** The one-line summary a phone shows while the strip is folded. */
		summary?: Snippet;
		/** Accessible name when the strip is a meaningful group. */
		label?: string;
		class?: string;
		[key: `data-${string}`]: string | undefined;
	}
</script>

<script lang="ts">
	/**
	 * StatCardStrip — the container that gives a row of StatCards its discipline:
	 * 2 columns on mobile, equal-width flex row from sm, and the
	 * rail axis at ultra-wide.
	 *
	 * Strip grammar (enforced by tests/unit/stat-card-strip-grammar.test.ts):
	 *  - the value is the NUMBER ALONE — a label inside it ("0 versandt") is
	 *    what made the original strip unreadable as a column of figures;
	 *  - sub-lines are all-or-none within one strip;
	 *  - money in one strip shares ONE decimal discipline;
	 *  - a dot only where it encodes an identity, hung in the card's
	 *    padding, so every label starts on the x of its own value;
	 *  - the figures of one strip share one size: a tile that spans the last
	 *    row sizes its figure from one column's width, not its own.
	 *
	 * Mixing FORMAT classes is explicitly fine and ratified — the Spenden strip
	 * is money + count + ratio by design. What must not drift is how a number is
	 * written, not which kind of number it is.
	 */
	let {
		children,
		orientation = 'horizontal',
		density = 'card',
		meter,
		collapsible = false,
		summary,
		label,
		class: className,
		...rest
	}: StatCardStripProps = $props();

	let open = $state(false);
	const panelId = $props.id();

	/**
	 * The two-column grid's FILL RULE. An odd number of tiles used to end
	 * the strip with one tile beside half an empty row — three on Spenden and on
	 * the Projekt-Portfolio, five on the Projekt-Cockpit.
	 *
	 * The rule is the geometry, not a count the caller passes: a last child that
	 * is ALSO at an odd position is by definition alone in its row, so it takes
	 * the row. Even counts never match and pay nothing; a strip that gains or
	 * loses a tile keeps filling without anyone editing a prop.
	 *
	 * `max-md:` because from md the container is a flex row, where `col-span`
	 * means nothing and the wrap already balances (a 5-up degrades to 4+1). The spanning tile grows WIDER, never taller — no second anatomy.
	 */
	const FILL_ODD =
		'max-md:[&>*:nth-child(odd):last-child]:col-span-2 ' +
		// The spanning tile is two columns plus a gap wide. Its figure is sized
		// from ONE column's content width (text-figure-fit's basis), so it
		// matches the figures beside it instead of growing to 40px.
		'max-md:[&>*:nth-child(odd):last-child]:[--figure-fit-basis:calc((100cqi-0.75rem)/2-var(--card-pad))]';

	// Two columns on mobile; from md an equal-width row that wraps once the
	// cards would fall below a readable 160px, so a 5-up strip degrades to 4+1
	// instead of five slivers. `rail` additionally flips to a column at 2240px.
	const BASE = `grid grid-cols-2 gap-3 ${FILL_ODD} md:flex md:flex-wrap [&>*]:md:min-w-40 [&>*]:md:flex-1`;

	const AXIS: Record<StatCardStripOrientation, string> = {
		horizontal: BASE,
		rail: `${BASE} rail:flex-col rail:[&>*]:flex-none`
	};

	/**
	 * Below md: ONE card with inset hairlines, not N cards with gaps. The
	 * dividers are `divide-x`/`divide-y` on the grid rather than borders on the
	 * cells — a border per cell doubles up between neighbours and draws the
	 * outer edge twice over the card's own. Two columns, because three 56px
	 * cells on a 375px screen leave each label 104px and „Wirtsch.
	 * Geschäftsbetrieb" wants three lines in that.
	 *
	 * From md the same children become the flex row of `BASE` again: the
	 * dividers go to zero, the gap comes back, and every card gets its frame
	 * from `StatCard`'s own `card` surface.
	 */
	const COMPACT_CELLS =
		`grid grid-cols-2 divide-x divide-y divide-hairline ${FILL_ODD} ` +
		'md:flex md:flex-wrap md:gap-3 md:divide-x-0 md:divide-y-0 md:[&>*]:min-w-40 md:[&>*]:flex-1';
</script>

{#if density === 'compact'}
	<div
		data-slot="stat-card-strip" data-list-measure=""
		data-testid="kpi-strip-compact"
		data-orientation={orientation}
		data-density="compact"
		aria-label={label}
		role={label ? 'group' : undefined}
		class={[
			'max-md:overflow-clip max-md:rounded-surface max-md:bg-card max-md:shadow-elev-1',
			className
		]}
		{...rest}
	>
		<!-- Above the summary, with a hairline of its own — the plate's
		     `.lkm-meter` (`listenkopf-v2-mobile.html:482`). The meter itself
		     decides its inset: full-bleed runs the first segment into the card's
		     corner radius, where a 4px sphere disappears. -->
		{#if meter}<div class="md:hidden pt-2">{@render meter()}</div>{/if}

		{#if collapsible}
			<button
				type="button"
				data-testid="kpi-strip-summary"
				aria-expanded={open}
				aria-controls={panelId}
				onclick={() => (open = !open)}
				class="md:hidden flex min-h-11 w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-ink-700 focus-visible:focus-ring-inset"
			>
				<!-- The slot is a flex row, not a truncating span: a summary that
				     wants a right-hand fact („3 Sphären") has to be able to place
				     one. The row is at least 44px, not exactly: at 200% text the
				     snippet wraps its right-hand fact under the sum instead of
				     truncating the sum to „Sum…". -->
				<span class="flex min-w-0 flex-1 items-center gap-1">
					{#if summary}{@render summary()}{/if}
				</span>
				<svg
					class={['size-4 shrink-0 text-ink-500 transition-transform', open && 'rotate-180']}
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="m6 9 6 6 6-6" />
				</svg>
			</button>
		{/if}

		<!--
			The fold is a grid-rows transition, and `md:grid-rows-[1fr]` is what
			keeps a strip that is closed on a phone fully open on a desktop: the
			summary button that would reopen it is not rendered there.

			`max-md:invisible` WHILE FOLDED. The cells are
			`StatCard`s with an `href`, and a `grid-rows-[0fr]` + `overflow-clip`
			fold hides them without taking them out of the tab order: Tab walked
			three to four stops through invisible links at 0px height on every
			page with a strip. `aria-expanded="false"` has to mean the content is
			not there yet (WCAG 2.4.3 / 2.4.7).

			`visibility` rather than `inert`, and that is the whole care here.
			`inert` is an attribute, so it cannot carry a breakpoint — and `open`
			is state, not a width. From md the fold is opened by CSS while `open`
			is still false, so `inert={!open}` would have made every desktop KPI
			card unfocusable on a page nobody had clicked. `max-md:invisible` is
			scoped to the width where the fold is real, and `visibility: hidden`
			takes descendants out of focus, the pointer and the accessibility
			tree exactly like `inert` does.

			It is IN the transition list so it flips at the END of the close and
			at the START of the open — the content does not blink away before the
			box has finished shutting.
		-->
		<div
			id={panelId}
			class={[
				'grid transition-[grid-template-rows,visibility] duration-(--dur-base) ease-(--ease-out) motion-reduce:transition-none md:visible md:grid-rows-[1fr]',
				open || !collapsible ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] max-md:invisible'
			]}
		>
			<div class="kpi-cq min-h-0 overflow-clip md:overflow-visible">
				<div
					data-testid="kpi-strip-cells"
					class={['kpi-cells', COMPACT_CELLS, collapsible && 'max-md:border-t max-md:border-hairline']}
				>
					{@render children()}
				</div>
			</div>
		</div>
	</div>
{:else}
	<!-- The size container the one-column rule below asks; it holds no
	     style of its own. It is the outer element, so a caller's `class`
	     (placement: col-span, self-*, order-*) lands here; the attributes
	     stay on the strip itself. -->
	<div data-list-measure="" class={['kpi-cq w-full min-w-0', className]}>
		<div
			data-slot="stat-card-strip"
			data-orientation={orientation}
			data-density="card"
			aria-label={label}
			role={label ? 'group' : undefined}
			class={['kpi-cells', AXIS[orientation]]}
			{...rest}
		>
			{@render children()}
		</div>
	</div>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.kpi-cq {
			container: kpis / inline-size;
		}
		/* Below md, two tiles side by side need about 17rem: at 150 % text and
		   up on a phone (or 125 % on a 320 screen) two columns left „1.242,00 €"
		   running into its neighbour in the compact cells and an 11px figure
		   under a larger caption in the cards. One column then:
		   every tile full width, the odd last tile no longer spans, its figure
		   sized from its own width, and the compact dividers horizontal only. */
		@media (max-width: 47.99rem) {
			@container kpis (max-width: 17rem) {
				.kpi-cells {
					grid-template-columns: minmax(0, 1fr);
				}
				.kpi-cells > :global(*) {
					grid-column: 1 / -1;
					--figure-fit-basis: 100cqi;
				}
				.kpi-cells[data-testid='kpi-strip-cells'] > :global(*) {
					border-inline-width: 0;
				}
			}
		}
	}
</style>
