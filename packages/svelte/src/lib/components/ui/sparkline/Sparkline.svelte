<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { SparklineMessages } from "./messages.js";
	import type { SparklineBaseline } from "./spark.js";

	/** The height of the drawing: `sm` 1.5, `md` 2.5, `lg` 4 rem. */
	export type SparklineSize = "sm" | "md" | "lg";

	export type SparklineProps<T> = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">, HTMLDivElement> & {
		/** One item per step of time, oldest first and evenly spaced. */
		items: readonly T[];
		/** The item's identity. With it, the point a person rests on stays the same one when `items` change. */
		getKey?: (item: T) => string;
		/** When the item is: "March", "12 May". */
		getLabel: (item: T) => string;
		/** The item's value; `null` where there is none leaves a gap in the line. */
		getValue: (item: T) => number | null | undefined;
		/** What the line shows and over which time: "Balance, last 12 months". It is the accessible name and is not printed. */
		label: string;
		/** Prints a value. Default: a plain number in the context's locale. */
		format?: (value: number) => string;
		/** The height: `sm` 1.5, `md` (default) 2.5, `lg` 4 rem. The width is the container's. */
		size?: SparklineSize;
		/** A quiet, flat layer under the line. */
		area?: boolean;
		/** `auto` (default) fits the scale to the data with some room; `zero` starts it at zero, so heights compare as amounts. */
		baseline?: SparklineBaseline;
		/**
		 * A line above that prints one point, the last one at rest, and the pointer,
		 * a finger or the arrow keys to walk through them. Default: on, except at `sm`.
		 */
		readout?: boolean;
		/** Overrides the component's own words. */
		messages?: Partial<SparklineMessages>;
	};
</script>

<script lang="ts" generics="T">
	/**
	 * @component
	 * Sparkline: the course of one figure as a single line, without axes or a
	 * grid. It fills its container, says its first, last, lowest and highest
	 * value to a screen reader, and lets a person walk from point to point.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { sparklineMessages, type SparklineSaid } from "./messages.js";
	import { nearest, sparkOf, type SparkPoint } from "./spark.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		getKey,
		getLabel,
		getValue,
		label,
		format,
		size = "md",
		area = false,
		baseline = "auto",
		readout = size !== "sm",
		messages,
		...rest
	}: SparklineProps<T> = $props();

	const aurora = useAurora();
	const t = useMessages(sparklineMessages, () => messages);

	const spark = $derived(sparkOf(items.map(getValue), baseline));
	const numbers = $derived(new Intl.NumberFormat(aurora.locale));

	/** A point in words, with the true minus where the component prints the number itself. */
	const say = ({ index, value }: SparkPoint): SparklineSaid => ({
		label: getLabel(items[index] as T),
		value: format ? format(value) : numbers.format(value).replace("-", "\u2212"),
	});

	const summary = $derived.by(() => {
		if (!spark) return "";
		const { points, last, lowest, highest, missing, flat } = spark;
		const course =
			points.length === 1
				? t.single(say(last))
				: flat
					? t.flat({ value: say(last).value })
					: t.summary({ first: say(points[0]), last: say(last), lowest: say(lowest), highest: say(highest) });
		return missing ? `${course} ${t.missing({ count: missing, figure: numbers.format(missing) })}` : course;
	});

	/** The point a person walked to; none at rest. */
	let held = $state.raw<{ index: number; key?: string } | null>(null);
	const walked = $derived.by(() => {
		if (!held || !spark) return undefined;
		const { index, key } = held;
		const now = key !== undefined ? items.findIndex((item) => getKey?.(item) === key) : index;
		return spark.points.find((point) => point.index === now);
	});
	/** At rest the last point speaks, so the line above is never an empty one. */
	const shown = $derived(walked ?? spark?.last);
	const place = $derived(spark && shown ? spark.points.indexOf(shown) : 0);
	const printed = $derived(shown ? say(shown) : undefined);
	const walkable = $derived(readout && !!spark && spark.points.length > 1);
	let walker = $state<HTMLDivElement | null>(null);
	const holding = $derived(held !== null);

	function release() {
		held = null;
	}

	/* A lifted finger leaves its point standing, so a press anywhere else has to
	   end it: not every browser takes the focus away then. */
	$effect(() => {
		if (!holding) return;
		const outside = (e: PointerEvent) => {
			if (!(e.target instanceof Node && walker?.contains(e.target))) release();
		};
		document.addEventListener("pointerdown", outside, true);
		return () => document.removeEventListener("pointerdown", outside, true);
	});
	/* The point left with the old items: the line rests again, and stays at rest should it come back. */
	$effect(() => {
		if (holding && !walked) release();
	});

	function hold({ index }: SparkPoint) {
		held = { index, key: getKey?.(items[index] as T) };
	}

	function follow(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!spark) return;
		const box = e.currentTarget.getBoundingClientRect();
		hold(nearest(spark.points, ((e.clientX - box.left) / (box.width || 1)) * 100));
	}

	/** A finger gives the line the focus, so leaving it ends the walk as it does with a keyboard. */
	function press(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (e.pointerType === "touch") e.currentTarget.focus({ preventScroll: true });
		follow(e);
	}

	/** A finger that lifts leaves the point it found standing; a mouse that goes takes it along. */
	function leave(e: PointerEvent) {
		if (e.pointerType !== "touch") release();
	}

	/** The plot runs left to right in every language, so the arrows follow what is drawn. */
	function walk(e: KeyboardEvent) {
		if (!spark || e.altKey || e.ctrlKey || e.metaKey) return;
		const end = spark.points.length - 1;
		const steps: Record<string, number> = {
			ArrowRight: place + 1,
			ArrowUp: place + 1,
			ArrowLeft: place - 1,
			ArrowDown: place - 1,
			Home: 0,
			End: end,
		};
		const to = steps[e.key];
		if (to === undefined) return;
		e.preventDefault();
		const point = spark.points[Math.max(0, Math.min(end, to))];
		if (point) hold(point);
	}
</script>

{#snippet dot(point: SparkPoint, kind: "last" | "lone" | "walked")}
	<span
		class="sparkline-point"
		data-slot="sparkline-point"
		data-kind={kind}
		aria-hidden="true"
		style:inset-inline-start="{point.x}%"
		style:inset-block-start="{point.y}%"
	></span>
{/snippet}

<div
	bind:this={ref}
	data-slot="sparkline"
	data-size={size}
	data-readout={readout ? "" : undefined}
	class={cn("sparkline", className)}
	{...rest}
>
	{#if spark}
		{#if readout && printed}
			<!-- For the eye: the picture and the slider say the same to a screen reader. -->
			<p class="sparkline-readout" data-slot="sparkline-readout" aria-hidden="true">
				<span class="sparkline-label">{printed.label}</span>
				<bdi class="sparkline-value">{printed.value}</bdi>
			</p>
		{/if}
		<div class="sparkline-plot" data-slot="sparkline-plot" dir="ltr">
			<div class="sparkline-field">
				{#if walkable && printed}
					<!-- Before the picture: it is read first and names the chart, the picture then says the course. -->
					<div
						bind:this={walker}
						class="sparkline-walk focus-visible:focus-ring"
						data-slot="sparkline-walk"
						role="slider"
						tabindex="0"
						aria-label={label}
						aria-valuemin={1}
						aria-valuemax={spark.points.length}
						aria-valuenow={place + 1}
						aria-valuetext="{printed.label}: {printed.value}"
						onpointerdown={press}
						onpointermove={follow}
						onpointerleave={leave}
						onpointercancel={release}
						onkeydown={walk}
						onblur={release}
					></div>
				{/if}
				{#if walked}
					<span class="sparkline-cursor" data-slot="sparkline-cursor" aria-hidden="true" style:inset-inline-start="{walked.x}%"
					></span>
				{/if}
				<svg class="sparkline-drawing" role="img" aria-label={walkable ? summary : `${label}. ${summary}`} viewBox="0 0 100 100" preserveAspectRatio="none">
					{#if area && spark.area}<path class="sparkline-area" data-slot="sparkline-area" d={spark.area} />{/if}
					{#if spark.zero !== null}
						<path class="sparkline-zero" data-slot="sparkline-zero" d="M0 {spark.zero}H100" vector-effect="non-scaling-stroke" />
					{/if}
					{#if spark.line}
						<path class="sparkline-line" data-slot="sparkline-line" d={spark.line} vector-effect="non-scaling-stroke" />
					{/if}
				</svg>
				{#each spark.lone as point (point.index)}
					{#if point !== spark.last}{@render dot(point, "lone")}{/if}
				{/each}
				{@render dot(spark.last, "last")}
				{#if walked}{@render dot(walked, "walked")}{/if}
			</div>
		</div>
	{:else}
		<p class="sparkline-empty" data-slot="sparkline-empty"><span class="sr-only">{`${label}: `}</span>{t.empty}</p>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.sparkline {
			--_height: 2.5rem;
			--_ink: var(--au-ink-1);
			--_line: calc(var(--text-meta) * var(--text-meta--line-height));
			position: relative;
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			box-sizing: border-box;
			inline-size: 100%;
			min-inline-size: 0;
		}
		.sparkline[data-size="sm"] {
			--_height: 1.5rem;
		}
		.sparkline[data-size="lg"] {
			--_height: 4rem;
		}

		/* One line whether a point is walked to or not, so nothing below it moves. */
		.sparkline-readout {
			display: flex;
			align-items: baseline;
			column-gap: 0.375rem;
			block-size: var(--_line);
			margin: 0;
			color: var(--au-ink-3);
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			white-space: nowrap;
		}
		/* A long label gives way; the amount never does. */
		.sparkline-label {
			min-inline-size: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.sparkline-value {
			flex: none;
			color: var(--au-ink-1);
			font-weight: 600;
			font-variant-numeric: tabular-nums;
		}

		/* Room for the marked point at the end and at the top and bottom. The line
		   itself starts on the edge of the text above it. */
		.sparkline-plot {
			box-sizing: border-box;
			block-size: var(--au-sparkline-height, var(--_height));
			padding-block: 0.25rem;
			padding-inline-end: 0.25rem;
		}
		.sparkline-field {
			position: relative;
			block-size: 100%;
		}
		.sparkline-drawing {
			position: absolute;
			inset: 0;
			display: block;
			inline-size: 100%;
			block-size: 100%;
			overflow: visible;
			/* It lies over the slider and lets the pointer through. */
			pointer-events: none;
		}
		.sparkline-line,
		.sparkline-zero {
			fill: none;
		}
		.sparkline-line {
			stroke: var(--_ink);
			stroke-width: 1.5px;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		.sparkline-area {
			fill: var(--_ink);
			fill-opacity: 0.06;
		}
		.sparkline-zero {
			stroke: var(--au-ink-4);
			stroke-width: 1px;
			stroke-dasharray: 3 3;
			shape-rendering: crispEdges;
		}

		/* The points are boxes over the drawing: it stretches, and they stay round. */
		.sparkline-point {
			position: absolute;
			box-sizing: border-box;
			inline-size: 0.375rem;
			block-size: 0.375rem;
			border-radius: 9999px;
			background-color: var(--_ink);
			translate: -50% -50%;
			pointer-events: none;
			print-color-adjust: exact;
		}
		.sparkline-point[data-kind="lone"] {
			inline-size: 0.25rem;
			block-size: 0.25rem;
		}
		.sparkline-point[data-kind="walked"] {
			inline-size: 0.5rem;
			block-size: 0.5rem;
			outline: 2px solid var(--au-chart-halo);
		}
		.sparkline-cursor {
			position: absolute;
			inset-block: -0.25rem;
			inline-size: 1px;
			background-color: var(--au-chart-crosshair);
			translate: -50% 0;
			pointer-events: none;
		}

		/* The whole plot takes the pointer. Up and down still scrolls the page under a finger, and two fingers zoom it. */
		.sparkline-walk {
			position: absolute;
			inset-inline: 0;
			inset-block-start: 50%;
			block-size: calc(100% + 0.5rem);
			border-radius: var(--au-radius-inner);
			translate: 0 -50%;
			touch-action: pan-y pinch-zoom;
			-webkit-tap-highlight-color: transparent;
		}
		@media (any-pointer: coarse) {
			.sparkline-walk {
				min-block-size: var(--au-hit-min);
			}
		}

		/* As tall as the drawing it stands for, so nothing moves when the values arrive. */
		.sparkline-empty {
			display: flex;
			align-items: center;
			box-sizing: border-box;
			min-block-size: var(--au-sparkline-height, var(--_height));
			margin: 0;
			color: var(--au-ink-3);
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
		}
		.sparkline[data-readout] > .sparkline-empty {
			min-block-size: calc(var(--au-sparkline-height, var(--_height)) + var(--_line) + 0.25rem);
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.sparkline-plot {
				--_ink: CanvasText;
				forced-color-adjust: none;
			}
			.sparkline-zero {
				stroke: CanvasText;
			}
			.sparkline-area {
				fill: none;
			}
			.sparkline-cursor {
				background-color: CanvasText;
			}
			.sparkline-point[data-kind="walked"] {
				background-color: Highlight;
				outline-color: Canvas;
			}
			.sparkline-walk:focus-visible {
				outline-color: Highlight;
			}
		}
	}
</style>
