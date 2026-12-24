<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Accessors, ItemState, Option, OptionKey } from "../../../engines/collection/index.js";
	import type { Tone } from "../../../styles/tone.js";
	import type { WithElementRef } from "../../../utils.js";
	import type { MeterMessages } from "./messages.js";
	import type { MeterSize } from "./Meter.svelte";

	/** `inline`: the parts in a wrapping line. `list`: a row per part, with its share. */
	export type StackedMeterLegend = "inline" | "list" | "none";

	/** What a `readout` function gets. */
	export interface StackedMeterState {
		/** The sum of the parts. */
		total: number;
		/** The whole the bar measures: `max`, or the sum where that is larger. */
		max: number;
		/** `total / max`; 0 where there is nothing. */
		share: number;
		format: (n: number) => string;
	}

	/** What an `item` snippet gets beside the part. */
	export interface StackedMeterItemState extends ItemState {
		/** The part's value, formatted. */
		value: string;
		/** The part's share of the bar, formatted; the shares add up to 100 % unless a part is under 1 %. */
		share: string;
		/** The part's colour in the bar, as a CSS value. */
		fill: string;
	}

	export type StackedMeterProps<T, K extends string = OptionKey<T>> = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">
	> &
		// `getKey` and `getLabel` are required unless the parts are `Option`s.
		Accessors<T, K> & {
		/** The visible label; it names the bar and the legend. */
		label: string;
		/** The parts, in the order of the bar and the legend. */
		items: readonly T[];
		/** A part's identity; default `item.value`. */
		getKey?: (item: T) => K;
		/** A part's name in the legend; default `item.label`. */
		getLabel?: (item: T) => string;
		/** How much a part is, in the unit `format` reads. One of 0 stays in the legend and leaves the bar; one below 0 or no number counts as 0, in the total too. */
		getValue: (item: T) => number;
		/** How a part stands: it takes the tone's mark. For a state only. */
		getTone?: (item: T) => Tone | undefined;
		/** A part's own colour, as a CSS value, for an identity that has one everywhere. It wins over `getTone`. */
		getFill?: (item: T) => string | undefined;
		/** A whole larger than the sum: the bar keeps the rest free, and the readout names both. */
		max?: number;
		/** Writes a number. Default: the number format of the Aurora context's locale. */
		format?: (n: number) => string;
		/** What stands beside the label: `total` (default), `none`, or a function that returns the words. */
		readout?: "total" | "none" | ((state: StackedMeterState) => string);
		/** The parts in words: `inline` (default), `list` or `none`, where the bar itself is an image with them as its name. */
		legend?: StackedMeterLegend;
		/** `line` (default), or `figure`: the total as the large figure of a card. */
		layout?: "line" | "figure";
		/** The bar's height: `sm` 4, `md` 8, `lg` 12 px. Default `md`, in the `figure` layout `lg`. */
		size?: MeterSize;
		/** The figures are not there yet: a skeleton in their place, at their height. */
		loading?: boolean;
		/** Overrides the component's own words. */
		messages?: Partial<MeterMessages>;
		/** Renders one entry of the legend; swatch, label and value when absent. */
		item?: Snippet<[T, StackedMeterItemState]>;
	};
</script>

<script lang="ts" generics="T, K extends string = OptionKey<T>">
	/**
	 * @component
	 * StackedMeter: how one whole splits into parts, with the parts in words
	 * beside the bar. Parts without a colour of their own take steps of ink,
	 * the strongest first, up to four of them clearly apart; a gap parts any two, so the order and the legend tell
	 * them apart without the colour.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { LONG_WORDS } from "../_shared/long-words.js";
	import { toneVar } from "../_shared/tone.js";
	import { Skeleton } from "../skeleton/index.js";
	import { statusMessages } from "../skeleton/messages.js";
	import { meterMessages } from "./messages.js";
	import MeterHead from "./MeterHead.svelte";
	import { drawable, inkStep, roundShares, snap } from "./meter-math.js";
	import { allFigure, around, decimalOf } from "./readout.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		items,
		getKey = (it: T) => (it as Option<K>).value,
		getLabel = (it: T) => (it as Option).label,
		getValue,
		getTone,
		getFill,
		max,
		format,
		readout = "total",
		legend = "inline",
		layout = "line",
		size,
		loading = false,
		messages,
		item: entry,
		...rest
	}: StackedMeterProps<T, K> = $props();

	const uid = $props.id();
	const labelId = `${uid}-label`;
	const aurora = useAurora();
	const t = useMessages(meterMessages, () => messages);
	const status = useMessages(statusMessages);

	const numbers = $derived(new Intl.NumberFormat(aurora.locale));
	const percents = $derived(new Intl.NumberFormat(aurora.locale, { style: "percent", maximumFractionDigits: 0 }));
	const show = $derived(format ?? ((n: number) => numbers.format(n)));

	/** One rule for the total, the bar and the shares: what cannot be drawn counts as 0. */
	const amountOf = (it: T) => drawable(getValue(it));
	const sum = $derived(items.reduce((all, it) => all + amountOf(it), 0));
	const total = $derived(max === undefined ? sum : snap(sum, max));
	const whole = $derived(max !== undefined && Number.isFinite(max) ? Math.max(max, total) : total);
	const free = $derived(whole - total);

	const parts = $derived.by(() => {
		const shares = roundShares([...items.map(amountOf), free]);
		const own = items.map((it) => {
			const tone = getTone?.(it);
			return getFill?.(it) ?? (tone ? toneVar(tone, "dot") : undefined);
		});
		// A part of 0 keeps its step, so no colour moves when its value does.
		const steps = own.filter((fill) => !fill).length;
		let step = 0;
		return items.map((it, index) => {
			const amount = amountOf(it);
			const share = shares[index]!;
			const little = amount > 0 && share === 0;
			const one = percents.format(0.01);
			return {
				item: it,
				index,
				key: getKey(it),
				label: getLabel(it),
				amount,
				value: show(amount),
				share: little ? t.underPercent({ percent: one }) : percents.format(share / 100),
				spokenShare: little ? t.underPercentSpoken({ percent: one }) : percents.format(share / 100),
				fill:
					own[index] ||
					`color-mix(in oklab, var(--au-ink-2) ${inkStep(step++, steps)}%, var(--au-surface-raised))`,
			};
		});
	});

	const words = $derived.by(() => {
		if (readout === "none") return undefined;
		if (typeof readout === "function")
			return allFigure(readout({ total, max: whole, share: whole > 0 ? total / whole : 0, format: show }));
		// With room left, the bar shows a share of something: the words name it.
		return free > 0
			? around(show(total), (figure) => t.amountOf({ value: figure, max: show(whole) }))
			: allFigure(show(total));
	});

	const summary = $derived(
		t.stackedSummary({
			label,
			parts: parts.map((p) => t.stackedPart({ label: p.label, value: p.value, share: p.spokenShare })),
		}),
	);

	/** A flex item grows by its share; under 1 in all they would not fill the bar. */
	const grow = (amount: number) => (whole > 0 ? (amount / whole) * 1000 : 0);

	const stateOf = (p: (typeof parts)[number]): StackedMeterItemState => ({
		selected: false,
		disabled: false,
		highlighted: false,
		index: p.index,
		value: p.value,
		share: p.share,
		fill: p.fill,
	});
</script>

<div
	bind:this={ref}
	data-slot="stacked-meter"
	data-layout={layout}
	data-size={size ?? (layout === "figure" ? "lg" : "md")}
	aria-busy={loading ? "true" : undefined}
	class={cn("stacked-meter", className)}
	{...rest}
>
	<MeterHead
		{labelId}
		{label}
		{layout}
		parts={words}
		decimal={decimalOf(aurora.locale)}
		loadingLabel={loading ? status.loadingValue(label) : undefined}
	/>
	<div
		data-slot="stacked-meter-bar"
		class="bar"
		role={!loading && legend === "none" ? "img" : undefined}
		aria-label={!loading && legend === "none" ? summary : undefined}
		aria-hidden={loading || legend !== "none" ? "true" : undefined}
	>
		{#if !loading}
			{#each parts as p (p.key)}
				{#if p.amount > 0}
					<div data-slot="stacked-meter-part" class="part" style:--_grow={grow(p.amount)} style:--_fill={p.fill}></div>
				{/if}
			{/each}
		{/if}
		{#if loading || !(whole > 0) || free > 0}
			<div data-slot="stacked-meter-rest" class="part rest" style:--_grow={loading || !(whole > 0) ? 1 : grow(free)}></div>
		{/if}
	</div>
	{#if legend !== "none"}
		{#if loading}
			<div class={legend === "list" ? "rows" : undefined}>
				{#each Array.from({ length: legend === "list" ? items.length || 3 : 1 }, (_, i) => i) as i (i)}
					<div class={legend === "list" ? "row" : undefined}><Skeleton label={null} class="w-full" /></div>
				{/each}
			</div>
		{:else if parts.length}
			<!-- The role is written out: Safari drops it from a list without bullets. -->
			<ul data-slot="stacked-meter-legend" data-legend={legend} role="list" aria-labelledby={labelId} class={legend === "list" ? "rows" : "flow"}>
				{#each parts as p (p.key)}
					<li
						data-slot="stacked-meter-item"
						data-empty={p.amount > 0 ? undefined : ""}
						data-custom={entry ? "" : undefined}
						class={["text-body", legend === "list" ? "row" : "chip"]}
						style:--_fill={p.fill}
					>
						{#if entry}
							{@render entry(p.item, stateOf(p))}
						{:else}
							<!-- The figures wrap inside the words, so they never stand under the swatch. -->
							<span data-slot="stacked-meter-swatch" class="swatch" aria-hidden="true"></span><span class="words"
								><span class="{LONG_WORDS} name [overflow-wrap:anywhere]">{p.label}</span>
								<span class="figures"
									><bdi data-slot="stacked-meter-value" class="value">{p.value}</bdi>
									{#if legend === "list"}
										<span data-slot="stacked-meter-share" class="share">{p.share}</span>
									{:else}
										<span class="sr-only">{p.spokenShare}</span>
									{/if}</span
								></span
							>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.stacked-meter {
			--_h: 0.5rem;
			/* The least width of a part: room for a round end and a straight one. */
			--_least: 0.375rem;
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			box-sizing: border-box;
			inline-size: 100%;
			max-inline-size: var(--au-meter-width, 40rem);
			min-inline-size: 0;
		}
		.stacked-meter[data-size="sm"] {
			--_h: 0.25rem;
		}
		.stacked-meter[data-size="lg"] {
			--_h: 0.75rem;
			--_least: 0.5rem;
		}
		.stacked-meter[data-layout="figure"] > .bar {
			margin-block-start: 0.375rem;
		}
		/* The ground shows between the parts, so the bar itself paints nothing. */
		.bar {
			display: flex;
			gap: 2px;
			overflow: clip;
			block-size: var(--_h);
			border-radius: 9999px;
			print-color-adjust: exact;
		}
		.part {
			flex: var(--_grow) 1 0;
			min-inline-size: var(--_least);
			background: var(--_fill);
			transition: flex-grow var(--dur-base) var(--ease-out);
		}
		.rest {
			background: var(--au-stacked-meter-track, var(--au-chart-track));
		}
		.flow,
		.rows {
			margin: 0;
			margin-block-start: 0.125rem;
			padding: 0;
			list-style: none;
		}
		.flow {
			display: flex;
			flex-wrap: wrap;
			gap: 0.375rem 1rem;
		}
		.chip,
		.row {
			display: flex;
			align-items: baseline;
			gap: 0.375rem;
			min-inline-size: 0;
		}
		.row {
			gap: 0.5rem;
			padding-block: 0.5rem;
		}
		.row + .row {
			border-block-start: 1px solid var(--au-edge-hairline);
		}
		/* The card's inset follows the last row. */
		.row:last-child {
			padding-block-end: 0;
		}
		.chip,
		.row {
			color: var(--au-ink-2);
		}
		/* Name and figures share a line while both fit it; then the figures take one
		   of their own. The figures of a list keep their columns either way. */
		.words {
			display: flex;
			flex: 1 1 auto;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.125rem 0.375rem;
			min-inline-size: 0;
		}
		.row > .words {
			column-gap: 1rem;
		}
		.name {
			min-inline-size: 0;
		}
		.figures {
			display: flex;
			flex: 0 1 auto;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0 0.75rem;
			min-inline-size: 0;
		}
		.row .figures {
			justify-content: flex-end;
			margin-inline-start: auto;
		}
		.swatch {
			--_s: 0.5rem;
			flex: none;
			box-sizing: border-box;
			inline-size: var(--_s);
			block-size: var(--_s);
			/* A box without text stands on the baseline: up to between the middles of the
			   capitals and of the small letters. */
			translate: 0 -0.03em;
			border-radius: min(var(--au-radius-inner), var(--_s) * 0.3);
			background: var(--_fill);
			print-color-adjust: exact;
		}
		.value,
		.share {
			font-variant-numeric: tabular-nums;
			text-align: end;
			white-space: nowrap;
		}
		.value {
			font-weight: 600;
			color: var(--au-ink-1);
		}
		.share {
			/* Room for "100 %", so the amounts end on one line. */
			min-inline-size: 2.75rem;
			color: var(--au-ink-3);
		}
		/* None of this part: it is named, quietly, and its swatch is hollow. */
		[data-empty],
		[data-empty] .value {
			font-weight: 400;
			color: var(--au-ink-3);
		}
		[data-empty] .swatch {
			border: 1.5px solid var(--_fill);
			background: none;
		}
		.row[data-custom] {
			display: block;
		}
		.chip[data-custom] {
			flex-wrap: wrap;
		}
		@media (prefers-contrast: more) {
			.rest {
				background: var(--au-stacked-meter-track, var(--au-edge-rule));
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.part {
				transition: none;
			}
		}
		@media (forced-colors: active) {
			.bar {
				outline: 1px solid CanvasText;
			}
			.part {
				forced-color-adjust: none;
				background: CanvasText;
			}
			.rest {
				background: Canvas;
			}
			.swatch {
				forced-color-adjust: none;
				background: CanvasText;
			}
			[data-empty] .swatch {
				border-color: CanvasText;
				background: none;
			}
		}
	}
</style>
