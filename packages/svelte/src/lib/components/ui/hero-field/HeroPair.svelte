<!--
	@component
	The row that puts a Betrag (AmountField) and its date (DateField
	`size="hero"`) side by side. Every entry form uses it, so the pair breaks
	the same way everywhere and one constant switches all of them (the owner
	decision).

	Layouts:
	- `below-md` (shipped, the default): one
	  column on every phone; side by side from md only while the row itself
	  holds a whole date in each half at the Betrag's size (28rem: below it a
	  refused „30.11.2026" with its status clipped its half at the Betrag's
	  18px, measured in 404 to 443px rows). A narrower row stacks at any
	  viewport (the 242px second panel at 1440), and a stacked half is the
	  full width of the row.
	- `fit`: side by side while each half still holds a refused date and a
	  five-digit Betrag (19rem on a phone, 20.5rem from sm), stacked below;
	  the halves then take their role steps (15px at 390).
	- `always`: side by side at every width (the older entry masks).
	  A refused date overflows its half at 320.

	ONE FIGURE SIZE: the date's figure is never sized on its
	own. The pair reads the size the Betrag's figure resolves to (its column
	step, the touch floor, the fit of a long amount) and publishes it as
	`--hero-figure-size`; a figure date (`heroAnatomy="figure"`) in the row
	takes it, and so do both placeholders („0,00", „TT.MM.JJJJ"), so an
	empty or half-filled form shows one size too. Before hydration
	both halves size by the same column rule from the same width, so they
	already agree.

	TOUCH FLOOR: on a coarse pointer the date never goes under 16px, value
	or placeholder, even when the Betrag fits a long amount smaller: iOS
	zooms the page into a focused input under 16px. Only then do the
	two sizes part; the Betrag keeps its own fit (MoneyField).

	The size lives on the inner grid, which takes only `class`: a `style`
	the caller passes to the pair lands on the outer element and can never
	write over it.

	The vertical gap of a stacked pair is the form's own (`form-rows`, a
	Fieldset), so its halves stand at the pitch of every other field; outside a
	form it is 12px. `class="gap-y-…"` names another one.
-->
<script lang="ts" module>
	export type HeroPairLayout = 'fit' | 'below-md' | 'always';

	/** The owner's decision: the one place that switches every pair. */
	export const HERO_PAIR_LAYOUT: HeroPairLayout = 'below-md';

	/** Column rule per layout; the gaps are shared (HeroPair below). */
	export const HERO_PAIR_COLUMNS: Record<HeroPairLayout, string> = {
		// two closed ranges (max-sm / sm), so the result never depends on rule order
		fit: 'grid-cols-1 max-sm:@min-[19rem]:grid-cols-2 sm:@min-[20.5rem]:grid-cols-2',
		'below-md': 'grid-cols-1 md:@min-[28rem]:grid-cols-2',
		always: 'grid-cols-2'
	};

	/** The Betrag's figure: the size every figure in the pair takes. */
	export const HERO_PAIR_BETRAG_FIGURE = '.money-field[data-size="hero"] .smart-slot';

	/**
	 * Publishes the Betrag's figure size on the pair's grid as `--hero-figure-size`
	 * (and `data-figure-size`, which switches the date onto it), and keeps it
	 * current: the row's width (a column step), the Betrag's own fit of a long
	 * amount (an inline `--money-fit` on its shell) and a late web font.
	 */
	export function shareBetragFigureSize(node: HTMLElement) {
		let last = '';
		const sync = () => {
			const figure = node.querySelector<HTMLElement>(HERO_PAIR_BETRAG_FIGURE);
			const px = figure ? getComputedStyle(figure).fontSize : '';
			if (px === last) return;
			last = px;
			if (px) {
				node.style.setProperty('--hero-figure-size', px);
				node.setAttribute('data-figure-size', '');
			} else {
				node.style.removeProperty('--hero-figure-size');
				node.removeAttribute('data-figure-size');
			}
		};
		sync();
		// Our own write lands on `node`; only changes inside the row count.
		const mo = new MutationObserver((records) => {
			if (records.some((r) => r.target !== node)) sync();
		});
		mo.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'data-size'] });
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
		ro?.observe(node);
		const shell = node.querySelector(HERO_PAIR_BETRAG_FIGURE)?.closest('.smart-shell');
		if (shell) ro?.observe(shell);
		void document.fonts?.ready.then(sync);
		return () => {
			mo.disconnect();
			ro?.disconnect();
		};
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '../../../utils.js';

	type Props = HTMLAttributes<HTMLDivElement> & {
		/** Defaults to HERO_PAIR_LAYOUT; set per call only to compare. */
		layout?: HeroPairLayout;
		children?: Snippet;
	};

	let { layout = HERO_PAIR_LAYOUT, class: className, children, ...rest }: Props = $props();
</script>

<!-- The outer element is the container the columns answer to; a grid
     cannot query its own width. -->
<div
	class="@container min-w-0 [contain-intrinsic-inline-size:17.5rem]"
	data-slot="hero-pair"
	data-layout={layout}
	{...rest}
>
	<div
		class={cn('hero-pair-grid grid items-start gap-x-2 sm:gap-x-3', HERO_PAIR_COLUMNS[layout], className)}
		{@attach shareBetragFigureSize}
	>
		{@render children?.()}
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.hero-pair-grid {
			row-gap: var(--_form-gap, 0.75rem);
		}
	}

	@layer utilities {
		/* The date figure and both placeholders take the Betrag's size (both
		   engines). The attribute only exists once the pair has read it, so
		   without script every half keeps its own column rule, which matches at
		   the same width. A composition over the figure sizes of the fields the
		   pair hosts (SmartDateField's own rule, the hero inputs' text utilities),
		   so in `utilities` with a heavier selector (packages/svelte/src/lib/styles/layers.ts). */
		[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-variant='hero'] .date-shell .smart-slot),
		[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-variant='hero'] .date-shell .smart-input::placeholder),
		[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-hero-shell] input:not([type='hidden'])),
		[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-hero-shell] input:not([type='hidden'])::placeholder),
		[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] .money-field[data-size='hero'] .smart-input::placeholder) {
			font-size: var(--hero-figure-size);
		}
		/* The touch floor: the date (value and placeholder) holds 16px, so iOS
		   never zooms into it; the Betrag's placeholder follows, so an empty pair
		   still shows one size. */
		@media (pointer: coarse) {
			[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-variant='hero'] .date-shell .smart-slot),
			[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-variant='hero'] .date-shell .smart-input::placeholder),
			[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-hero-shell] input:not([type='hidden'])),
			[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] [data-hero-shell] input:not([type='hidden'])::placeholder),
			[data-slot='hero-pair'] :global(.hero-pair-grid[data-figure-size] .money-field[data-size='hero'] .smart-input::placeholder) {
				font-size: max(1rem, var(--hero-figure-size));
			}
			/* A half too narrow for a whole date at 16 px (a pair on a card at 320):
			   the date is set smaller at rest, so its year is never cut, and a
			   finger in it brings the 16 px back. */
			@container (max-width: 8.4rem) {
				[data-slot='hero-pair']
					:global(
						.hero-pair-grid[data-figure-size] [data-variant='hero'] .date-shell:not(:has(input:focus)) .smart-slot
					),
				[data-slot='hero-pair']
					:global(
						.hero-pair-grid[data-figure-size]
							[data-hero-shell]:not(:has(input:focus))
							input:not([type='hidden'], [data-slot='smart-input'])
					) {
					font-size: 0.875rem;
				}
			}
		}
	}
</style>
