<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLLiAttributes, HTMLOlAttributes } from "svelte/elements";
	import type { Accessors, ItemState, Option, OptionKey } from "../../../engines/collection/index.js";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { StepperCurrentMark } from "./current-mark.js";
	import type { StepperMessages } from "./messages.js";
	import type { StepReach, StepState } from "./steps.js";

	/** `rail`: a mark per step on a line. `bar`: one thin segment per step. */
	export type StepperLayout = "rail" | "bar";
	/** How a rail lies; `auto` goes by its width, the number of steps and their labels. */
	export type StepperOrientation = "auto" | "horizontal" | "vertical";
	/** What stands in a mark: the step's number, or nothing in a small dot. */
	export type StepperMarks = "number" | "dot";

	/** What an `item` snippet receives: the collection's item state, and where the step stands. */
	export interface StepperItemState extends ItemState {
		/** The step's state, as `data-state` carries it. */
		state: StepState;
	}

	export type StepperProps<T, K extends string = OptionKey<T>> = WithElementRef<
		Omit<HTMLOlAttributes, "children">,
		HTMLOListElement
	> &
		Named &
		Accessors<T, K> & {
			/** The steps, in the order they are taken. */
			items: readonly T[];
			/** The step's identity: what `value` holds; default `item.value`. */
			getKey?: (item: T) => K;
			/** The step's name; default `item.label`. */
			getLabel?: (item: T) => string;
			/** A second line under the name; default `item.description`. */
			getDescription?: (item: T) => string | undefined;
			/** What the order cannot say: `blocked`, `failed`, `stopped`, `skipped`, or `done` ahead of time. `undefined` leaves it to the order. */
			getState?: (item: T) => StepState | undefined;
			/** A word of your own for a step's state ("2 receipts missing"), in place of the component's. */
			getStateLabel?: (item: T) => string | undefined;
			/** Where a step leads; an `interactive` stepper renders a link then, and leaves `value` to the page it opens. */
			getHref?: (item: T) => string | undefined;
			/** Whether an `interactive` step cannot be opened; a string is the reason, shown under it. Default `item.disabled`. */
			getDisabled?: (item: T) => boolean | string;
			/** The key of the step the course stands at; `null` before the first one. */
			value?: NoInfer<K> | null;
			/** Called after a person opened another step, with the value the stepper now holds. */
			onValueChange?: (value: K | null) => void;
			/** Every step is done, and none is the current one. */
			complete?: boolean;
			/** Lets a person open a step. Default: the course is only shown. */
			interactive?: boolean;
			/** `interactive` only: `done` (default) goes back to where the course has been, `all` ahead as well. */
			reach?: StepReach;
			/** `rail` (default), or `bar` for a form in parts. */
			layout?: StepperLayout;
			/** `rail` only: `auto` (default) lies down for up to four steps where every label has room, and stands upright otherwise. */
			orientation?: StepperOrientation;
			/** `rail` only: `number` (default), or `dot` for a line that only reports. */
			marks?: StepperMarks;
			/** The mark and the label: `sm` 1.25, `md` (default) 1.5, `lg` 2 rem. */
			size?: "sm" | "md" | "lg";
			/** The steps are not known yet: a skeleton with the marks in place. */
			loading?: boolean;
			/** `rail` only: the body of a step, under its text (a list, a button). */
			item?: Snippet<[T, StepperItemState]>;
			/** Attributes for a step's `<li>`, such as a test id. */
			itemProps?: (item: T) => HTMLLiAttributes & { [key: `data-${string}`]: unknown };
			/** Overrides the component's own words. */
			messages?: Partial<StepperMessages>;
			/**
			 * Overrides {@link STEPPER_CURRENT_MARK} (the specimens show all three).
			 * @studio
			 * @internal
			 */
			currentMark?: StepperCurrentMark;
		};
</script>

<script lang="ts" generics="T, K extends string = OptionKey<T>">
	/**
	 * @component
	 * Stepper: where a thing stands in a course whose steps are known from the
	 * start. An ordered list; the steps before `value` are done, the ones after
	 * it still to come, and `getState` says what the order cannot. With
	 * `interactive` the steps are buttons, or links with `getHref`.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { Skeleton } from "../skeleton/index.js";
	import { STEPPER_CURRENT_MARK } from "./current-mark.js";
	import { stepperMessages } from "./messages.js";
	import { courseOf, fitOf, saysState, summaryIndex, type Step } from "./steps.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		getKey = (it: T) => (it as Option<K>).value,
		getLabel = (it: T) => (it as Option).label,
		getDescription = (it: T) => (it as Option).description,
		getState,
		getStateLabel,
		getHref,
		getDisabled = (it: T) => (it as Option).disabled ?? false,
		value = $bindable(null),
		onValueChange,
		complete = false,
		interactive = false,
		reach = "done",
		layout = "rail",
		orientation = "auto",
		marks = "number",
		size = "md",
		loading = false,
		item,
		itemProps,
		messages,
		currentMark = STEPPER_CURRENT_MARK,
		...rest
	}: StepperProps<T, K> = $props();

	const aurora = useAurora();
	const t = useMessages(stepperMessages, () => messages);
	const uid = $props.id();

	const steps = $derived(courseOf<T, K>(items, { getKey, value, complete, getState, reach }));
	const spoken = $derived(summaryIndex(steps, complete));
	/** While loading, the steps may not be known: three stand for them. */
	const holes = $derived(Array.from({ length: items.length || 3 }, (_, i) => i));
	const count = $derived(loading ? holes.length : items.length);
	const fit = $derived(fitOf(loading ? holes.map(() => "") : items.map(getLabel)));
	const figures = $derived(new Intl.NumberFormat(aurora.locale));

	const word = (step: Step<T, K>) => getStateLabel?.(step.item) || t[step.state];

	/** Why a step that could be opened is not; `true` without a reason. */
	const lock = (step: Step<T, K>) => interactive && getDisabled(step.item);

	function open(key: K) {
		const prev = value;
		value = key; // a function binding may refuse: read it back
		if (value !== prev) onValueChange?.(value);
	}
</script>

<!-- One grid for every glyph, each centred on 12 / 12, so none sits off centre in its mark. -->
{#snippet glyph(state: StepState)}
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
		{#if state === "done"}<path d="M20 6.5 9 17.5l-5-5" />
		{:else if state === "failed"}<path d="M18 6 6 18" /><path d="m6 6 12 12" />
		{:else if state === "blocked"}<path d="M12 4.5v9" /><path d="M12 19.5h.01" />
		{:else}<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" />{/if}
	</svg>
{/snippet}

{#snippet mark(step: Step<T, K>)}
	{#if layout === "bar"}
		<span class="stepper-segment" data-slot="stepper-segment" aria-hidden="true"></span>
	{:else}
		<span class="stepper-mark" data-slot="stepper-mark" aria-hidden="true">
			{#if marks === "number"}
				{#if ["done", "failed", "blocked", "stopped"].includes(step.state)}
					{@render glyph(step.state)}
				{:else}
					<span class="stepper-number">{figures.format(step.index + 1)}</span>
				{/if}
			{/if}
		</span>
	{/if}
{/snippet}

<!-- The lines under the name: the state's word where it asks for something, the description, the reason. -->
{#snippet lines(step: Step<T, K>)}
	{@const description = getDescription(step.item)}
	{@const why = lock(step)}
	{#if saysState(step.state)}
		<span class="stepper-status" data-slot="stepper-status">{word(step)}</span>
	{/if}
	{#if description}<span class="stepper-description" data-slot="stepper-description">{description}</span>{/if}
	{#if typeof why === "string" && why}
		<span class="stepper-description" data-slot="stepper-reason">{why}</span>
	{/if}
{/snippet}

{#snippet face(step: Step<T, K>)}
	{@render mark(step)}
	<span class="stepper-text" data-slot="stepper-text">
		<span class="stepper-label" data-slot="stepper-label" id="{uid}-{step.index}-l"
			>{getLabel(step.item)}{#if !saysState(step.state)}<span class="sr-only">, {word(step)}</span>{/if}</span
		>
		<span class="stepper-lines" id="{uid}-{step.index}-d">{@render lines(step)}</span>
	</span>
{/snippet}

<ol
	bind:this={ref}
	role="list"
	data-slot="stepper"
	data-layout={layout}
	data-size={size}
	data-marks={layout === "rail" ? marks : undefined}
	data-orientation={layout === "rail" && orientation !== "auto" ? orientation : undefined}
	data-fit={layout === "bar" || orientation === "auto" ? fit : undefined}
	data-current-mark={currentMark}
	aria-busy={loading ? "true" : undefined}
	class={cn("stepper", className)}
	{...rest}
	style:--_steps={Math.max(1, count)}
>
	{#if loading}
		{#each holes as index (index)}
			<li class="stepper-item" data-slot="stepper-item" data-loading="" style:--_i={index}>
				<span class="stepper-step">
					{#if layout === "bar"}
						<span class="stepper-segment" data-slot="stepper-segment" aria-hidden="true"></span>
					{:else}
						<span class="stepper-mark" data-slot="stepper-mark" aria-hidden="true"></span>
					{/if}
					<span class="stepper-text">
						<!-- One frame speaks for all of them. -->
						<Skeleton lineRole={size === "sm" ? "body" : "lead"} label={index === 0 ? undefined : null} />
					</span>
				</span>
				{#if layout === "rail" && index < holes.length - 1}
					<span class="stepper-line" data-slot="stepper-line" aria-hidden="true"></span>
				{/if}
				{#if layout === "bar" && index === 0}
					<span class="stepper-summary" aria-hidden="true">
						<Skeleton lineRole={size === "sm" ? "body" : "lead"} label={null} />
					</span>
				{/if}
			</li>
		{/each}
	{:else}
		{#each steps as step (step.key)}
			{@const own = itemProps?.(step.item)}
			{@const why = lock(step)}
			{@const opens = interactive && step.reachable && !why}
			{@const href = opens ? getHref?.(step.item) : undefined}
			<li
				{...own}
				data-slot="stepper-item"
				data-state={step.state}
				data-current={step.current ? "" : undefined}
				data-disabled={why ? "" : undefined}
				aria-current={step.current && !opens ? "step" : undefined}
				class={cn("stepper-item", own?.class)}
				style:--_i={step.index}
			>
				{#if href}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied href -->
					<a
						{href}
						data-slot="stepper-step"
						class="stepper-step stepper-opens hit-area press-sink focus-visible:focus-ring"
						aria-current={step.current ? "step" : undefined}
						aria-labelledby="{uid}-{step.index}-l"
						aria-describedby="{uid}-{step.index}-d">{@render face(step)}</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{:else if opens}
					<button
						type="button"
						data-slot="stepper-step"
						class="stepper-step stepper-opens hit-area press-sink focus-visible:focus-ring"
						aria-current={step.current ? "step" : undefined}
						aria-labelledby="{uid}-{step.index}-l"
						aria-describedby="{uid}-{step.index}-d"
						onclick={() => open(step.key)}>{@render face(step)}</button
					>
				{:else}
					<span class="stepper-step" data-slot="stepper-step">{@render face(step)}</span>
				{/if}
				{#if layout === "rail" && step.index < steps.length - 1}
					<span class="stepper-line" data-slot="stepper-line" aria-hidden="true"></span>
				{/if}
				{#if layout === "rail" && item}
					<div class="stepper-body" data-slot="stepper-body">
						{@render item(step.item, {
							selected: step.current,
							disabled: !!why,
							highlighted: false,
							index: step.index,
							state: step.state,
						})}
					</div>
				{/if}
				{#if layout === "bar" && step.index === spoken}
					<!-- The list above has said all of it: this is the narrow bar's one line for the eye. -->
					<span class="stepper-summary" data-slot="stepper-summary" aria-hidden="true">
						<span class="stepper-headline">
							{#if step.current}
								<span class="stepper-position"
									>{t.position({ step: figures.format(step.index + 1), count: figures.format(count) })}</span
								>
								<span class="stepper-label">{getLabel(step.item)}</span>
							{:else if complete}
								<span class="stepper-label">{t.complete}</span>
							{:else}
								<span class="stepper-position">{t.notStarted({ count, figure: figures.format(count) })}</span>
							{/if}
						</span>
						{#if step.current}{@render lines(step)}{/if}
					</span>
				{/if}
			</li>
		{/each}
	{/if}
</ol>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.stepper {
			--_mark: 1.5rem;
			--_glyph: 0.875rem;
			--_stroke: 3.4;
			--_label: var(--text-lead);
			--_leading: var(--text-lead--line-height);
			container: stepper / inline-size;
			display: grid;
			/* A column has a most, so four steps on a very wide page stay one course. */
			grid-template-columns: repeat(var(--_steps), minmax(0, var(--au-stepper-step-max, 24rem)));
			box-sizing: border-box;
			inline-size: 100%;
			min-inline-size: 0;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		/* The stroke is 2px in every glyph: 24 units over the glyph's size. */
		.stepper[data-size="sm"] {
			--_mark: 1.25rem;
			--_glyph: 0.75rem;
			--_stroke: 4;
			--_label: var(--text-body);
			--_leading: var(--text-body--line-height);
		}
		.stepper[data-size="lg"] {
			--_mark: 2rem;
			--_glyph: 1.125rem;
			--_stroke: 2.7;
		}
		.stepper[data-marks="dot"] {
			--_mark: 0.625rem;
		}
		.stepper[data-marks="dot"][data-size="sm"] {
			--_mark: 0.5rem;
		}
		.stepper[data-marks="dot"][data-size="lg"] {
			--_mark: 0.75rem;
		}
		.stepper[data-orientation="vertical"],
		.stepper[data-layout="rail"][data-fit="never"] {
			grid-template-columns: minmax(0, 1fr);
		}
		.stepper[data-layout="bar"] {
			grid-template-columns: repeat(var(--_steps), minmax(0, 1fr));
			column-gap: 0.25rem;
		}

		/* Upright (a rail) or one line under the bar, until there is room. --_h is
		   1 where the steps lie side by side: every length below is mixed from it,
		   so the two forms share one set of rules. */
		.stepper-item {
			--_h: 0;
			--_span: 1 / -1;
			--_dir: row;
			--_flow: hidden;
			--_line-display: grid;
			--_row: calc(var(--_label) * var(--_leading));
			position: relative;
			grid-column: var(--_span);
			min-inline-size: 0;
			padding-block-end: calc((1 - var(--_h)) * 1.25rem);
			padding-inline-end: calc(var(--_h) * 1rem);
		}
		.stepper-item:last-child {
			padding-block-end: 0;
		}
		/* Side by side: a column of 9 or 12rem per step, whichever holds every
		   label in two lines (fitOf in steps.ts). A query cannot read the number
		   of steps, so each pair has its rule. */
		.stepper[data-orientation="horizontal"] > .stepper-item {
			--_h: 1;
			--_span: auto;
			--_dir: column;
		}
		@container stepper (min-width: 18rem) {
			.stepper[data-fit="2-9"] > .stepper-item {
				--_h: 1;
				--_span: auto;
				--_dir: column;
				--_flow: visible;
				--_line-display: none;
			}
		}
		@container stepper (min-width: 24rem) {
			.stepper[data-fit="2-12"] > .stepper-item {
				--_h: 1;
				--_span: auto;
				--_dir: column;
				--_flow: visible;
				--_line-display: none;
			}
		}
		@container stepper (min-width: 27rem) {
			.stepper[data-fit="3-9"] > .stepper-item {
				--_h: 1;
				--_span: auto;
				--_dir: column;
				--_flow: visible;
				--_line-display: none;
			}
		}
		@container stepper (min-width: 36rem) {
			.stepper:is([data-fit="3-12"], [data-fit="4-9"]) > .stepper-item {
				--_h: 1;
				--_span: auto;
				--_dir: column;
				--_flow: visible;
				--_line-display: none;
			}
		}
		@container stepper (min-width: 48rem) {
			.stepper[data-fit="4-12"] > .stepper-item {
				--_h: 1;
				--_span: auto;
				--_dir: column;
				--_flow: visible;
				--_line-display: none;
			}
		}

		.stepper-step {
			display: flex;
			flex-direction: var(--_dir);
			align-items: flex-start;
			justify-content: flex-start;
			gap: calc(0.75rem - var(--_h) * 0.25rem);
			box-sizing: border-box;
			inline-size: fit-content;
			max-inline-size: 100%;
			margin: 0;
			padding: 0;
			border: 0;
			border-radius: var(--au-radius-inner);
			background-color: transparent;
			color: inherit;
			font: inherit;
			text-align: start;
			text-decoration: none;
		}
		.stepper-opens {
			cursor: pointer;
		}

		/* The mark: centred on the first line of the text beside it, whichever of the two is taller. */
		.stepper-mark {
			display: grid;
			flex: none;
			place-items: center;
			box-sizing: border-box;
			inline-size: var(--_mark);
			block-size: var(--_mark);
			margin-block-start: calc((1 - var(--_h)) * max(0px, (var(--_row) - var(--_mark)) / 2));
			border: 1.5px solid var(--au-ink-4);
			border-radius: 9999px;
			color: var(--au-ink-3);
			print-color-adjust: exact;
		}
		.stepper-mark > svg {
			display: block;
			inline-size: var(--_glyph);
			block-size: var(--_glyph);
			stroke-width: var(--_stroke);
		}
		.stepper-number {
			font-size: var(--text-meta);
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: 1;
			/* Centred on the figures, not on the line, where the browser can. */
			text-box: trim-both cap alphabetic;
		}
		.stepper[data-size="sm"] .stepper-number {
			font-size: var(--text-micro);
		}
		.stepper[data-size="lg"] .stepper-number {
			font-size: var(--text-lead);
		}
		/* Done is quiet: the current step has to be the first thing seen. */
		.stepper-item[data-state="done"] .stepper-mark {
			border-color: transparent;
			background-color: var(--au-success-tint);
			color: var(--au-success-text);
		}
		.stepper-item[data-state="current"] .stepper-mark {
			border-width: 2px;
			border-color: var(--au-primary-text);
			background-color: var(--au-primary-tint);
			color: var(--au-primary-on-tint);
		}
		[data-current-mark="solid"] .stepper-item[data-state="current"] .stepper-mark {
			border-color: transparent;
			background-color: var(--au-primary-fill);
			color: var(--au-primary-on);
		}
		[data-current-mark="halo"] .stepper-item[data-state="current"] .stepper-mark {
			outline: 4px solid var(--au-primary-tint);
		}
		.stepper-item[data-state="blocked"] .stepper-mark {
			border-width: 2px;
			border-color: var(--au-warn-mark);
			background-color: var(--au-warn-tint);
			color: var(--au-warn-text);
		}
		.stepper-item[data-state="failed"] .stepper-mark {
			border-color: transparent;
			background-color: var(--au-critical-fill);
			color: var(--au-critical-on-fill);
		}
		.stepper-item[data-state="stopped"] .stepper-mark {
			border-color: transparent;
			background-color: var(--au-ink-3);
			color: var(--au-surface-raised);
		}
		.stepper-item[data-state="skipped"] .stepper-mark {
			border-style: dashed;
		}
		/* A dot has no check: it is the full mark colour, or a finished step would vanish. */
		[data-marks="dot"] .stepper-item[data-state="done"] .stepper-mark {
			background-color: var(--au-success-mark);
		}
		.stepper-item[data-loading] .stepper-mark {
			border-color: transparent;
			background-color: var(--au-skeleton);
		}

		.stepper-text {
			display: flex;
			flex-direction: column;
			min-inline-size: 0;
			padding-block-start: calc((1 - var(--_h)) * max(0px, (var(--_mark) - var(--_row)) / 2));
		}
		.stepper-label {
			color: var(--au-ink-2);
			font-size: var(--_label);
			font-weight: 500;
			line-height: var(--_leading);
			overflow-wrap: break-word;
			hyphens: auto;
			text-wrap: pretty;
		}
		.stepper-item:is([data-state="upcoming"], [data-state="skipped"]) .stepper-label {
			color: var(--au-ink-3);
		}
		.stepper-item[data-current] .stepper-label {
			color: var(--au-ink-1);
			font-weight: 600;
		}
		.stepper-lines {
			display: contents;
		}
		.stepper-status,
		.stepper-description {
			color: var(--au-ink-3);
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			margin-block-start: 0.125rem;
			overflow-wrap: break-word;
			hyphens: auto;
		}
		.stepper-status {
			font-weight: 500;
		}
		.stepper-item[data-state="blocked"] .stepper-status {
			color: var(--au-warn-text);
		}
		.stepper-item[data-state="failed"] .stepper-status {
			color: var(--au-critical-text);
		}
		.stepper-item[data-state="stopped"] .stepper-status {
			color: var(--au-ink-2);
		}
		@media (hover: hover) {
			.stepper-item:not([data-current]) .stepper-opens:hover .stepper-label {
				text-decoration: underline;
				text-underline-offset: 0.2em;
			}
		}

		/* The line to the next mark, 6px clear of both. The track is a hairline;
		   after a done step a 2px line lies over it, and grows when that happens. */
		.stepper-line {
			position: absolute;
			inset-inline-start: calc(var(--_h) * (var(--_mark) + 6px) + (1 - var(--_h)) * (var(--_mark) / 2 - 1px));
			inset-block-start: calc(
				var(--_h) * (var(--_mark) / 2 - 1px) + (1 - var(--_h)) *
					(var(--_mark) + max(0px, (var(--_row) - var(--_mark)) / 2) + 6px)
			);
			inline-size: calc(var(--_h) * (100% - var(--_mark) - 12px) + (1 - var(--_h)) * 2px);
			block-size: calc(var(--_h) * 2px + (1 - var(--_h)) * (100% - var(--_mark) - 12px));
			pointer-events: none;
			print-color-adjust: exact;
		}
		.stepper-line::before,
		.stepper-line::after {
			content: "";
			position: absolute;
			inset-block-start: 0;
			inset-inline-start: 0;
		}
		.stepper-line::before {
			inline-size: calc(var(--_h) * 100% + (1 - var(--_h)) * 1px);
			block-size: calc(var(--_h) * 1px + (1 - var(--_h)) * 100%);
			background-color: var(--au-edge-hairline);
		}
		/* Scaled from the start on both axes, so it grows along the line whichever way the course lies. */
		.stepper-line::after {
			inline-size: 100%;
			block-size: 100%;
			border-radius: 9999px;
			background-color: var(--au-ink-3);
			scale: 0;
			transform-origin: 0 0;
		}
		:global([dir="rtl"]) .stepper-line::after {
			transform-origin: 100% 0;
		}
		.stepper-item[data-state="done"] > .stepper-line::after {
			scale: 1;
		}

		.stepper-body {
			margin-inline-start: calc((1 - var(--_h)) * (var(--_mark) + 0.75rem));
		}
		/* A step without a body of its own keeps no gap for one. */
		.stepper-body:has(> :global(*)) {
			padding-block-start: 0.75rem;
		}

		/* The bar. Every step lies on the one row; until the labels have room, each
		   takes the whole width and its part stands at its place in it, so the one
		   line below has the width of the bar. */
		[data-layout="bar"] > .stepper-item {
			grid-row: 1;
			padding: 0;
			pointer-events: none;
		}
		[data-layout="bar"] .stepper-step {
			--_part: calc((100% - (var(--_steps) - 1) * 0.25rem) / var(--_steps));
			flex-direction: column;
			align-items: stretch;
			gap: 0;
			inline-size: calc(var(--_h) * 100% + (1 - var(--_h)) * var(--_part));
			margin-inline-start: calc((1 - var(--_h)) * var(--_i) * (var(--_part) + 0.25rem));
			pointer-events: auto;
		}
		.stepper-segment {
			display: block;
			flex: none;
			block-size: 4px;
			border-radius: 9999px;
			background-color: var(--au-chart-track);
			print-color-adjust: exact;
		}
		.stepper-item[data-state="done"] .stepper-segment {
			background-color: var(--au-ink-3);
		}
		.stepper-item[data-state="current"] .stepper-segment {
			background-color: var(--au-primary-text);
		}
		.stepper-item[data-state="blocked"] .stepper-segment {
			background-color: var(--au-warn-mark);
		}
		.stepper-item[data-state="failed"] .stepper-segment {
			background-color: var(--au-critical-fill);
		}
		.stepper-item[data-state="stopped"] .stepper-segment {
			background-color: var(--au-ink-2);
		}
		.stepper-item[data-loading] .stepper-segment {
			background-color: var(--au-skeleton);
		}
		/* Unseen but still read while the line below speaks for the current step. */
		[data-layout="bar"] .stepper-text {
			box-sizing: border-box;
			max-block-size: calc(var(--_h) * 100rem + (1 - var(--_h)) * 1px);
			padding-block-start: calc(var(--_h) * 0.5rem);
			padding-inline-end: calc(var(--_h) * 0.75rem);
			overflow: var(--_flow);
			opacity: var(--_h);
		}
		.stepper-summary {
			display: var(--_line-display);
			padding-block-start: 0.5rem;
		}
		.stepper-headline {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			column-gap: 0.5rem;
			min-inline-size: 0;
		}
		.stepper-headline > .stepper-label {
			min-inline-size: 0;
			color: var(--au-ink-1);
			font-weight: 600;
		}
		.stepper-position {
			color: var(--au-ink-3);
			font-size: var(--text-meta);
			font-variant-numeric: tabular-nums;
			line-height: var(--text-meta--line-height);
		}

		.stepper-item[data-loading] .stepper-step {
			inline-size: 100%;
		}
		[data-layout="bar"] > .stepper-item[data-loading] .stepper-step {
			inline-size: calc(var(--_h) * 100% + (1 - var(--_h)) * var(--_part));
		}
		.stepper-item[data-loading] :is(.stepper-text, .stepper-summary) {
			inline-size: 100%;
			max-inline-size: 9rem;
		}

		/* A finger needs a step's own 44px: upright, no target reaches into the next. */
		@media (any-pointer: coarse) {
			[data-layout="rail"] > .stepper-item:has(> .stepper-opens) {
				min-block-size: var(--au-hit-min);
			}
		}

		/* Moving on: the line runs first, the marks follow a quarter of the time later. */
		@media (prefers-reduced-motion: no-preference) {
			.stepper-line::after {
				transition: scale var(--dur-base) var(--ease-out);
			}
			.stepper-mark,
			.stepper-segment {
				transition-property: background-color, border-color, color;
				transition-duration: var(--dur-base);
				transition-timing-function: var(--ease-out);
				transition-delay: calc(var(--dur-base) / 4);
			}
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.stepper-mark,
			.stepper-segment,
			.stepper-line {
				forced-color-adjust: none;
			}
			.stepper-mark {
				border-color: CanvasText;
				background-color: Canvas;
				color: CanvasText;
			}
			.stepper-item[data-state="current"] .stepper-mark {
				border-color: Highlight;
				background-color: Highlight;
				color: HighlightText;
			}
			.stepper-item:is([data-state="failed"], [data-state="stopped"]) .stepper-mark,
			[data-marks="dot"] .stepper-item[data-state="done"] .stepper-mark {
				background-color: CanvasText;
				color: Canvas;
			}
			/* Dashes to come, a solid line behind: a slanted pattern dashes a 2px line in both directions. */
			.stepper-line::before {
				inline-size: 100%;
				block-size: 100%;
				background: repeating-linear-gradient(45deg, CanvasText 0 3px, Canvas 3px 6px);
			}
			.stepper-line::after {
				background-color: CanvasText;
			}
			.stepper-segment {
				box-sizing: border-box;
				border: 1px solid CanvasText;
				background-color: Canvas;
			}
			.stepper-item:is([data-state="done"], [data-state="failed"], [data-state="stopped"], [data-state="blocked"]) .stepper-segment {
				background-color: CanvasText;
			}
			.stepper-item[data-state="current"] .stepper-segment {
				border-color: Highlight;
				background-color: Highlight;
			}
		}
	}
</style>
