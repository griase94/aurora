<script lang="ts" module>
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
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
	import { isRtl, slidingIndicator } from "./sliding-indicator.js";
	import LockIcon from "@lucide/svelte/icons/lock";
	import "./segmented-control.css";

	export type SegmentedOption = {
		value: string;
		label: string;
		/**
		 * Off. A string is the reason: the segment then stays within reach of the arrow keys, so a
		 * keyboard or a screen reader can find out why, and shows it as its tooltip. Either way the
		 * segment draws a lock before its label, unless it has an `icon`, shows a glyph only, or every
		 * option is off.
		 */
		disabled?: boolean | string;
		/**
		 * Optional Svelte snippet rendered inside the segment button, BEFORE
		 * the label. Used by C2 YearSwitcher to put a lock icon inside each
		 * closed-year segment (UI-009, C2-5). The snippet receives the
		 * option's `value` so a single shared snippet can serve every
		 * option that needs an icon. Keep icons aria-hidden so the
		 * segment's accessible name (from `label`) stays clean for SR.
		 */
		icon?: Snippet<[string]>;
		/**
		 * Per-option `data-testid`, rendered on the segment button. Without it
		 * every migrated callsite would have to rebuild the track by hand just
		 * to keep the ids its tests already address.
		 */
		testId?: string;
	};

	/** @deprecated Use `size`, `iconOnly` and `stretch`. */
	export type SegmentedVariant = "default" | "lens" | "gate" | "field" | "icons";

	/**
	 * A radiogroup needs a name, and the type says so: the native
	 * `aria-label`, the alias until the next major version, or `aria-labelledby` pointing at a
	 * visible label (GateLine names its track by its own heading).
	 */
	export type SegmentedName =
		| { "aria-label": string; ariaLabel?: string; "aria-labelledby"?: string }
		| { "aria-label"?: undefined; ariaLabel: string; "aria-labelledby"?: string }
		| { "aria-label"?: undefined; ariaLabel?: undefined; "aria-labelledby": string };

	export type SegmentedControlProps = SegmentedName & WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "onchange">
	> & {
		/** The segments, in order, each with its value and label. */
		options: SegmentedOption[];
		/** The selected option's value; bindable. */
		value: string;
		/**
		 * The whole control is off: nothing can be chosen, the value stays readable. The track
		 * loses its ground, so it does not look like one that waits for a choice. No segment is within
		 * reach of the keys then, so the reason of an option is not told either: say beside the control why
		 * all of it is off.
		 */
		disabled?: boolean;
		/** Fires with the newly selected value (the kit's one value API). */
		onValueChange?: (value: string) => void;
		/** @deprecated Use `onValueChange`. */
		onChange?: (value: string) => void;
		/** @deprecated Use the native `aria-label`. */
		ariaLabel?: string;
		/**
		 * `md` (default): standing alone, each segment is as tall as a button
		 * (40 with a mouse, 44 under a finger), the track grows round it
		 * (50 / 54), and inside a row scope (`data-control-scope="row"`) it
		 * draws as `row`. `row`: on one line with buttons, a search or chips,
		 * the track is 44, and 40 from md with a mouse. `sm`: a 36px track for
		 * dense inline use. `field`: one line with an input, a flat 44. All
		 * answer a 44px touch.
		 */
		size?: SegmentSize;
		/**
		 * Glyph-only segments: each option's `icon` shows, its `label` becomes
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

<script lang="ts">
	import { getContext } from "svelte";

	/**
	 * SegmentedControl — one value out of a few (a year, a mode, a payer kind).
	 * A radiogroup with roving tabindex; the selected chip slides between
	 * segments (sliding-indicator.ts), the one motion of the selection family.
	 *
	 * "Choosing a selector" (the Handbuch table): navigation between views is
	 * Tabs; one value of a few is this; several filters at once are
	 * FilterChips; a form choice that needs a description per option is
	 * OptionGrid.
	 */
	let {
		ref = $bindable(null),
		class: className,
		options: optionsProp,
		value = $bindable(),
		disabled = false,
		onValueChange,
		onChange,
		ariaLabel,
		size: sizeProp,
		iconOnly: iconOnlyProp,
		stretch: stretchProp,
		chip,
		variant,
		onkeydown,
		...restProps
	}: SegmentedControlProps = $props();
	const uid = $props.id();

	// The deprecated variants map onto the three knobs; an explicit knob wins.
	// The deprecated `icons` variant was the toolbar switch, so it takes the
	// row height; `field` was a choice in its own row, so it stands alone.
	const size = $derived<SegmentSize>(sizeProp ?? (variant === "icons" ? "row" : "md"));
	const iconOnly = $derived(iconOnlyProp ?? variant === "icons");
	const stretch = $derived(stretchProp ?? (variant === "field" || variant === "gate"));
	const isTabs = $derived(variant === "lens");
	const options = $derived(disabled ? optionsProp.map((o) => ({ ...o, disabled: true })) : optionsProp);
	const allOff = $derived(options.length > 0 && options.every((o) => o.disabled));

	/**
	 * The lock says that a segment is off by itself, the track that all of it is. So it does not
	 * come and go with `disabled` or a fieldset, and a control keeps its width while a form is sent;
	 * and where every option is off, the track says it once, without a lock on each.
	 */
	const someFree = $derived(optionsProp.some((o) => !o.disabled));
	const locked = (opt: SegmentedOption, i: number) =>
		someFree && !iconOnly && !opt.icon && Boolean(optionsProp[i]?.disabled);

	// The app-wide look, by the context's well-known key, as Switch reads its thumb: without the whole context.
	type Looks = { readonly segmentChip?: SegmentChip } | undefined;
	const aurora = getContext<Looks>(Symbol.for("aurora.context"));
	const plain = $derived(
		(chip ??
			(aurora ?? (globalThis as { [k: symbol]: Looks })[Symbol.for("aurora.fallback")])?.segmentChip ??
			SEGMENT_CHIP) === "plain"
	);
	/** What the longest word of each segment asks of a stretched track. */
	const rooms = $derived(
		stretch && !iconOnly
			? segmentRooms(options.map((o, i) => ({ label: o.label, glyph: Boolean(o.icon), lock: locked(o, i) })))
			: []
	);

	function emit(next: string) {
		value = next;
		onValueChange?.(next);
		onChange?.(next);
	}

	let buttons: HTMLButtonElement[] = $state([]);

	/** The segment that holds the focus, by value, so a changed list cannot leave a stale one. */
	let focusedValue = $state<string | null>(null);
	// A button that is switched off under the focus loses it without a `blur` in Chromium.
	$effect(() => {
		if (disabled) focusedValue = null;
	});
	const focusedIndex = $derived(options.findIndex((o) => o.value === focusedValue && o.disabled !== true));

	/**
	 * The roving tab stop. It has to land on an option that CAN take focus, so
	 * it skips a disabled one twice over: when `value` points at a disabled
	 * option, and when `value` matches no option at all. Otherwise the group
	 * would have zero tab stops and be unreachable by keyboard — a `tabindex="0"`
	 * on a disabled button is not a tab stop. While the focus is in the group the
	 * stop is under it, so Tab leaves from a segment that is off with a reason too.
	 */
	const focusIndex = $derived.by(() => {
		if (focusedIndex !== -1) return focusedIndex;
		const chosen = options.findIndex((o) => o.value === value && o.disabled !== true);
		if (chosen !== -1) return chosen;
		const firstEnabled = options.findIndex((o) => !o.disabled);
		if (firstEnabled !== -1) return firstEnabled;
		return Math.max(0, options.findIndex((o) => o.disabled !== true));
	});

	function selectableIndices(): number[] {
		return options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i !== -1);
	}

	/**
	 * Focus first, then selection: a radio group moves both or neither.
	 *
	 * It focuses even when the value does not change (Home on the already-first
	 * option), because the tab stop has to end up under the finger that just
	 * asked for it. Before this, arrow keys moved the SELECTION while the DOM
	 * focus stayed on the old button — which `tabindex` then turned into -1, so
	 * the focus ring sat on an unselected, unreachable segment.
	 */
	function selectIndex(idx: number) {
		const opt = options[idx];
		if (!opt || opt.disabled) return;
		buttons[idx]?.focus();
		if (opt.value !== value) emit(opt.value);
	}

	/** Where an arrow key may stop: every segment but one that is off without a reason. */
	function reachableIndices(): number[] {
		return options.map((o, i) => (o.disabled === true ? -1 : i)).filter((i) => i !== -1);
	}

	/**
	 * One step on. A segment that is off with a reason takes the focus and not
	 * the selection, so the step after it starts from the focus, not the value.
	 */
	function moveSelection(direction: 1 | -1) {
		const indices = reachableIndices();
		if (indices.length === 0) return;
		const currentIdx = focusedIndex === -1 ? options.findIndex((o) => o.value === value) : focusedIndex;
		const currentSlot = indices.indexOf(currentIdx);
		// If current cannot be reached (currentSlot === -1) start from beginning/end
		let nextSlot: number;
		if (currentSlot === -1) {
			nextSlot = direction === 1 ? 0 : indices.length - 1;
		} else {
			nextSlot = (currentSlot + direction + indices.length) % indices.length;
		}
		const nextIdx = indices[nextSlot];
		if (nextIdx === undefined) return;
		if (options[nextIdx]?.disabled) buttons[nextIdx]?.focus();
		else selectIndex(nextIdx);
	}

	function handleKeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		// The caller's handler goes first and may take the key with preventDefault().
		onkeydown?.(e);
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		// Left and Right follow the writing direction; Up and Down do not.
		const next = ref && isRtl(ref) ? "ArrowLeft" : "ArrowRight";
		if (e.key === next || e.key === "ArrowDown") {
			e.preventDefault();
			moveSelection(1);
		} else if (e.key.startsWith("Arrow")) {
			e.preventDefault();
			moveSelection(-1);
		} else if (e.key === "Home") {
			e.preventDefault();
			const firstIdx = selectableIndices()[0];
			if (firstIdx !== undefined) selectIndex(firstIdx);
		} else if (e.key === "End") {
			e.preventDefault();
			const lastIdx = selectableIndices().at(-1);
			if (lastIdx !== undefined) selectIndex(lastIdx);
		}
	}

	function handleClick(opt: SegmentedOption) {
		if (opt.disabled) return;
		if (opt.value !== value) emit(opt.value);
	}
</script>

<div
	bind:this={ref}
	use:slidingIndicator={{ selected: '[data-state="on"]', key: value }}
	data-slot="segmented-control"
	data-size={size}
	data-variant={variant}
	data-stretch={stretch ? "" : undefined}
	role={isTabs ? "tablist" : "radiogroup"}
	aria-label={ariaLabel}
	onkeydown={handleKeydown}
	class={cn(
		SEGMENT_TRACK_BASE,
		SEGMENT_TRACK_SIZE[size],
		stretch ? SEGMENT_TRACK_LAYOUT.stretch : SEGMENT_TRACK_LAYOUT.hug,
		plain && SEGMENT_CHIP_PLAIN,
		className
	)}
	{...restProps}
	aria-disabled={allOff ? "true" : restProps["aria-disabled"]}
	data-disabled={allOff ? "" : undefined}
>
	<span data-slot="segment-indicator" aria-hidden="true" class={cn(SEGMENT_INDICATOR, SEGMENT_CORNER[size])}></span>
	{#each options as opt, i (opt.value)}
		{@const selected = opt.value === value}
		{@const reason = typeof opt.disabled === "string" && opt.disabled ? opt.disabled : undefined}
		<button
			bind:this={buttons[i]}
			type="button"
			role={isTabs ? "tab" : "radio"}
			aria-checked={isTabs ? undefined : selected}
			aria-selected={isTabs ? selected : undefined}
			aria-label={iconOnly ? opt.label : undefined}
			title={iconOnly ? (reason ? `${opt.label}: ${reason}` : opt.label) : reason}
			disabled={opt.disabled === true}
			aria-disabled={reason === undefined ? undefined : "true"}
			data-disabled={opt.disabled ? "" : undefined}
			aria-describedby={reason === undefined ? undefined : `${uid}-reason-${i}`}
			data-value={opt.value}
			data-state={selected ? "on" : "off"}
			data-testid={opt.testId}
			tabindex={i === focusIndex ? 0 : -1}
			onclick={() => handleClick(opt)}
			onfocus={() => (focusedValue = opt.value)}
			onblur={() => (focusedValue = null)}
			style:--_segment-room={rooms[i]}
			style:--_segment-two={stretch && opt.icon ? besideGlyph(opt.label) : undefined}
			style:--_segment-word={stretch && locked(opt, i) ? `${wordRoom(opt.label).toFixed(2)}em` : undefined}
			class={cn(
				SEGMENT_BASE,
				SEGMENT_SIZE[size],
				stretch && SEGMENT_STRETCH,
				stretch && (mayDivide(opt.label) ? SEGMENT_DIVIDED : SEGMENT_WHOLE),
				stretch && SEGMENT_STRETCH_PAD[size],
				// `lens` (deprecated) spread its segments evenly inside a track
				// the caller widens (`w-full sm:w-auto`), as it did on main.
				// Under a finger that track is full, so the room beside a label is
				// a minimum there too: three words stay on one line.
				isTabs && !stretch && "flex-1 pointer-coarse:px-(--segment-px,0.75rem)",
				iconOnly && SEGMENT_ICON[size],
				selected ? SEGMENT_ON : SEGMENT_OFF
			)}
		>
			{#if opt.icon}{@render opt.icon(opt.value)}{:else if locked(opt, i)}<LockIcon
					data-slot="segment-lock"
					aria-hidden="true"
				/>{#if stretch}<LockIcon data-slot="segment-lock-corner" strokeWidth={3} aria-hidden="true" />{/if}{/if}
			<!-- `iconOnly` shows the glyph alone; the label is the button's
			     accessible name and its `title`, so it still reads and hovers. -->
			{#if !iconOnly}<span
					data-slot="segment-label"
					data-label={opt.label}
					class={cn(SEGMENT_LABEL, stretch && opt.icon && SEGMENT_BESIDE)}>{opt.label}</span>{/if}
		</button>
		{#if reason !== undefined}<span id="{uid}-reason-{i}" hidden>{reason}</span>{/if}
	{/each}
</div>
