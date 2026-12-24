<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { Tone } from "../../../styles/tone.js";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { MeterMessages } from "./messages.js";
	import type { MeterFill } from "./meter-looks.js";
	import type { MeterMeaning, MeterStatus, MeterWarnAt } from "./meter-math.js";

	/** The bar's height: `sm` 4, `md` 8, `lg` 12 px. */
	export type MeterSize = "sm" | "md" | "lg";
	/** `line`: a row. `figure`: the one large figure of a card. `bare`: the bar alone. */
	export type MeterLayout = "line" | "figure" | "bare";

	/** What a `readout` function gets. */
	export interface MeterState {
		value: number;
		max: number;
		/** `value / max`, above 1 past the whole; 0 where `max` is no whole. */
		share: number;
		state: MeterStatus;
		format: (n: number) => string;
	}

	/** `of` "18 of 24", `percent` "75%", `remaining` "6 left", or your own words. */
	export type MeterReadout = "of" | "percent" | "remaining" | ((state: MeterState) => string);

	type Base = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "role" | "aria-label" | "aria-labelledby">
	> & {
		/** How much there is, in the unit `format` reads. One that is no number (`NaN`) is a missing figure: a dash and an empty bar. */
		value: number;
		/** The whole: the goal, or the limit. */
		max: number;
		/** Writes a number. Default: the number format of the Aurora context's locale. */
		format?: (n: number) => string;
		/** What stands beside the label: `of` (default) "18 of 24", `percent`, `remaining`, or a function that returns the words. */
		readout?: MeterReadout;
		/** `goal` (default): full is good. `limit`: full is the end of what is allowed, and the bar warns before it. */
		meaning?: MeterMeaning;
		/** Where a limit starts to warn: `early` 70 %, `regular` (default) 80 %, `late` 90 %, or a share between 0 and 1. */
		warnAt?: MeterWarnAt;
		/** Writes the warning mark and the limit under the bar of a limit. Default: in the `figure` layout. */
		marks?: boolean;
		/** A quiet line under the bar. Not in the `bare` layout. */
		description?: string;
		/** Replaces the tone the state gives the fill. The words and the sign keep the state. */
		tone?: Tone;
		/** The bar's height: `sm` 4, `md` 8, `lg` 12 px. Default `md`, in the `figure` layout `lg`. */
		size?: MeterSize;
		/** The figure is not there yet: a skeleton in its place, at its height. */
		loading?: boolean;
		/** Overrides the component's own words. */
		messages?: Partial<MeterMessages>;
		/**
		 * Overrides {@link METER_FILL} (the specimens show every option).
		 * @studio
		 * @internal
		 */
		restingFill?: MeterFill;
	};

	export type MeterProps = Base &
		(
			| {
					/** `line` (default): label, readout and bar. `figure`: the readout as the large figure of a card. `bare`: the bar alone, named by `aria-label`. */
					layout?: "line" | "figure";
					/** The visible label; it names the meter. */
					label: string;
					"aria-label"?: undefined;
					"aria-labelledby"?: undefined;
			  }
			| ({
					/** The bar alone, named by `aria-label` or `aria-labelledby`. */
					layout: "bare";
					/** Not in the `bare` layout: it shows no words. */
					label?: undefined;
			  } & Named)
		);
</script>

<script lang="ts">
	/**
	 * @component
	 * Meter: how much of a whole. The words give the answer, the bar shows the
	 * proportion. A goal ends in a check. A limit warns before its end and, once
	 * passed, rescales the bar to the value, so it shows by how much. For a
	 * share that stands, never for a task that runs.
	 */
	import { cn } from "../../../utils.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { LONG_WORDS } from "../_shared/long-words.js";
	import { toneGlyph, toneIcon, toneVar } from "../_shared/tone.js";
	import { Skeleton } from "../skeleton/index.js";
	import { statusMessages } from "../skeleton/messages.js";
	import { meterMessages } from "./messages.js";
	import MeterHead from "./MeterHead.svelte";
	import { METER_FILL } from "./meter-looks.js";
	import { drawable, measure, percentOf, snap, warnShare } from "./meter-math.js";
	import { allFigure, around, decimalOf, textOf, type ReadoutParts } from "./readout.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		value,
		max,
		format,
		readout = "of",
		meaning = "goal",
		warnAt = "regular",
		marks,
		description,
		tone,
		layout = "line",
		size,
		loading = false,
		messages,
		restingFill = METER_FILL,
		...rest
	}: MeterProps = $props();

	const uid = $props.id();
	const labelId = `${uid}-label`;
	const aurora = useAurora();
	const t = useMessages(meterMessages, () => messages);
	const status = useMessages(statusMessages);
	const common = useMessages(commonMessages);

	const numbers = $derived(new Intl.NumberFormat(aurora.locale));
	const percents = $derived(new Intl.NumberFormat(aurora.locale, { style: "percent", maximumFractionDigits: 0 }));
	const show = $derived(format ?? ((n: number) => numbers.format(n)));

	const missing = $derived(!Number.isFinite(value));
	/** What the bar and the words read: `0.1 + 0.2` against `0.3` is all of it. */
	const amount = $derived(snap(value, max));
	const m = $derived(measure(amount, max, meaning, warnAt));
	const bare = $derived(layout === "bare");

	function percentWords(spoken: boolean): string {
		const { percent, little } = percentOf(amount, max);
		if (!little) return percents.format(percent / 100);
		const one = percents.format(0.01);
		return spoken ? t.underPercentSpoken({ percent: one }) : t.underPercent({ percent: one });
	}

	function words(spoken: boolean): ReadoutParts {
		if (missing) return allFigure(spoken ? common.noValue : "\u2013");
		if (typeof readout === "function")
			return allFigure(readout({ value: amount, max, share: m.share, state: m.status, format: show }));
		// Without a whole there is no share and no rest: the value itself stays true.
		if (!Number.isFinite(max)) return allFigure(show(amount));
		if (readout === "percent" && m.whole) return allFigure(percentWords(spoken));
		if (readout === "remaining")
			return amount > max
				? around(show(amount - max), (figure) => t.amountOver({ value: figure }))
				: around(show(max - amount), (figure) => t.amountLeft({ value: figure }));
		return around(show(amount), (figure) => t.amountOf({ value: figure, max: show(max) }));
	}

	const parts = $derived(words(false));
	const spokenState = $derived(
		{
			empty: "",
			partial: "",
			full: t.goalComplete,
			clear: "",
			near: t.nearLimit,
			reached: t.atLimit,
			over: t.pastLimit,
		}[m.status],
	);
	const spoken = $derived.by(() => {
		const text = textOf(words(true));
		return spokenState ? t.withState({ readout: text, state: spokenState }) : text;
	});

	const sign = $derived(
		m.status === "full"
			? { glyph: toneGlyph.success, glyphClass: "text-(--au-success-text)" }
			: m.status === "near" || m.status === "reached"
				? { glyph: toneIcon.warn, glyphClass: "text-(--au-warn-text)" }
				: m.status === "over"
					? { glyph: toneIcon.critical, glyphClass: "text-(--au-critical-text)" }
					: undefined,
	);

	/** The captions under a limit's bar; past the limit its caption stands at the cut. A state that wants a person says so with or without `marks`. */
	const captions = $derived.by(() => {
		if (bare || meaning !== "limit") return undefined;
		const scale = m.whole && (marks ?? layout === "figure");
		const state =
			m.status === "over"
				? readout === "remaining"
					? t.captionOver
					: t.amountOver({ value: show(amount - max) })
				: m.status === "reached"
					? t.captionReached
					: undefined;
		if (!scale && !state) return undefined;
		return {
			state,
			// A product of fractions is a hair off the number it stands for.
			start: state ?? t.warningFrom({ value: show(Math.round(max * warnShare(warnAt) * 1e6) / 1e6) }),
			end: scale ? t.limitAt({ value: show(max) }) : undefined,
		};
	});

	const REST: Record<MeterFill, string | undefined> = {
		ink: undefined,
		brand: "var(--au-primary-text)",
		soft: toneVar("open", "dot"),
	};

	/** What the bar tells assistive technology; over the whole the number stays at it and the text says more. */
	const top = $derived(m.whole ? max : 1);
	const now = $derived(m.whole ? Math.min(drawable(amount), max) : 0);
	/** In the bare layout the root is the bar. A bar without a figure is no meter yet. */
	const rootRole = $derived(
		!bare
			? {}
			: loading
				? { role: "img" as const }
				: {
						role: "meter" as const,
						"aria-valuemin": 0,
						"aria-valuemax": top,
						"aria-valuenow": now,
						"aria-valuetext": spoken,
					},
	);
</script>

{#snippet track()}
	<div
		data-slot="meter-track"
		data-fill={loading ? "none" : m.fill}
		data-notch={!loading && m.notch !== undefined ? "" : undefined}
		class="meter-track"
		style:--_share={m.share}
	>
		<div data-slot="meter-fill" class="meter-fill"></div>
		{#if !loading && m.status === "over" && m.whole}
			<div data-slot="meter-over" class="meter-over"></div>
		{/if}
	</div>
{/snippet}

<div
	bind:this={ref}
	data-slot="meter"
	data-layout={layout}
	data-size={size ?? (layout === "figure" ? "lg" : "md")}
	data-state={loading ? undefined : m.status}
	aria-busy={loading ? "true" : undefined}
	class={cn("meter", className)}
	{...rest}
	{...rootRole}
	style:--_notch={loading ? undefined : m.notch}
	style:--_rest={REST[restingFill]}
	style:--_tone={tone ? toneVar(tone, "dot") : undefined}
>
	{#if bare}
		{@render track()}
	{:else}
		<MeterHead
			{labelId}
			label={label ?? ""}
			layout={layout === "figure" ? "figure" : "line"}
			{parts}
			noValue={missing && !loading ? common.noValue : undefined}
			decimal={decimalOf(aurora.locale)}
			glyph={loading ? undefined : sign?.glyph}
			glyphClass={sign?.glyphClass}
			loadingLabel={loading ? status.loadingValue(label ?? "") : undefined}
		/>
		{#if loading}
			<div class="meter-bar" aria-hidden="true">{@render track()}</div>
		{:else}
			<div
				data-slot="meter-bar"
				role="meter"
				aria-labelledby={labelId}
				aria-valuemin={0}
				aria-valuemax={top}
				aria-valuenow={now}
				aria-valuetext={spoken}
				class="meter-bar"
			>
				{@render track()}
			</div>
		{/if}
		{#if loading}
			{#if meaning === "limit" && (marks ?? layout === "figure")}
				<Skeleton lineRole="meta" label={null} />
			{/if}
		{:else if captions}
			<!-- <bdi>: words of the other direction keep their own order. -->
			<div
				data-slot="meter-captions"
				data-at={m.status === "over" && m.whole ? "cut" : "ends"}
				class="meter-captions gap-x-4 text-meta tabular-nums text-ink-500"
			>
				<span
					class={cn(
						"min-w-0",
						captions.state && "font-medium",
						captions.state && (m.status === "over" ? "text-(--au-critical-text)" : "text-(--au-warn-text)"),
					)}><bdi>{captions.start}</bdi></span
				>
				{#if captions.end}<span data-slot="meter-limit" class="meter-limit"><bdi>{captions.end}</bdi></span>{/if}
			</div>
		{/if}
		{#if description}
			<p data-slot="meter-description" class="{LONG_WORDS} m-0 text-meta [overflow-wrap:anywhere] text-ink-500">{description}</p>
		{/if}
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.meter {
			--_h: 0.5rem;
			--_fill: var(--au-meter-fill, var(--_rest, var(--au-ink-2)));
			/* The cut, on the track and in the captions. Either end keeps room for a
			   whole round end, however small its part is. */
			--_at: clamp(var(--_h), calc(var(--_notch) * 100%), calc(100% - var(--_h) - 2px));
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			box-sizing: border-box;
			inline-size: 100%;
			max-inline-size: var(--au-meter-width, 40rem);
			min-inline-size: 0;
		}
		.meter[data-size="sm"] {
			--_h: 0.25rem;
		}
		.meter[data-size="lg"] {
			--_h: 0.75rem;
		}
		/* A full goal keeps the ink: it asks for nothing. These two want a person.
		   Past the limit the excess has the colour, and what was allowed rests. */
		.meter:is([data-state="near"], [data-state="reached"]) {
			--_fill: var(--au-warn-mark);
		}
		/* The bar belongs to the figure above it, with more room than to its captions. */
		.meter[data-layout="figure"] > .meter-bar {
			margin-block-start: 0.375rem;
		}
		.meter-bar,
		.meter[data-layout="bare"] {
			border-radius: 9999px;
		}
		.meter-track {
			display: flex;
			overflow: clip;
			block-size: var(--_h);
			border-radius: 9999px;
			background: var(--au-meter-track, var(--au-chart-track));
			/* Printers drop fills, and the bar is nothing else. */
			print-color-adjust: exact;
		}
		/* The mark is a cut through track and fill, so it needs no colour and
		   shows whatever ground the meter stands on. */
		.meter-track[data-notch] {
			mask-image: linear-gradient(currentColor, currentColor), linear-gradient(currentColor, currentColor);
			mask-repeat: no-repeat;
			mask-size:
				calc(var(--_at) - 1px) 100%,
				calc(100% - var(--_at) - 1px) 100%;
			mask-position:
				0 0,
				100% 0;
		}
		:global([dir="rtl"]) .meter-track[data-notch] {
			mask-position:
				100% 0,
				0 0;
		}
		.meter-fill {
			flex: none;
			inline-size: 0;
			border-radius: inherit;
			background: var(--_tone, var(--_fill));
			transition:
				inline-size var(--dur-base) var(--ease-out),
				background-color var(--dur-fast) var(--ease-out);
		}
		/* A little is still a round dot, and nearly full still leaves a gap. */
		.meter-track[data-fill="part"] > .meter-fill {
			inline-size: clamp(var(--_h), calc(var(--_share) * 100%), calc(100% - max(2px, var(--_h) * 0.375)));
		}
		.meter-track[data-fill="all"] > .meter-fill {
			inline-size: 100%;
		}
		/* Past the limit the bar measures the value: up to the cut what was
		   allowed, behind it what is too much. */
		.meter[data-state="over"] .meter-track[data-notch] > .meter-fill {
			inline-size: var(--_at);
			border-radius: 0;
		}
		.meter-over {
			flex: 1;
			min-inline-size: 0;
			background: var(--au-critical-mark);
		}
		.meter-captions {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			row-gap: 0.125rem;
		}
		/* The limit's caption starts at the cut and moves back only so far that it
		   still ends with the bar. Where that would meet the first caption it wraps
		   out of the box: how much too much comes first, and "of" names the limit. */
		.meter-captions[data-at="cut"] {
			align-items: flex-start;
			row-gap: 0;
			overflow-y: clip;
		}
		.meter-captions[data-at="cut"] > .meter-limit {
			flex: 0 0 calc(100% - var(--_at));
			block-size: 0;
			min-inline-size: max-content;
			margin-inline-start: auto;
			white-space: nowrap;
		}
		@media (prefers-contrast: more) {
			.meter-track {
				background: var(--au-meter-track, var(--au-edge-rule));
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.meter-fill {
				transition: none;
			}
		}
		@media (forced-colors: active) {
			.meter-bar,
			.meter[data-layout="bare"] {
				outline: 1px solid CanvasText;
			}
			.meter-track {
				forced-color-adjust: none;
				background: Canvas;
			}
			.meter-fill {
				background: Highlight;
			}
			.meter-over {
				background: CanvasText;
			}
		}
	}
</style>
