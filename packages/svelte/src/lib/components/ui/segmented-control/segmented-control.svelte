<script lang="ts" module>
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Component, Snippet } from "svelte";
	import type { Accessors, OptionKey } from "../../../engines/collection/index.js";
	import {
		SEGMENT_BASE,
		SEGMENT_BESIDE,
		SEGMENT_CHIP_PLAIN,
		SEGMENT_CORNER,
		SEGMENT_ICON,
		SEGMENT_INDICATOR,
		SEGMENT_LABEL,
		SEGMENT_OFF,
		SEGMENT_ON,
		SEGMENT_REASON,
		SEGMENT_REASON_LAYER,
		SEGMENT_REASONED,
		SEGMENT_SIZE,
		SEGMENT_DIVIDED,
		SEGMENT_STRETCH,
		SEGMENT_STRETCH_PAD,
		SEGMENT_TRACK_BASE,
		SEGMENT_TRACK_LAYOUT,
		SEGMENT_TRACK_SIZE,
		SEGMENT_WHOLE,
		type SegmentSize
	} from "./segment-class.js";
	import { SEGMENT_CHIP, type SegmentChip } from "./segment-chip.js";
	import { besideGlyph, mayDivide, segmentRooms, wordRoom } from "./segment-room.js";
	import { segmentReasons } from "./segment-reason.js";
	import { isRtl, slidingIndicator } from "./sliding-indicator.js";
	import LockIcon from "@lucide/svelte/icons/lock";
	import "./segmented-control.css";

	/** The default item shape: the collection's `Option`, with a glyph and a test id. */
	export type SegmentedOption<K extends string = string> = {
		value: K;
		label: string;
		/**
		 * `true`: off, and the arrow keys skip it. A string is the reason: the
		 * segment stays reachable and says why it cannot be chosen. Either way it
		 * draws a lock before its label, unless it has an icon, shows a glyph only,
		 * or every item is off.
		 */
		disabled?: boolean | string;
		/**
		 * A snippet rendered before the label (a lock in each closed year). It
		 * receives the item's `value`, so one shared snippet serves every item.
		 * Keep icons aria-hidden, so the segment's name stays its `label`. An
		 * icon component goes through `getIcon`.
		 */
		icon?: Snippet<[string]>;
		/** The `data-testid` of the segment button. */
		testId?: string;
	};

	/** @deprecated Use `size`, `iconOnly` and `stretch`. */
	export type SegmentedVariant = "default" | "lens" | "gate" | "field" | "icons";

	/** The items, under their name or the old one. */
	export type SegmentedItems<T> =
		| {
				/** The segments, in order; two to five short ones. */
				items: readonly T[];
				/**
				 * The old name of `items`.
				 * @deprecated Use `items`.
				 */
				options?: readonly T[];
		  }
		| {
				items?: undefined;
				/**
				 * The old name of `items`.
				 * @deprecated Use `items`.
				 */
				options: readonly T[];
		  };

	export type SegmentedControlProps<
		T = SegmentedOption,
		K extends string = OptionKey<T>
	> = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "onchange">> &
		Accessors<T, K> &
		SegmentedItems<T> & {
		/** The item's identity: what `value` holds and the form submits; default `item.value`. */
		getKey?: (item: T) => K;
		/** The segment's text; default `item.label`. */
		getLabel?: (item: T) => string;
		/** Whether a segment is off; a string is the reason, read after its name and shown on hover and focus. Default `item.disabled`. */
		getDisabled?: (item: T) => boolean | string;
		/** An icon component before the label, drawn at 16px and hidden from screen readers. With it, an item's `icon` snippet is not read. */
		getIcon?: (item: T) => unknown;
		/** The chosen item's key; bindable. `null`, or a key no item has, is no answer yet. */
		value?: NoInfer<K> | null;
		/** Names the group. Leave it out inside a Field, whose label names it, or beside `aria-labelledby`. */
		"aria-label"?: string;
		/** The form field name: the value is submitted under it, and nothing while none is chosen. */
		name?: string;
		/** The id of the form it belongs to, when it sits outside it. */
		form?: string;
		/** A native submit stops while nothing is chosen. */
		required?: boolean;
		/**
		 * The whole control is off: nothing can be chosen, the value stays readable. The track
		 * loses its ground, so it does not look like one that waits for a choice. No segment is within
		 * reach of the keys then, so the reason of an item is not told either: say beside the control why
		 * all of it is off.
		 */
		disabled?: boolean;
		/** Shows the answer, cannot be changed, stays focusable and is submitted (`aria-readonly`). */
		readonly?: boolean;
		invalid?: boolean;
		/** Fires with the newly selected value (the kit's one value API). */
		onValueChange?: (value: K) => void;
		/**
		 * The old name of `onValueChange`.
		 * @deprecated Use `onValueChange`.
		 */
		onChange?: (value: K) => void;
		/**
		 * The old name of `aria-label`.
		 * @deprecated Use the native `aria-label`.
		 */
		ariaLabel?: string;
		/**
		 * `md` (default): standing alone, each segment is as tall as a button
		 * (40 with a mouse, 44 under a finger), the track grows round it
		 * (50 / 54), and inside a row scope (`data-control-scope="row"`) it
		 * draws as `row`. `row`: on one line with buttons, a search or chips,
		 * the track is 44, and 40 from md with a mouse. `sm`: a 36px track for
		 * dense inline use. `field`: one line with an input, a flat 44; take it inside a Field. All
		 * answer a 44px touch.
		 */
		size?: SegmentSize;
		/**
		 * Glyph-only segments: each item's icon shows, its label becomes
		 * the accessible name and the `title` tooltip.
		 */
		iconOnly?: boolean;
		/** The segments share the full width of the container (a form row). */
		stretch?: boolean;
		/** The edge of the chosen segment: `edged` is the firm one, `plain` the faint one of its lift. Default: the app's `segmentChip` (`provideAurora`, `AuroraRoot`), else `edged`. */
		chip?: SegmentChip;
		/**
		 * @deprecated `default` = `md`; `gate` and `field` = `md` + `stretch`;
		 * `icons` = `row` + `iconOnly`; `lens` = Tabs `variant="segmented"`
		 * (it still renders a tablist here while its callers move).
		 */
		variant?: SegmentedVariant;
	};
</script>

<script lang="ts" generics="T, K extends string = OptionKey<T>">
	/**
	 * SegmentedControl — one value out of a few (a year, a mode, a payer kind).
	 * A radiogroup with roving tabindex; the selected chip slides between
	 * segments (sliding-indicator.ts), the one motion of the selection family.
	 *
	 * In a form (a `name`, `required`, or a Field around it) a visually hidden
	 * native checkbox stands in: it submits the value, stops an unanswered
	 * `required` and hands its focus to the segments. No radio: one without a
	 * name never stops a form, and two of one name uncheck each other.
	 *
	 * "Choosing a selector" (the Handbuch table): navigation between views is
	 * Tabs; one value of a few is this; several filters at once are
	 * FilterChips; a form choice that needs a description per option is
	 * OptionGrid.
	 */
	import { DEV } from "esm-env";
	import { getContext, untrack } from "svelte";
	import { guardProblem } from "../_shared/guard-problem.svelte.js";
	import { joinField } from "../field/join.js";

	let {
		ref = $bindable(null),
		class: className,
		items: itemsProp,
		options,
		getKey = (it: T) => (it as SegmentedOption<K>).value,
		getLabel = (it: T) => (it as SegmentedOption).label,
		getDisabled = (it: T) => (it as SegmentedOption).disabled ?? false,
		getIcon,
		value = $bindable(),
		onValueChange,
		onChange,
		ariaLabel,
		name,
		form,
		required,
		disabled,
		readonly,
		invalid,
		size: sizeProp,
		iconOnly: iconOnlyProp,
		stretch: stretchProp,
		chip,
		variant,
		onkeydown,
		...restProps
	}: SegmentedControlProps<T, K> = $props();

	const uid = $props.id();
	const items = $derived(itemsProp ?? options ?? []);

	// The deprecated variants map onto the three knobs; an explicit knob wins.
	// The deprecated `icons` variant was the toolbar switch, so it takes the
	// row height; `field` was a choice in its own row, so it stands alone.
	const size = $derived<SegmentSize>(sizeProp ?? (variant === "icons" ? "row" : "md"));
	const iconOnly = $derived(iconOnlyProp ?? variant === "icons");
	const stretch = $derived(stretchProp ?? (variant === "field" || variant === "gate"));
	const isTabs = $derived(variant === "lens");
	// The app-wide look, by the context's well-known key, as Switch reads its thumb: without the whole context.
	type Looks = { readonly segmentChip?: SegmentChip } | undefined;
	const aurora = getContext<Looks>(Symbol.for("aurora.context"));
	const plain = $derived(
		(chip ??
			(aurora ?? (globalThis as { [k: symbol]: Looks })[Symbol.for("aurora.fallback")])?.segmentChip ??
			SEGMENT_CHIP) === "plain"
	);
	const hasIcon = (it: T) => Boolean(getIcon ? getIcon(it) : (it as SegmentedOption).icon);
	/**
	 * The lock says that a segment is off by itself, the track that all of it is. So it does not
	 * come and go with `disabled` or a fieldset, and a control keeps its width while a form is sent;
	 * and where every item is off, the track says it once, without a lock on each.
	 */
	const someFree = $derived(items.some((it) => !getDisabled(it)));
	const hasLock = (it: T) => someFree && !iconOnly && !hasIcon(it) && Boolean(getDisabled(it));
	/** What the longest word of each segment asks of a stretched track. */
	const rooms = $derived(
		stretch && !iconOnly
			? segmentRooms(items.map((it) => ({ label: getLabel(it), glyph: hasIcon(it), lock: hasLock(it) })))
			: []
	);

	/** The submit guard's word where no Field stands around. */
	const guard = guardProblem(() => ref, { alone: true });
	const problem = $derived(guard.message);
	const describedBy = $derived(
		[problem !== null && `${uid}-e`, restProps["aria-describedby"]].filter(Boolean).join(" ") || undefined,
	);
	const ariaInvalid = $derived(invalid ?? restProps["aria-invalid"]);
	/** With a name of its own to read and none to submit, it only stands beside the Field's control. */
	const apart = untrack(
		() => !name && !!(ariaLabel || restProps["aria-label"] || restProps["aria-labelledby"]),
	);
	// Inside a Field: id, name, required, disabled, readonly and the describedby
	// and invalid wiring come from the field; a prop set here wins, false too.
	const field = apart
		? undefined
		: joinField(
				() => ({
					id: restProps.id,
					name,
					required,
					disabled,
					readonly,
					"aria-invalid": ariaInvalid,
					"aria-describedby": describedBy,
				}),
				() => focusStop,
				false,
			);
	const fa = $derived(field?.attrs);
	const off = $derived(field ? field.disabled : !!disabled);
	const allOff = $derived(off || (items.length > 0 && !someFree));
	const locked = $derived(field ? field.readonly : !!readonly);
	const needed = $derived(field ? field.required : !!required);
	const bad = $derived(
		field ? field.invalid : ariaInvalid === true || ariaInvalid === "true" || problem !== null,
	);
	const formName = $derived(fa?.name ?? name);
	/** A name the caller gives wins over the Field's label. */
	const labelledBy = $derived(
		restProps["aria-labelledby"] ??
			(ariaLabel || restProps["aria-label"] ? undefined : fa?.["aria-labelledby"]),
	);
	if (DEV) {
		$effect(() => {
			if (!ariaLabel && !restProps["aria-label"] && !labelledBy)
				console.warn("Aurora: a SegmentedControl has no name: pass `aria-label`, or put it in a Field with a label.");
		});
	}

	let buttons: HTMLButtonElement[] = $state([]);
	let standIn = $state<HTMLInputElement | null>(null);
	/** The key of the segment that has the focus. */
	let at = $state<K | null>(null);

	const initial = untrack(() => value);
	/** An answer: a chosen segment that is off is none, as on a disabled radio. */
	const chosen = $derived(items.some((it) => getKey(it) === value && !getDisabled(it)));
	/** A segment that is off without a reason takes no focus. */
	const reachable = (it: T) => getDisabled(it) !== true;

	/**
	 * The roving tab stop. It has to land on a segment that CAN take focus, so
	 * it skips one that is off without a reason twice over: when `value` points
	 * at it, and when `value` matches no item at all. Otherwise the group
	 * would have zero tab stops and be unreachable by keyboard — a `tabindex="0"`
	 * on a disabled button is not a tab stop. While the group has the focus the
	 * stop is under it: a segment off with a reason takes the focus, not the value.
	 */
	const focusIndex = $derived.by(() => {
		const stop = (key: unknown) => items.findIndex((it) => getKey(it) === key && reachable(it));
		const i = at === null ? -1 : stop(at);
		if (i !== -1) return i;
		const answer = stop(value);
		if (answer !== -1) return answer;
		const free = items.findIndex((it) => !getDisabled(it));
		return free !== -1 ? free : Math.max(0, items.findIndex(reachable));
	});
	const focusStop = () => buttons[focusIndex]?.focus();

	// A segment that is disabled or taken away under the focus sends no `blur`.
	$effect(() => {
		void items.map(getKey);
		if (off || !ref?.contains((ref.getRootNode() as Document).activeElement)) at = null;
	});

	/** The bubble for the reasons, rendered while an item has one. */
	let bubble = $state<HTMLElement | null>(null);
	const reasoned = $derived(!off && items.some((it) => typeof getDisabled(it) === "string" && getDisabled(it) !== ""));
	$effect(() => {
		if (!bubble) return;
		const reasons = segmentReasons(bubble);
		$effect(() => {
			void [off, ...items.map((it) => getDisabled(it))];
			reasons.refresh();
		});
		return () => reasons.destroy();
	});

	function choose(it: T) {
		const next = getKey(it);
		if (off || locked || getDisabled(it) || next === value) return;
		value = next;
		onValueChange?.(next);
		onChange?.(next);
		if (!standIn) return;
		// The stand-in holds the new value before a form listener reads it.
		// Read back: a function binding may have refused or changed it.
		standIn.value = value ?? "";
		standIn.checked = chosen;
		for (const type of ["input", "change"]) standIn.dispatchEvent(new Event(type, { bubbles: true }));
	}

	/**
	 * Focus first, then selection: a radio group moves both or neither, except
	 * onto a segment that is off with a reason, which only takes the focus.
	 *
	 * It focuses even when the value does not change (Home on the already-first
	 * item), because the tab stop has to end up under the finger that just
	 * asked for it. Before this, arrow keys moved the SELECTION while the DOM
	 * focus stayed on the old button — which `tabindex` then turned into -1, so
	 * the focus ring sat on an unselected, unreachable segment.
	 */
	function go(idx: number) {
		const it = items[idx];
		if (it === undefined || locked) return;
		buttons[idx]?.focus();
		choose(it);
	}

	function move(step: 1 | -1) {
		const stops = items.flatMap((it, i) => (reachable(it) ? [i] : []));
		const from = stops.indexOf(items.findIndex((it) => getKey(it) === (at ?? value)));
		// From no stop at all, start at the beginning or the end.
		const to = from >= 0 ? from + step : step === 1 ? 0 : -1;
		go(stops[(to + stops.length) % stops.length] ?? -1);
	}

	$effect(() => {
		const owner = standIn?.form;
		if (!owner) return;
		// Heard in the document's capture phase, before any listener of the
		// caller: a caller that writes `value` in its own reset listener keeps it.
		const doc = owner.ownerDocument;
		const reset = (e: Event) => {
			if (e.target !== owner) return;
			const before = value;
			// After the browser's own reset, and only when no listener cancelled it.
			setTimeout(() => {
				if (!e.defaultPrevented && value === before) value = initial;
			});
		};
		doc.addEventListener("reset", reset, true);
		return () => doc.removeEventListener("reset", reset, true);
	});

	function handleKeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		// The caller's handler goes first and may take the key with preventDefault().
		onkeydown?.(e);
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		// Left and Right follow the writing direction; Up and Down do not.
		const next = ref && isRtl(ref) ? "ArrowLeft" : "ArrowRight";
		if (e.key === next || e.key === "ArrowDown") {
			e.preventDefault();
			move(1);
		} else if (e.key.startsWith("Arrow")) {
			e.preventDefault();
			move(-1);
		} else if (e.key === "Home") {
			e.preventDefault();
			go(items.findIndex((it) => !getDisabled(it)));
		} else if (e.key === "End") {
			e.preventDefault();
			go(items.findLastIndex((it) => !getDisabled(it)));
		}
	}
</script>

<div
	bind:this={ref}
	use:slidingIndicator={{ selected: '[data-state="on"]', key: value }}
	data-slot="segmented-control"
	data-size={size}
	data-variant={variant}
	data-readonly={locked ? "" : undefined}
	data-invalid={bad ? "" : undefined}
	data-stretch={stretch ? "" : undefined}
	role={isTabs ? "tablist" : "radiogroup"}
	aria-label={ariaLabel}
	aria-readonly={locked ? "true" : undefined}
	aria-required={needed ? "true" : undefined}
	onkeydown={handleKeydown}
	class={cn(
		SEGMENT_TRACK_BASE,
		SEGMENT_TRACK_SIZE[size],
		stretch ? SEGMENT_TRACK_LAYOUT.stretch : SEGMENT_TRACK_LAYOUT.hug,
		plain && SEGMENT_CHIP_PLAIN,
		// Read-only dashes the edge, as on the radio; invalid is a double edge
		// in forced colours, which take the red away.
		locked && "border-dashed",
		bad && "border-severity-critical-accent forced-colors:border-[3px] forced-colors:border-double",
		className
	)}
	{...restProps}
	id={fa?.id ?? restProps.id}
	aria-labelledby={labelledBy}
	aria-describedby={fa ? fa["aria-describedby"] : describedBy}
	aria-invalid={bad ? "true" : undefined}
	aria-disabled={allOff ? "true" : restProps["aria-disabled"]}
	data-disabled={allOff ? "" : undefined}
>
	<span data-slot="segment-indicator" aria-hidden="true" class={cn(SEGMENT_INDICATOR, SEGMENT_CORNER[size])}></span>
	{#if formName || needed || field}
		<!-- `defaultChecked` beside `checked`, so a form reset leaves it to the value. -->
		<input
			bind:this={standIn}
			data-slot="segmented-control-stand-in"
			type="checkbox"
			name={formName}
			value={value ?? ""}
			checked={chosen}
			defaultChecked={chosen}
			class="sr-only"
			aria-hidden="true"
			tabindex="-1"
			{form}
			required={needed && !locked}
			disabled={off}
			onfocus={focusStop}
		/>
	{/if}
	{#if reasoned}
		<span
			bind:this={bubble}
			popover="manual"
			data-slot="segment-reason-bubble"
			aria-hidden="true"
			class={SEGMENT_REASON_LAYER}><span class={SEGMENT_REASON}></span></span
		>
	{/if}
	{#each items as it, i (getKey(it))}
		{@const key = getKey(it)}
		{@const label = getLabel(it)}
		{@const selected = key === value}
		{@const why = getDisabled(it)}
		{@const reason = !off && typeof why === "string" ? why : ""}
		{@const Icon = getIcon?.(it) as Component<{ class?: string; "aria-hidden"?: "true" }> | undefined}
		{@const { icon, testId } = it as SegmentedOption}
		<button
			bind:this={buttons[i]}
			type="button"
			role={isTabs ? "tab" : "radio"}
			aria-checked={isTabs ? undefined : selected}
			aria-selected={isTabs ? selected : undefined}
			aria-label={iconOnly ? label : undefined}
			aria-disabled={reason ? "true" : undefined}
			aria-describedby={reason ? `${uid}-${i}` : undefined}
			title={iconOnly ? label : undefined}
			data-disabled={why ? "" : undefined}
			disabled={off || why === true}
			data-value={key}
			data-state={selected ? "on" : "off"}
			data-testid={testId}
			tabindex={i === focusIndex ? 0 : -1}
			onfocus={() => (at = key)}
			onblur={() => (at = null)}
			onclick={(e) => {
				// A tap focuses no button in Safari, and the focus reads the reason.
				if (reason) e.currentTarget.focus();
				choose(it);
			}}
			style:--_segment-room={rooms[i]}
			style:--_segment-two={stretch && hasIcon(it) ? besideGlyph(label) : undefined}
			style:--_segment-word={stretch && hasLock(it) ? `${wordRoom(label).toFixed(2)}em` : undefined}
			class={cn(
				SEGMENT_BASE,
				SEGMENT_SIZE[size],
				stretch && SEGMENT_STRETCH,
				stretch && (mayDivide(label) ? SEGMENT_DIVIDED : SEGMENT_WHOLE),
				stretch && SEGMENT_STRETCH_PAD[size],
				// `lens` (deprecated) spread its segments evenly inside a track
				// the caller widens (`w-full sm:w-auto`), as it did on main.
				// Under a finger that track is full, so the room beside a label is
				// a minimum there too: three words stay on one line.
				isTabs && !stretch && "flex-1 pointer-coarse:px-(--segment-px,0.75rem)",
				iconOnly && SEGMENT_ICON[size],
				selected ? SEGMENT_ON : SEGMENT_OFF,
				locked && !selected && "not-disabled:hover:text-ink-500",
				reason && SEGMENT_REASONED
			)}
		>
			{#if Icon}<Icon class="size-4" aria-hidden="true" />{:else if icon && !getIcon}{@render icon(key)}{:else if hasLock(it)}<LockIcon
					data-slot="segment-lock"
					aria-hidden="true"
				/>{#if stretch}<LockIcon data-slot="segment-lock-corner" strokeWidth={3} aria-hidden="true" />{/if}{/if}
			<!-- `iconOnly` shows the glyph alone; the label is the button's
			     accessible name and its `title`, so it still reads and hovers. -->
			{#if !iconOnly}<span data-slot="segment-label" data-label={label} class={cn(SEGMENT_LABEL, stretch && hasIcon(it) && SEGMENT_BESIDE)}>{label}</span>{/if}
			<!-- Hidden from the name, read as the description; the bubble shows it. -->
			{#if reason}<span id="{uid}-{i}" data-slot="segment-reason" hidden>{reason}</span>{/if}
		</button>
	{/each}
</div>
<!-- No live region: the guard has already spoken this sentence. -->
{#if problem !== null}
	<p id="{uid}-e" data-slot="segmented-control-error" class="mt-1.5 text-meta text-severity-critical-text">{problem}</p>
{/if}
