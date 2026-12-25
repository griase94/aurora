<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { ProgressMessages } from "./messages.js";

	/** The bar's height: `sm` 4, `md` 8, `lg` 12 px. */
	export type ProgressSize = "sm" | "md" | "lg";
	/** `line`: label, words and bar. `bare`: the bar alone. */
	export type ProgressLayout = "line" | "bare";
	/** How the job stands. Only the caller knows that it is done or has failed. */
	export type ProgressState = "running" | "failed" | "done";
	/** `none`: at once. `short`: after the library's busy delay. Or milliseconds. */
	export type ProgressDelay = "none" | "short" | number;

	/** What a `readout` function gets. It is asked only for a known share below the whole: of a job that runs, and of one that failed on the way. */
	export interface ProgressReadoutState {
		value: number;
		max: number;
		/** `value / max`, from 0 to 1. */
		share: number;
		format: (n: number) => string;
	}

	/** `percent` "40%", `of` "3 of 12", or your own words. */
	export type ProgressReadout = "percent" | "of" | ((state: ProgressReadoutState) => string);

	type Base = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "role" | "aria-label" | "aria-labelledby">
	> & {
		/** How much is done. `null` while the share is not known yet, for example before the size of an upload is; one that is no number (`NaN`) counts as not known. */
		value: number | null;
		/** The whole job, in the unit of `value`. Default 100. */
		max?: number;
		/** `running` (default), `failed` or `done`. A full bar that is not `done` reads as finishing. */
		state?: ProgressState;
		/** What stands beside the label while the share is known: `percent` (default), `of` "3 of 12", or a function that returns the words. */
		readout?: ProgressReadout;
		/** Writes a number. Default: the number format of the Aurora context's locale. */
		format?: (n: number) => string;
		/** How long a job runs before it shows: `short` (default) 300 ms, `none`, or milliseconds. Its place is kept from the start, and a failure shows at once. */
		delay?: ProgressDelay;
		/** The bar's height: `sm` 4, `md` 8, `lg` 12 px. Default `md`. */
		size?: ProgressSize;
		/** Overrides the component's own words. */
		messages?: Partial<ProgressMessages>;
	};

	export type ProgressProps = Base &
		(
			| {
					/** `line` (default): label, words and bar. `bare`: the bar alone, named by `aria-label`. */
					layout?: "line";
					/** What runs, visible; it names the bar. */
					label: string;
					/** Tries a failed job again: a quiet action beside the words. */
					onRetry?: () => void;
					"aria-label"?: undefined;
					"aria-labelledby"?: undefined;
			  }
			| ({
					/** The bar alone, named by `aria-label` or `aria-labelledby`. */
					layout: "bare";
					/** Not in the `bare` layout: it shows no words. */
					label?: undefined;
					/** Not in the `bare` layout: the way to try again stands with the words. */
					onRetry?: undefined;
			  } & Named)
		);
</script>

<script lang="ts">
	/**
	 * @component
	 * Progress: a job with a known share that is running now. The words say how
	 * far it is, the bar shows it. It never claims more than it knows: without a
	 * share it says that the job runs, and a full bar says that it is finishing
	 * until the caller says that it is done. For how things stand, use Meter.
	 */
	import { tick, untrack } from "svelte";
	import { announce } from "../../../a11y/announce.js";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { BUSY_DELAY_MS } from "../_shared/timing.js";
	import { toneGlyph, toneIcon } from "../_shared/tone.js";
	import { Button } from "../button/index.js";
	import { percentOf, snap } from "../meter/meter-math.js";
	import { HYPHENATE } from "../_shared/hyphenate.js";
	import { allFigure, around, textOf, type ReadoutParts } from "../meter/readout.js";
	import { progressMessages } from "./messages.js";

	/** The space between label and words, for a reader. */
	const PAUSE = ", ";

	let {
		ref = $bindable(null),
		class: className,
		label,
		value,
		max = 100,
		// Not `state`: that name would take the rune's place.
		state: given = "running",
		layout = "line",
		readout = "percent",
		format,
		onRetry,
		delay = "short",
		size = "md",
		messages,
		...rest
	}: ProgressProps = $props();

	const uid = $props.id();
	const labelId = `${uid}-label`;
	const aurora = useAurora();
	const t = useMessages(progressMessages, () => messages);
	const common = useMessages(commonMessages);

	const numbers = $derived(new Intl.NumberFormat(aurora.locale));
	const percents = $derived(new Intl.NumberFormat(aurora.locale, { style: "percent", maximumFractionDigits: 0 }));
	const show = $derived(format ?? ((n: number) => numbers.format(n)));

	/** By its word, not by the read: a caller that replaces its job object on every tick has not started a new run. */
	const status = $derived(given);

	const bare = $derived(layout === "bare");
	const whole = $derived(Number.isFinite(max) && max > 0);
	/** What is done, within the whole; `null` while nobody can say. */
	const amount = $derived(
		whole && value !== null && Number.isFinite(value) ? Math.min(max, Math.max(0, snap(value, max))) : null,
	);
	const full = $derived(amount !== null && amount >= max);
	const share = $derived(status === "done" ? 1 : amount === null ? 0 : amount / max);
	const stage = $derived(status === "running" && full ? "finishing" : status);
	const fill = $derived(
		status === "done" || full ? "all" : amount !== null ? (amount > 0 ? "part" : "none") : status === "running" ? "unknown" : "none",
	);

	/** A smaller share is shown as it is: a bar that travels back would play lost work. */
	let last = 0;
	const jump = $derived.by(() => {
		const back = share < last;
		last = share;
		return back;
	});

	function figures(done: number): ReadoutParts {
		if (typeof readout === "function") return allFigure(readout({ value: done, max, share: done / max, format: show }));
		if (readout === "of") return around(show(done), (figure) => t.jobAmount({ value: figure, max: show(max) }));
		return allFigure(percents.format(percentOf(done, max).percent / 100));
	}

	/** The figure while there is one to give; every other stage has a word. */
	const parts = $derived(stage === "running" && amount !== null ? figures(amount) : undefined);
	const word = $derived(
		{ running: t.jobRunning, finishing: t.jobFinishing, done: t.jobDone, failed: t.jobFailed }[stage],
	);
	const words = $derived(parts ? textOf(parts) : word);
	const spoken = $derived(
		stage === "failed" && amount !== null && !full
			? t.jobStoppedAt({ state: word, readout: textOf(figures(amount)) })
			: words,
	);

	const sign = $derived(
		stage === "done"
			? { Glyph: toneGlyph.success, glyphClass: "text-(--au-success-text)" }
			: stage === "failed"
				? { Glyph: toneIcon.critical, glyphClass: "text-(--au-critical-text)" }
				: undefined,
	);

	/** What the bar tells assistive technology; without a share it gives no number. */
	const values = $derived({
		"aria-valuemin": 0,
		"aria-valuemax": whole ? max : status === "done" ? 1 : undefined,
		"aria-valuenow": status === "done" ? (whole ? max : 1) : (amount ?? undefined),
		"aria-valuetext": spoken,
	});

	const wait = $derived(delay === "none" ? 0 : delay === "short" ? BUSY_DELAY_MS : Math.max(0, delay));

	// ── A short job does not flash ──
	/** Only a job that starts now can turn out short: one that has ended is a result. */
	let shown = $state(untrack(() => status !== "running" || wait === 0));
	const waiting = $derived(!shown && status !== "failed");
	$effect(() => {
		if (shown) return;
		const timer = setTimeout(() => (shown = true), untrack(() => wait));
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (status === "failed") shown = true;
	});

	// ── What is said: the start, half, the end, a failure ──
	let track = $state<HTMLElement | null>(null);
	let retry = $state<HTMLElement | null>(null);
	/** The element with the role. */
	const bar = () => (bare ? ref : (track?.parentElement ?? null));

	function name(): string {
		if (label) return label;
		const own = ref?.getAttribute("aria-label");
		if (own) return own;
		return (ref?.getAttribute("aria-labelledby") ?? "")
			.split(/\s+/)
			.map((id) => (id ? document.getElementById(id)?.textContent?.trim() : ""))
			.filter(Boolean)
			.join(" ");
	}
	const say = (what: string) => announce(t.jobAnnounced({ label: name(), words: what }), { from: ref });

	/** This run has said its start. */
	let started = false;
	/** This run has passed half in what was said. */
	let halved = false;
	/** Something was said, so the end is news too. */
	let heard = untrack(() => status === "failed");
	const halfway = $derived(status === "running" && share >= 0.5 && share < 1);

	$effect(() => {
		if (status !== "running") return;
		const timer = setTimeout(
			() => {
				started = heard = true;
				halved = halfway;
				// After a retry the focus is on the bar, and the reader has just read it.
				if (document.activeElement !== bar()) say(words);
			},
			untrack(() => wait),
		);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (!halfway || !started || halved) return;
		halved = true;
		untrack(() => say(words));
	});
	let before = untrack(() => status);
	$effect(() => {
		const now = status;
		if (now === before) return;
		before = now;
		if (now === "running") return;
		started = halved = false;
		if (now === "failed" || heard) untrack(() => say(word));
		heard = now === "failed";
		// The way to try again is back, before the bar in the order of the page: whoever pressed it gets it again.
		if (now === "failed" && document.activeElement === bar()) void tick().then(() => retry?.focus({ preventScroll: true }));
	});

	/** The pressed action leaves with the failure: the focus goes to the bar, not to the top of the page. */
	$effect.pre(() => {
		if (status === "failed") return;
		const pressed = untrack(() => retry);
		if (!pressed || pressed !== document.activeElement) return;
		void tick().then(() => {
			const target = bar();
			if (!target) return;
			target.tabIndex = -1;
			target.focus({ preventScroll: true });
		});
	});
</script>

{#snippet drawing()}
	<div
		bind:this={track}
		data-slot="progress-track"
		data-fill={fill}
		data-jump={jump ? "" : undefined}
		class="progress-track"
		style:--_share={share}
	>
		<div data-slot="progress-fill" class="progress-fill"></div>
		{#if fill === "unknown"}
			<div data-slot="progress-travel" class="progress-travel"></div>
		{/if}
	</div>
{/snippet}

<div
	bind:this={ref}
	data-slot="progress"
	data-layout={layout}
	data-size={size}
	data-state={stage}
	data-waiting={waiting ? "" : undefined}
	class={cn("progress", className)}
	{...rest}
	{...(bare ? { role: "progressbar" as const, ...values } : {})}
>
	{#if bare}
		{@render drawing()}
	{:else}
		<!-- Side by side while both fit; then the words start under the label. -->
		<div class="relative flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
			<span
				id={labelId}
				data-slot="progress-label"
				class="{HYPHENATE} min-w-0 text-body font-medium [overflow-wrap:anywhere] text-ink-700">{label}</span
			><span class="sr-only">{PAUSE}</span>
			<div class="flex min-w-0 flex-wrap items-baseline gap-x-3">
				<!-- One line height for figures and words, so no stage is taller than another. -->
				<span data-slot="progress-readout" class="flex min-w-0 items-baseline gap-1.5 text-lead tabular-nums">
					{#if sign}
						<span
							data-slot="progress-glyph"
							class={cn("grid flex-none place-items-center self-center", sign.glyphClass)}
							aria-hidden="true"
						>
							<sign.Glyph class="block size-4" />
						</span>
					{/if}
					<!-- <bdi>: words of the other direction keep their own order. -->
					<span class="min-w-0"
						><bdi
							>{#if parts}{#if parts.before}<span class="text-body text-ink-500">{parts.before}</span>{/if}<span
									data-slot="progress-value"
									class="font-semibold text-ink-900">{parts.figure}</span
								>{#if parts.after}<span class="text-body text-ink-500">{parts.after}</span>{/if}{:else}<span
									class={cn("text-body font-semibold", stage === "failed" ? "text-(--au-critical-text)" : "text-ink-900")}
									>{word}</span
								>{/if}</bdi
						></span
					>
				</span>
				{#if stage === "failed" && onRetry}
					<!-- As high as its words: the line does not grow. The finger still gets its 44 px. -->
					<Button
						bind:ref={retry}
						variant="link"
						size="sm"
						class="-my-1 h-auto px-0"
						aria-describedby={labelId}
						onclick={() => onRetry?.()}>{common.retry}</Button
					>
				{/if}
			</div>
		</div>
		<div data-slot="progress-bar" role="progressbar" aria-labelledby={labelId} class="progress-bar" {...values}>
			{@render drawing()}
		</div>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.progress {
			--_h: 0.5rem;
			--_fill: var(--au-progress-fill, var(--au-ink-2));
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			box-sizing: border-box;
			inline-size: 100%;
			max-inline-size: var(--au-progress-width, 40rem);
			min-inline-size: 0;
		}
		.progress[data-size="sm"] {
			--_h: 0.25rem;
		}
		.progress[data-size="lg"] {
			--_h: 0.75rem;
		}
		/* It keeps its place, so nothing moves when it shows. */
		.progress[data-waiting] {
			visibility: hidden;
		}
		.progress-bar,
		.progress[data-layout="bare"] {
			border-radius: 9999px;
		}
		.progress-track {
			display: flex;
			overflow: clip;
			block-size: var(--_h);
			border-radius: 9999px;
			background: var(--au-progress-track, var(--au-chart-track));
			/* Printers drop fills, and the bar is nothing else. */
			print-color-adjust: exact;
		}
		.progress-fill {
			flex: none;
			inline-size: 0;
			border-radius: inherit;
			background: var(--_fill);
			transition: inline-size var(--dur-base) var(--ease-out);
		}
		.progress-track[data-jump] > .progress-fill {
			transition: none;
		}
		/* A little is still a round dot, and nearly full still leaves a gap. */
		.progress-track[data-fill="part"] > .progress-fill {
			inline-size: clamp(var(--_h), calc(var(--_share) * 100%), calc(100% - max(2px, var(--_h) * 0.375)));
		}
		.progress-track[data-fill="all"] > .progress-fill {
			inline-size: 100%;
		}
		.progress-travel {
			--_inline: 1;
			flex: none;
			inline-size: 35%;
			border-radius: inherit;
			background: var(--_fill);
			/* Half as slow again as a spinner: a block this long crosses a wide bar in calm. */
			animation: progress-travel calc(var(--au-dur-loop) * 1.5) linear infinite;
		}
		:global([dir="rtl"]) .progress-travel {
			--_inline: -1;
		}
		/* From just before the bar's start to just after its end, in its own widths. */
		@keyframes progress-travel {
			from {
				translate: calc(-100% * var(--_inline)) 0;
			}
			to {
				translate: calc(286% * var(--_inline)) 0;
			}
		}
		/* A segment that stands still would claim a share: stripes over all of it do not. Half the fill's strength, since a full bar says more. */
		@media print, (prefers-reduced-motion: reduce) {
			.progress-travel {
				inline-size: 100%;
				background: repeating-linear-gradient(
					135deg,
					var(--_stripe, color-mix(in oklab, var(--_fill) 50%, transparent)) 0 0.25rem,
					transparent 0.25rem 0.75rem
				);
				animation: none;
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.progress-fill {
				transition: none;
			}
		}
		/* Paper and high contrast get the stripes at full strength. */
		@media print, (prefers-contrast: more), (forced-colors: active) {
			.progress {
				--_stripe: var(--_fill);
			}
		}
		@media (prefers-contrast: more) {
			.progress-track {
				background: var(--au-progress-track, var(--au-edge-rule));
			}
		}
		@media (forced-colors: active) {
			.progress {
				--_fill: Highlight;
			}
			.progress-bar,
			.progress[data-layout="bare"] {
				outline: 1px solid CanvasText;
			}
			.progress-track {
				forced-color-adjust: none;
				background: Canvas;
			}
		}
	}
</style>
