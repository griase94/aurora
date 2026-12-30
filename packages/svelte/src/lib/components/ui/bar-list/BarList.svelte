<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Accessors, ItemState, Option, OptionKey } from "../../../engines/collection/index.js";
	import type { Tone } from "../../../styles/tone.js";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { BarListRuler } from "./bar-list-looks.js";

	/** The bars' height: `sm` 4, `md` 8, `lg` 12 px. */
	export type BarListSize = "sm" | "md" | "lg";

	/** What an `amount` snippet gets beside the item. */
	export interface BarListItemState extends ItemState {
		/** The amount, formatted, with the true minus. */
		value: string;
		/** The bar's colour, as a CSS value. */
		fill: string;
	}

	/** The row under the list: a figure the amounts lead to. */
	export interface BarListResult {
		label: string;
		/** In the unit of the amounts; it has no bar and does not move the ruler. */
		value: number;
	}

	export type BarListProps<T, K extends string = OptionKey<T>> = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">
	> &
		// `getKey` and `getLabel` are required unless the items are `Option`s.
		Accessors<T, K> & {
			/** What is compared, in the order of the rows. */
			items: readonly T[];
			/** An item's identity; default `item.value`. */
			getKey?: (item: T) => K;
			/** An item's name; default `item.label`. */
			getLabel?: (item: T) => string;
			/** An item's amount, in the unit `format` reads; it may be below zero. One that is no number (`NaN`) is a missing figure: a dash and an empty bar. */
			getValue: (item: T) => number;
			/** Quiet words after the amount, such as a share or a count. */
			getDetail?: (item: T) => string | undefined;
			/** How an item stands: its bar takes the tone's mark. For a state only, never for the sign of the amount. */
			getTone?: (item: T) => Tone | undefined;
			/** An item's own colour, as a CSS value, for an identity that has one everywhere. It wins over `getTone`. */
			getFill?: (item: T) => string | undefined;
			/** The lower end of the ruler, so that several lists share one. Default: the smallest amount, or 0. A smaller amount extends it. */
			min?: number;
			/** The upper end of the ruler, so that several lists share one. Default: the largest amount, or 0. A larger amount extends it. */
			max?: number;
			/** Writes an amount and the result; the hyphen of a negative number becomes a true minus. The layout makes room for this text, also beside an `amount` snippet. Default: the number format of the Aurora context's locale. */
			format?: (n: number) => string;
			/** A last row under a line, without a bar: the difference, or a total. It is never worked out here. */
			result?: BarListResult;
			/** The bars' height: `sm` 4, `md` (default) 8, `lg` 12 px. */
			size?: BarListSize;
			/** The figures are not there yet: skeleton rows, laid out for figures of a usual length, or for the last ones where `items` still has them. */
			loading?: boolean;
			/** Renders the amount of a row, such as a `Money`; the formatted amount when absent. Give a `format` that writes about as much, because room is made for its text. Not called for a missing figure, nor for the `result`. */
			amount?: Snippet<[T, BarListItemState]>;
			/**
			 * Overrides {@link BAR_LIST_RULER} (the specimens show every option).
			 * @studio
			 * @internal
			 */
			ruler?: BarListRuler;
		} & (
			| {
					/** The visible label; it names the list. Without one, give `aria-label` or `aria-labelledby`. */
					label: string;
					"aria-label"?: undefined;
					"aria-labelledby"?: undefined;
			  }
			| ({
					/** No visible label: `aria-label` or `aria-labelledby` names the list. */
					label?: undefined;
			  } & Named)
		);
</script>

<script lang="ts" generics="T, K extends string = OptionKey<T>">
	/**
	 * @component
	 * BarList: a few amounts of one kind on one ruler, above and below zero.
	 * Equal lengths mean equal amounts in every row. The words carry the answer,
	 * the bars make it quick; the minus and the side of zero say the sign, never
	 * a colour.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { HYPHENATE } from "../_shared/hyphenate.js";
	import { toneVar } from "../_shared/tone.js";
	import { Skeleton } from "../skeleton/index.js";
	import { statusMessages } from "../skeleton/messages.js";
	import { BAR_LIST_RULER } from "./bar-list-looks.js";
	import { roomFor, rulerOf, settled, signed, widthOf } from "./bar-list-math.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		items,
		getKey = (it: T) => (it as Option<K>).value,
		getLabel = (it: T) => (it as Option).label,
		getValue,
		getDetail,
		getTone,
		getFill,
		min,
		max,
		format,
		result,
		size = "md",
		loading = false,
		amount,
		ruler = BAR_LIST_RULER,
		...rest
	}: BarListProps<T, K> = $props();

	/** Heard between an amount and its detail. */
	const PAUSE = ", ";
	/** Names of unequal length: equal ones read as a second column of bars. */
	const NAME_BONES = ["w-28", "w-20", "w-24"];

	const uid = $props.id();
	const labelId = `${uid}-label`;
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const status = useMessages(statusMessages);

	const numbers = $derived(new Intl.NumberFormat(aurora.locale));
	const write = $derived(format ?? ((n: number) => numbers.format(n)));
	const show = (n: number) => (Number.isFinite(n) ? signed(n, write) : "\u2013");

	const scale = $derived(rulerOf(items.map((it) => settled(getValue(it), write)), min, max));
	const rows = $derived(
		items.map((it, index) => {
			const value = settled(getValue(it), write);
			const tone = getTone?.(it);
			return {
				item: it,
				index,
				key: getKey(it),
				label: getLabel(it),
				value,
				missing: !Number.isFinite(value),
				length: scale.lengthOf(value),
				text: show(value),
				detail: getDetail?.(it),
				fill: getFill?.(it) || (tone ? toneVar(tone, "dot") : "var(--au-ink-2)"),
			};
		}),
	);

	/** While loading there may be the last figures to go by; else usual ones: "\u2212\u20ac1,240.50", "14 bookings". */
	const guess = $derived(loading && !rows.some((r) => !r.missing));
	const hasDetail = $derived(guess ? !!getDetail : rows.some((r) => r.detail));
	/** The longest amount, in digits. */
	const chars = $derived(
		guess ? 10 : Math.max(1, result ? widthOf(show(result.value)) : 0, ...rows.map((r) => widthOf(r.text))),
	);
	const detailChars = $derived(
		!hasDetail ? 0 : guess ? 11 : Math.max(...rows.map((r) => widthOf(r.detail ?? ""))),
	);

	const stateOf = (r: (typeof rows)[number]): BarListItemState => ({
		selected: false,
		disabled: false,
		highlighted: false,
		index: r.index,
		value: r.text,
		fill: r.fill,
	});
</script>

{#snippet figure(value: number)}
	{#if Number.isFinite(value)}{show(value)}{:else}<span class="sr-only">{common.noValue}</span><span aria-hidden="true"
			>{show(value)}</span
		>{/if}
{/snippet}

<div
	bind:this={ref}
	data-slot="bar-list"
	data-size={size}
	aria-busy={loading ? "true" : undefined}
	class={cn("bar-list", className)}
	{...rest}
>
	{#if label}
		<span id={labelId} data-slot="bar-list-label" class="{HYPHENATE} label text-body font-medium [overflow-wrap:anywhere]">{label}</span>
	{/if}
	<div
		class="sheet"
		data-ruler={ruler}
		data-sides={loading ? "above" : scale.sides}
		data-room={roomFor(chars, detailChars)}
		data-detail={hasDetail ? "" : undefined}
		style:--_zero={scale.zero}
		style:--_chars={chars}
	>
		{#if loading}
			<div class="rows">
				{#each Array.from({ length: items.length || 3 }, (_, i) => i) as i (i)}
					{@const name = label ?? ariaLabel}
					<div class="row text-body">
						<div class="name"><Skeleton label={i > 0 ? null : name ? status.loadingList(name) : status.loading} class={cn("max-w-full", NAME_BONES[i % NAME_BONES.length])} /></div>
						<div class="bar" aria-hidden="true"><div class="track"></div></div>
						<div class="figures">
							<div class="bone-amount ms-auto"><Skeleton label={null} class="w-14" /></div>
							{#if hasDetail}<div class="bone-detail"><Skeleton label={null} lineRole="meta" class="w-8" /></div>{/if}
						</div>
					</div>
				{/each}
			</div>
		{:else if rows.length}
			<!-- The role is written out: Safari drops it from a list without bullets. -->
			<ul
				data-slot="bar-list-rows"
				role="list"
				aria-label={label ? undefined : ariaLabel}
				aria-labelledby={label ? labelId : ariaLabelledby}
				class="rows"
			>
				{#each rows as r (r.key)}
					<li
						data-slot="bar-list-item"
						data-empty={r.missing || r.value === 0 ? "" : undefined}
						class="row text-body"
						style:--_length={r.length}
						style:--_fill={r.fill}
					>
						<span data-slot="bar-list-name" class="{HYPHENATE} name [overflow-wrap:anywhere]">{r.label}</span>
						<span data-slot="bar-list-bar" class="bar" aria-hidden="true"
							><span data-slot="bar-list-track" class="track"
								><span class="scale"
									>{#if r.length > 0}<span
											data-slot="bar-list-fill"
											data-side={r.value < 0 ? "below" : "above"}
											class="fill"
										></span>{/if}</span
								></span
							>{#if ruler === "line" || (scale.sides !== "above" && !r.missing)}<span data-slot="bar-list-zero" class="zero"></span>{/if}</span
						>
						<!-- <bdi>: the minus stays before its number in a text of the other direction. It has a
						     direction of its own, so the box around it aligns the text. -->
						<span class="figures"
							><span data-slot="bar-list-value" class="amount"
								><bdi>{#if amount && !r.missing}{@render amount(r.item, stateOf(r))}{:else}{@render figure(r.value)}{/if}</bdi></span
							>{#if r.detail}<span data-slot="bar-list-detail" class="detail text-meta"
									><span class="sr-only">{PAUSE}</span><bdi>{r.detail}</bdi></span
								>{/if}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
		{#if result}
			<!-- Outside the list, which counts what is compared and nothing else. A skeleton is a block, which no paragraph holds. -->
			<svelte:element this={loading ? "div" : "p"} data-slot="bar-list-result" class="result text-body">
				<span class="{HYPHENATE} result-label font-medium [overflow-wrap:anywhere]">{result.label}</span>
				{#if loading}
					<div class="bone-amount ms-auto"><Skeleton label={null} class="w-14" /></div>
				{:else}
					<span data-slot="bar-list-result-value" class="amount"><bdi>{@render figure(result.value)}</bdi></span>
				{/if}
			</svelte:element>
		{/if}
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.bar-list {
			--_h: 0.5rem;
			/* The least length of a bar: the smallest amount is still seen. */
			--_least: 3px;
			/* The least height of one too short to be true. */
			--_dot: 3px;
			container: bar-list / inline-size;
			/* The container has no width of its own to give a parent that fits its content. */
			contain-intrinsic-inline-size: 20rem;
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
			box-sizing: border-box;
			inline-size: 100%;
			max-inline-size: var(--au-bar-list-width, 40rem);
			min-inline-size: 0;
		}
		.bar-list[data-size="sm"] {
			--_h: 0.25rem;
			/* Too flat to get lower: a dot would look like a chipped bar. */
			--_dot: var(--_h);
		}
		.bar-list[data-size="lg"] {
			--_h: 0.75rem;
		}
		.label,
		.name,
		.result-label {
			min-inline-size: 0;
			color: var(--au-ink-2);
		}

		/* One grid for all rows and the result: bars start and end on the same two
		   lines, and amounts end on one. At rest, in the least room, a row is a
		   name, its bar, and its figures under it. */
		.sheet {
			--_beside: minmax(6rem, 1fr) auto;
			--_line: fit-content(40%) minmax(6rem, 1fr) auto;
			--_name: 1 / -1;
			--_bar: 1 / -1;
			--_figures: flex;
			/* A detail stands at the start, on its own line too. */
			--_detail-end: auto;
			--_detail-bone: start;
			--_result: flex;
			--_result-label: auto;
			/* An amount is never cut: it steps down before it would leave the list. */
			--_amount: min(var(--text-body), 100cqi / (var(--_chars) * 0.65));
			--_gap: 0.75rem;
			/* Beside a zero near an end, room for the least bar on that side. The same
			   in every row, so the measure stays one. */
			--_lead: 0px;
			--_trail: 0px;
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: var(--_gap) 0.75rem;
		}
		.sheet[data-detail] {
			--_beside: minmax(6rem, 1fr) auto fit-content(10rem);
			--_line: fit-content(40%) minmax(6rem, 1fr) auto fit-content(10rem);
		}
		.sheet[data-sides="both"] {
			--_lead: max(0px, var(--_least) - var(--_zero) * 100%);
			--_trail: max(0px, var(--_least) - (1 - var(--_zero)) * 100%);
		}
		.rows {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			row-gap: var(--_gap);
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.row {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: baseline;
			row-gap: 0;
		}
		.name {
			grid-column: var(--_name);
		}
		/* As high as a line of text, with the track in the middle of the first one. */
		.bar {
			position: relative;
			display: block;
			grid-column: var(--_bar);
			align-self: stretch;
			box-sizing: border-box;
			min-block-size: 1lh;
			padding-block-start: calc((1lh - var(--_h)) / 2);
			/* Printers drop fills, and the bar is nothing else. */
			print-color-adjust: exact;
		}
		.track {
			position: relative;
			display: block;
			block-size: var(--_h);
			border-radius: 9999px;
			background: var(--au-bar-list-track, var(--au-chart-track));
		}
		/* Zero at the end of the track: that end is straight, as the bars are there. */
		.sheet[data-sides="below"] .track {
			border-start-end-radius: 0;
			border-end-end-radius: 0;
		}
		/* Zero at its start: the track rounds the bars' straight start. */
		.sheet[data-sides="above"] .track {
			overflow: clip;
		}
		.scale {
			position: absolute;
			inset-block: 0;
			inset-inline: var(--_lead) var(--_trail);
			container-type: inline-size;
		}
		/* Straight at zero, round at the far end. */
		.fill {
			position: absolute;
			inset-block: 0;
			margin-block: auto;
			/* Its true length is under the least one: it gets lower too, down to a dot, so
			   that it does not claim the amount of a bar that really is that short. */
			--_steep: tan(atan2(var(--_h), var(--_least)));
			block-size: clamp(min(var(--_dot), var(--_h)), var(--_length) * 100cqi * var(--_steep), var(--_h));
			inset-inline-start: calc(var(--_zero) * 100%);
			inline-size: max(var(--_least), var(--_length) * 100%);
			border-start-end-radius: 9999px;
			border-end-end-radius: 9999px;
			background: var(--_fill);
			/* The whole ruler moves at once: lengths, and the zero they start from. */
			transition: var(--dur-base) var(--ease-out);
			transition-property: inline-size, inset-inline-start, inset-inline-end;
		}
		.fill[data-side="below"] {
			inset-inline: auto calc((1 - var(--_zero)) * 100%);
			border-radius: 0;
			border-start-start-radius: 9999px;
			border-end-start-radius: 9999px;
		}
		/* Taller than the track, so it is found beside a bar and on an empty track. */
		.zero {
			position: absolute;
			inset-block-start: calc((1lh - var(--_h)) / 2 - 2px);
			inset-inline-start: clamp(
				0px,
				var(--_lead) + var(--_zero) * (100% - var(--_lead) - var(--_trail)) - 0.5px,
				100% - 1px
			);
			inline-size: 1px;
			block-size: calc(var(--_h) + 4px);
			background: var(--au-ink-3);
			transition: inset-inline-start var(--dur-base) var(--ease-out);
		}
		.sheet[data-ruler="line"] .track {
			overflow: visible;
			border-radius: 0;
			background: none;
		}
		.sheet[data-ruler="line"] .zero {
			inset-block: 0;
			block-size: auto;
		}
		/* The amount at the end, where all of them end; the detail at the start, or
		   under it where both do not fit. */
		.figures {
			display: var(--_figures);
			grid-column: 1 / -1;
			flex-flow: row-reverse wrap;
			align-items: baseline;
			justify-content: space-between;
			gap: 0 0.75rem;
		}
		.amount,
		.detail {
			position: relative;
			font-variant-numeric: tabular-nums;
			text-align: end;
		}
		.amount {
			font-size: var(--_amount);
			font-weight: 600;
			white-space: nowrap;
			color: var(--au-ink-1);
		}
		.detail {
			min-inline-size: 0;
			margin-inline-end: var(--_detail-end);
			overflow-wrap: break-word;
			color: var(--au-ink-3);
		}
		/* Zero, or no figure: the row is there, quietly. */
		[data-empty] > .name,
		[data-empty] .amount {
			color: var(--au-ink-3);
		}
		[data-empty] .amount {
			font-weight: 400;
		}
		.result {
			display: var(--_result);
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			flex-wrap: wrap;
			align-items: baseline;
			column-gap: 0.75rem;
			margin: 0;
			padding-block-start: var(--_gap);
			border-block-start: 1px solid var(--au-edge-rule);
		}
		/* A skeleton's bar is shorter than its box: it keeps the edge its text will have. */
		.bone-amount :global(span) {
			justify-content: end;
		}
		.bone-detail :global(span) {
			justify-content: var(--_detail-bone);
		}
		.result-label {
			grid-column: var(--_result-label);
		}
		.result > .amount {
			margin-inline-start: auto;
		}

		/* The figures move beside the bar where the longest of them leaves it its
		   least length: `data-room` names that width. */
		@container bar-list (inline-size >= 12rem) {
			.sheet[data-room="12"] {
				--_bar: auto;
				--_figures: contents;
				--_detail-end: 0px;
				--_detail-bone: end;
				--_result: grid;
				--_amount: var(--text-body);
				grid-template-columns: var(--_beside);
			}
		}
		@container bar-list (inline-size >= 14rem) {
			.sheet[data-room="14"] {
				--_bar: auto;
				--_figures: contents;
				--_detail-end: 0px;
				--_detail-bone: end;
				--_result: grid;
				--_amount: var(--text-body);
				grid-template-columns: var(--_beside);
			}
		}
		@container bar-list (inline-size >= 16rem) {
			.sheet[data-room="16"] {
				--_bar: auto;
				--_figures: contents;
				--_detail-end: 0px;
				--_detail-bone: end;
				--_result: grid;
				--_amount: var(--text-body);
				grid-template-columns: var(--_beside);
			}
		}
		@container bar-list (inline-size >= 20rem) {
			.sheet[data-room="20"] {
				--_bar: auto;
				--_figures: contents;
				--_detail-end: 0px;
				--_detail-bone: end;
				--_result: grid;
				--_amount: var(--text-body);
				grid-template-columns: var(--_beside);
			}
		}
		@container bar-list (inline-size >= 24rem) {
			.sheet[data-room="24"] {
				--_bar: auto;
				--_figures: contents;
				--_detail-end: 0px;
				--_detail-bone: end;
				--_result: grid;
				--_amount: var(--text-body);
				grid-template-columns: var(--_beside);
			}
		}
		/* Room for all of it in one line: later where the figures are long, so that
		   the bar does not get shorter in a wider list. */
		@container bar-list (inline-size >= 30rem) {
			.sheet:not([data-room="20"], [data-room="24"]) {
				--_name: auto;
				--_result-label: span 2;
				--_gap: 0.625rem;
				grid-template-columns: var(--_line);
			}
			/* Through the gap between two rows: one line for the whole list. */
			.sheet[data-ruler="line"]:not([data-room="20"], [data-room="24"]) .zero {
				inset-block: calc(var(--_gap) / -2);
			}
		}
		@container bar-list (inline-size >= 40rem) {
			.sheet:is([data-room="20"], [data-room="24"]) {
				--_name: auto;
				--_result-label: span 2;
				--_gap: 0.625rem;
				grid-template-columns: var(--_line);
			}
			/* Through the gap between two rows: one line for the whole list. */
			.sheet[data-ruler="line"]:is([data-room="20"], [data-room="24"]) .zero {
				inset-block: calc(var(--_gap) / -2);
			}
		}

		@media (prefers-contrast: more) {
			.track {
				background: var(--au-bar-list-track, var(--au-edge-rule));
			}
			.zero {
				background: var(--au-ink-1);
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.fill,
			.zero {
				transition: none;
			}
		}
		@media (forced-colors: active) {
			.track,
			.zero {
				forced-color-adjust: none;
			}
			.track {
				outline: 1px solid CanvasText;
				background: Canvas;
			}
			.sheet[data-ruler="line"] .track {
				outline: none;
			}
			.fill {
				background: Highlight;
			}
			.zero {
				background: CanvasText;
			}
		}
	}
</style>
