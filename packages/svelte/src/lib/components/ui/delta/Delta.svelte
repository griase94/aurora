<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { DeltaMessages } from "./messages.js";
	import type { DeltaBetter, DeltaMeasure } from "./reading.js";

	/** `plain`: words in the line. `tint`: a quiet ground, for one that stands alone. */
	export type DeltaVariant = "plain" | "tint";

	export type DeltaProps = WithElementRef<Omit<HTMLAttributes<HTMLSpanElement>, "children">, HTMLSpanElement> &
		(
			| {
					/** The figure now, in the unit `format` prints. `NaN` or an infinite figure, here or in `previous`, renders nothing. */
					value: number;
					/** The figure it is compared with, in the same unit. */
					previous: number;
					/** The change itself, where the two figures are not at hand. It has no base, so `measure` has no percentage to give. */
					change?: undefined;
			  }
			| { change: number; value?: undefined; previous?: undefined }
		) & {
			/**
			 * What the change is told in: `percent` (default), `amount` or `both`. From
			 * zero, or where a figure is negative, there is no useful percentage: the
			 * amount shows.
			 */
			measure?: DeltaMeasure;
			/** What it is compared with, a phrase that fits after "than", "as" and "vs": "last year". */
			period?: string;
			/**
			 * What stands beside the figure in place of "vs <period>", in full, for a
			 * language that needs another form there: `period="im Vorjahr"
			 * against="zum Vorjahr"`. The spoken sentence still takes `period`, so give both.
			 */
			against?: string;
			/** Which direction is the good one. Default `neither`: no judgement and no colour. */
			better?: DeltaBetter;
			/**
			 * Prints an amount; it gets the change without its sign. Pass it whenever
			 * `previous` can be 0, also with `percent`. An amount that prints as 0 does is
			 * no change. Default: a plain number in the context's locale.
			 */
			format?: (amount: number) => string;
			/** `plain` (default) stands under or beside a figure, `tint` alone on a surface. */
			variant?: DeltaVariant;
			/** The text: `sm` the meta size, `md` (default) the body size. */
			size?: "sm" | "md";
			/** Overrides the component's own words. */
			messages?: Partial<DeltaMessages>;
		};
</script>

<script lang="ts">
	/**
	 * @component
	 * Delta: how far a figure moved, and against what. The arrow and the sign
	 * give the direction; colour comes only where `better` says which direction
	 * is the good one, and the words say it as well.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { deltaMessages } from "./messages.js";
	import { judge, LEVEL_BELOW, readDelta } from "./reading.js";

	let {
		ref = $bindable(null),
		class: className,
		value,
		previous,
		change,
		measure = "percent",
		period,
		against,
		better = "neither",
		format,
		variant = "plain",
		size = "md",
		messages,
		...rest
	}: DeltaProps = $props();

	const aurora = useAurora();
	const t = useMessages(deltaMessages, () => messages);

	const numbers = $derived(new Intl.NumberFormat(aurora.locale));
	const percents = $derived(new Intl.NumberFormat(aurora.locale, { style: "percent", maximumFractionDigits: 0 }));

	const print = (n: number) => (format ? format(n) : numbers.format(n));

	/** Everything the markup shows; `null` where a figure is no number. */
	const said = $derived.by(() => {
		const reading = readDelta({ value, previous, change }, measure, print);
		if (!reading) return null;
		const { direction, exact, amount, share } = reading;
		if (direction === "level")
			return {
				direction,
				judgement: undefined,
				number: exact ? t.equal : t.same,
				aside: undefined,
				verdict: undefined,
				tail: period ? t.as({ period }) : undefined,
				spoken: t.unchanged({ period, exact }),
			};
		const judgement = judge(direction, better);
		const lead = measure === "percent" && share !== null ? percents.format(share) : print(amount);
		/* Beside a real amount a rounded "0 %" would deny it, so it stays away. */
		const rounded = measure === "both" && share !== null && share >= LEVEL_BELOW ? percents.format(share) : undefined;
		/* The true minus, as wide as the plus: two changes in a column line up. */
		const sign = direction === "down" ? "\u2212" : "+";
		return {
			direction,
			judgement,
			number: `${sign}${lead}`,
			aside: rounded && `(${sign}${rounded})`,
			verdict: judgement && t.verdict({ judgement }),
			tail: against ?? (period ? t.against({ period }) : undefined),
			spoken: (direction === "up" ? t.more : t.less)({
				figure: rounded ? `${lead} (${rounded})` : lead,
				period,
				judgement,
			}),
		};
	});
</script>

{#if said}
	<span
		bind:this={ref}
		data-slot="delta"
		data-state={said.direction}
		data-judgement={said.judgement}
		data-variant={variant}
		data-size={size}
		class={cn("delta", className)}
		{...rest}
	>
		<!-- One sentence for a screen reader: signs and arrows are read badly or not at all. -->
		<span class="sr-only">{said.spoken}</span>
		<span class="delta-figure" data-slot="delta-figure" aria-hidden="true">
			<!-- Not mirrored right to left: a chart's time runs left to right in every language, and the arrow goes with it. -->
			<svg class="delta-arrow" data-slot="delta-arrow" viewBox="4.5 4.5 15 15" fill="none" stroke="currentColor">
				{#if said.direction === "up"}<path d="M6 18 18 6" /><path d="M8.5 6H18v9.5" />
				{:else if said.direction === "down"}<path d="m6 6 12 12" /><path d="M18 8.5V18H8.5" />
				{:else}<path d="M6 12h12" />{/if}
			</svg>
			<span class="delta-number" data-slot="delta-number">
				{#if said.aside}<bdi>{said.number}</bdi> <bdi>{said.aside}</bdi>{:else}<bdi>{said.number}</bdi>{/if}{#if said.verdict}<span class="delta-verdict" data-slot="delta-verdict">{said.verdict}</span>{/if}
			</span>
		</span>
		{#if said.tail}<span class="delta-period" data-slot="delta-period" aria-hidden="true">{said.tail}</span>{/if}
	</span>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.delta {
			--_ink: var(--au-ink-2);
			--_quiet: var(--au-ink-3);
			--_size: var(--text-body);
			--_leading: var(--text-body--line-height);
			position: relative;
			display: inline-flex;
			flex-wrap: wrap;
			/* One size and one line height: from the top, the first lines share a baseline. */
			align-items: flex-start;
			column-gap: 0.375rem;
			box-sizing: border-box;
			min-inline-size: 0;
			max-inline-size: 100%;
			color: var(--_quiet);
			font-size: var(--_size);
			line-height: var(--_leading);
			text-align: start;
		}
		/* A card shares its rows with its neighbour and may be taller than its own
		   words: the figures still start on one line, and the room is at the foot. */
		:global([data-slot="stat-card"] > *) > .delta {
			align-self: flex-start;
		}
		.delta[data-size="sm"] {
			--_size: var(--text-meta);
			--_leading: var(--text-meta--line-height);
		}
		.delta[data-judgement="good"] {
			--_ink: var(--au-success-text);
		}
		/* A figure is a quantity: the figures' own red, not the critical tone. */
		.delta[data-judgement="bad"] {
			--_ink: var(--au-chart-negative-strong);
		}
		.delta[data-variant="tint"] {
			--_quiet: var(--au-neutral-on-tint);
			padding: 0.375rem 0.5rem;
			border-radius: var(--au-radius-inner);
			background-color: var(--au-neutral-tint);
		}
		.delta[data-variant="tint"][data-judgement="good"] {
			--_ink: var(--au-success-on-tint);
			background-color: var(--au-success-tint);
		}
		.delta[data-variant="tint"][data-judgement="bad"] {
			background-color: color-mix(in oklab, var(--au-chart-negative-strong) var(--au-tint-mix), var(--au-tint-ground));
		}

		.delta-figure {
			display: inline-flex;
			align-items: flex-start;
			gap: 0.3125rem;
			min-inline-size: 0;
			color: var(--_ink);
		}
		/* The box ends where the drawing does, so the arrow starts on the edge of the
		   text above and below. Centred on the first line; the stroke is 1.75px, the
		   stem of the figures beside it. */
		.delta-arrow {
			display: block;
			flex: none;
			inline-size: 0.546875rem;
			block-size: 0.546875rem;
			margin-block-start: calc((var(--_size) * var(--_leading) - 0.546875rem) / 2);
			stroke-width: 3;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.delta-number {
			min-inline-size: 0;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
		}
		.delta-verdict,
		.delta[data-state="level"] .delta-number {
			font-weight: 500;
		}
		/* An amount never breaks inside; the bracket behind it may take the next line. */
		.delta:not([data-state="level"]) .delta-number > bdi {
			white-space: nowrap;
		}
		.delta-period {
			min-inline-size: 0;
			overflow-wrap: break-word;
			/* As in _shared/hyphenate.ts: only long compounds. */
			hyphens: auto;
			hyphenate-limit-chars: 14 5 5;
			-webkit-hyphenate-limit-before: 6;
			-webkit-hyphenate-limit-after: 6;
		}
	}

	@layer aurora-states {
		/* The ground is gone in forced colours; an edge keeps the one that stands alone in one piece. */
		@media (forced-colors: active) {
			.delta[data-variant="tint"] {
				outline: 1px solid CanvasText;
			}
		}
	}
</style>
