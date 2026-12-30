<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes, HTMLInputAttributes } from "svelte/elements";
	import type { NumberFormat } from "../../../engines/number/index.js";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";
	import type { Verdict } from "../smart-field/timing.js";
	import type { NumberMessages } from "./messages.js";
	import type { NumberFieldSteppers } from "./steppers.js";

	/** What `onStateChange` tells, in the words of the smart fields' `SmartFieldState`. */
	export interface NumberFieldState {
		/**
		 * What stands in the field: `valid` is a number, `partial` a lone sign or mark, `malformed` a
		 * text that is no number, `invalid` a number the field does not take (`commitBehavior="validate"`).
		 */
		verdict: Exclude<Verdict, "unusual">;
		/** The number a finished entry would become; `null` while the text is none. Runs ahead of `value`. */
		parsed: number | null;
		/** What a form would post: the plain number (`1234.5`), or the text as typed while it is no number. */
		canonical: string;
		/** The field marks itself invalid. */
		invalid: boolean;
		/**
		 * The person changed something, half-typed and autofill too (a smart field leaves autofill out).
		 * Clean again after a form reset and when `value` changes from outside: another record is there.
		 */
		dirty: boolean;
		/** The person is in the field. */
		focused: boolean;
		/**
		 * An entry was no number and the last number is back; true until the person returns to the
		 * field, or a held submit or a new value answers it. Not a smart field's `refusing`, which is a
		 * key turned away for a moment.
		 */
		dropped: boolean;
	}

	type Native = Omit<
		HTMLInputAttributes,
		"value" | "defaultValue" | "type" | "role" | "min" | "max" | "step" | "size" | "width" | "inputmode" | "children"
	>;

	export type NumberFieldProps = WithElementRef<Native, HTMLInputElement> & {
		/**
		 * The number; `null` while empty. Bindable. It changes when an entry is finished (leaving the
		 * field, Enter, a step), never on a half-typed `1,`. A percentage is its fraction: 0.42 shows 42 %.
		 */
		value?: number | null;
		/** Fires after the user changed `value`, on every step of a held button too. */
		onValueChange?: (value: number | null) => void;
		/** Fires once when a change is finished: leaving the field, Enter, releasing a button or an arrow key. Save here. */
		onCommit?: (value: number | null) => void;
		/** Tells the field's state at the start and on every change of it, while typing too: for a form's own check or its unsaved changes. */
		onStateChange?: (state: NumberFieldState) => void;
		/** The smallest value; 0 also takes the sign away. Steps count from here. */
		min?: number;
		/** The largest value. */
		max?: number;
		/**
		 * What an arrow key or a button adds (1, for a percentage one point). Set, it is also the grid
		 * every value stands on: with 0.25, a typed 1.3 becomes 1.25. Left out, any fraction may be typed
		 * and stays as it is; `format.maximumFractionDigits` rounds it.
		 */
		step?: number;
		/** What Shift with an arrow key and the page keys add; ten steps by default. */
		largeStep?: number;
		/** How the number is written: fraction digits, grouping, `style: "percent"` or a `unit`. Money is MoneyField. */
		format?: NumberFormat;
		/** A unit after the number (`h`, `kg`): shown and read out, never part of the value. */
		unit?: string;
		/** Where the step buttons stand. Default: the app's `numberSteppers`, else `auto`. */
		steppers?: NumberFieldSteppers;
		/** A number the field does not take: `clamp` (default) sets the nearest allowed one and says so, `validate` keeps it and marks the field invalid. */
		commitBehavior?: "clamp" | "validate";
		/** The mouse wheel steps the focused field. Default false: scrolling a form never changes a value. */
		wheel?: boolean;
		/** The side the number stands on; default `start`, centred between split buttons. */
		align?: "start" | "end";
		/** Marks the value wrong: `aria-invalid`, the critical edge and mark. */
		invalid?: boolean;
		/** Control height on the size map; default `md`. */
		size?: ControlSize;
		/** Caps the width by content type. Default: the column's width in a `Field` or `FieldGroup`, else the number's own. On a phone a number in one of them fills its column either way. */
		width?: FieldWidth;
		/** Content before the number: an icon or a short label. Not focusable. */
		leading?: Snippet;
		/** Props of the frame. `class`, `style` and `hidden` given to NumberField land on the frame as well. */
		frameProps?: HTMLAttributes<HTMLDivElement>;
		/** Overrides the component's own words. */
		messages?: Partial<NumberMessages>;
	};

	type Look = "trailing" | "split" | "stacked";
	/** The look for a fine pointer and for a finger. */
	const LOOKS: Record<Exclude<NumberFieldSteppers, "none">, readonly [fine: Look, coarse: Look]> = {
		auto: ["trailing", "split"],
		trailing: ["trailing", "trailing"],
		split: ["split", "split"],
		stacked: ["stacked", "split"],
	};

	/** The room a look takes from the field's own width: a pair or a column of buttons, or two tiles as high as the field. */
	const ROOM: Record<Look, string> = {
		trailing: "[--_steps:3.5rem]",
		stacked: "[--_steps:1.5rem]",
		split: "[--_tiles:1]",
	};
	const ROOM_COARSE: Record<Look, string> = {
		trailing: "pointer-coarse:[--_steps:5.5rem]",
		stacked: "",
		split: "pointer-coarse:[--_steps:0rem] pointer-coarse:[--_tiles:1]",
	};
	/** From the frame's padding to the 4 px a button keeps from the edge, per size. */
	const INSET: Record<ControlSize, string> = { sm: "0.375rem", md: "0.5rem", lg: "0.75rem", xl: "1rem" };

	/**
	 * Input's wrappers step aside, so the number, its unit, the status mark and the buttons share one
	 * row: the unit follows its number, the mark stands at the end as in every field, before the
	 * buttons. A number runs left to right in every script, its sign first.
	 *
	 * In a column too narrow for the row the number stays whole: the step buttons go first (the arrow
	 * keys still step), then number and unit are set smaller, down to 12 px, then the unit goes. "…"
	 * is left for a number that is wider than its field even then: cut without a mark it would read as
	 * another number. A finger in the field brings the type back to 16 px, or iOS would zoom the page.
	 */
	const ROW = [
		"@container [contain-intrinsic-inline-size:calc(var(--_own)_-_2_*_var(--_in)_-_0.625rem)]",
		"tabular-nums [&>[data-slot=input-leading]]:contents [&>[data-slot=input-trailing]]:contents",
		"[&>[data-slot=input-status]]:order-1 [&_input]:[direction:ltr] [&_input]:text-ellipsis",
		"has-[[data-slot=input-status]]:[--_mark:1.5rem] [--_type:var(--_fit)] pointer-coarse:focus-within:[--_type:1em] [&_input]:text-[length:var(--_type)]",
	].join(" ");

	/** Whole, or gone at once where the room left over (`--_free`) is less than nothing: no width, no hit area. */
	const STEPS_GIVE =
		"max-w-[clamp(0px,var(--_free)*9999,100%)] [clip-path:inset(-0.25rem_clamp(-0.25rem,var(--_free)*-9999,50%))]";
	const UNIT =
		"shrink-0 select-none whitespace-nowrap text-[length:var(--_type)] max-w-[clamp(0px,var(--_unit-free)*9999,100%)] [clip-path:inset(-0.25rem_clamp(-0.25rem,var(--_unit-free)*-9999,50%))]";

	const BUTTON = [
		"relative inline-flex shrink-0 cursor-default touch-manipulation select-none items-center justify-center text-ink-500",
		"transition-colors duration-(--dur-fast) hover:not-aria-disabled:bg-(--_field-plate) hover:not-aria-disabled:text-ink-900 active:not-aria-disabled:bg-[color-mix(in_oklch,currentColor_var(--au-state-press-mix,14%),transparent)]",
		"group-data-readonly/input:hidden aria-disabled:text-ink-300 forced-colors:aria-disabled:text-[GrayText]",
	].join(" ");
	/** `--_h` is the control's height at this size, so a row or density scope moves the buttons with the field. */
	const SHAPE: Record<Look, string> = {
		trailing:
			"h-[calc(var(--_h)-0.5rem)] w-7 rounded-md after:absolute after:inset-x-0 after:-inset-y-1 pointer-coarse:w-11 [&_svg]:size-4",
		split:
			"size-[calc(var(--_h)-0.5rem)] rounded-md bg-(--_field-plate) text-ink-700 after:absolute after:-inset-1 [&_svg]:size-4",
		stacked: "h-[calc((var(--_h)-0.5rem)/2)] w-6 rounded-sm [&_svg]:size-3.5",
	};
</script>

<!--
@component
A number typed in the reader's own language, with step buttons that fit the pointer. The frame
(`data-slot="number-field"`, `class`) is Input's, with its states; the native input inside
(`data-slot="input-input"`, `ref` and the native attributes) is the form control and posts the
plain number (`1234.5`). Joins the nearest Field.
-->
<script lang="ts">
	import { getContext, onDestroy, onMount, untrack } from "svelte";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronUp from "@lucide/svelte/icons/chevron-up";
	import Diff from "@lucide/svelte/icons/diff";
	import Minus from "@lucide/svelte/icons/minus";
	import Plus from "@lucide/svelte/icons/plus";
	import { announce } from "../../../a11y/announce.js";
	import {
		clampNumber,
		fractionDigits,
		numberCharacter,
		numberParts,
		numberProblem,
		parseNumber,
		stepNumber,
	} from "../../../engines/number/index.js";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { controlHeightVar, resolveControlSize } from "../_shared/control-size.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { messageKey } from "../_shared/message-key.js";
	import type { FieldContext } from "../field/context.svelte.js";
	import { Input } from "../input/index.js";
	import { attachFormData } from "../smart-field/form-data.js";
	import { refusable } from "../smart-field/refusable.js";
	import { refusedMoreEn } from "../smart-field/refused-more.js";
	import { numberMessages } from "./messages.js";
	import { holdSubmits } from "./submit-hold.js";
	import { CLICK_AFTER_MS, HOLD_DELAY_MS, HOLD_REPEAT_MS } from "./timing.js";

	let {
		ref = $bindable(null),
		value = $bindable(null),
		onValueChange,
		onCommit,
		onStateChange,
		min,
		max,
		step,
		largeStep,
		format,
		unit,
		steppers: steppersProp,
		commitBehavior = "clamp",
		wheel = false,
		align,
		invalid,
		size,
		width,
		leading,
		messages,
		class: className,
		style,
		onkeydown,
		onkeyup,
		onfocus,
		onblur,
		...restProps
	}: NumberFieldProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const t = useMessages(numberMessages, () => messages);
	const refusedMore = messageKey("smartField", "refusedMore", refusedMoreEn);
	// Read, not joined: the Input inside is the Field's control.
	const field = getContext<FieldContext | undefined>(Symbol.for("aurora.field"));

	const flag = (v: unknown) => v === true || v === "true" || v === "";
	const locked = $derived(
		flag(restProps.disabled ?? field?.disabled) || flag(restProps.readonly ?? field?.readonly),
	);
	/** Locked, or inside a native disabled fieldset, which no prop tells. */
	const closed = () => locked || !!ref?.matches(":disabled");

	// ── The number and its text ─────────────────────────────────────────────
	const percent = $derived(format?.style === "percent");
	const range = $derived({ min, max, step });
	/** Every digit the value and the bounds have, so what stands there is never another number. */
	const written = $derived.by<NumberFormat>(() => {
		if (format?.maximumFractionDigits !== undefined) return format;
		const digits = Math.max(...[value, min, max, step].map((n) => (n == null ? 0 : fractionDigits(n))));
		const shown = Math.min(12, Math.max(0, digits - (percent ? 2 : 0)));
		return { ...format, maximumFractionDigits: Math.max(shown, format?.minimumFractionDigits ?? 0) };
	});
	const signed = $derived(min === undefined || min < 0);
	const gap = $derived(step ?? (percent ? 0.01 : 1));

	/** What the person is typing; `null` while the field shows its value. */
	let draft = $state<string | null>(null);
	/**
	 * Focused, the number stands without its groups: one digit more in "1.234" would leave the mark in
	 * the wrong place, and the text would mean another number. Every mark in a draft is the person's own.
	 */
	let editing = $state(false);
	/** Focused right now; `editing` follows it once the browser is done focusing. */
	let here = false;
	/** The sign of a number that is read, not typed: the true minus, as every other number of the kit. */
	const signedText = (text: string) => text.replace("-", "\u2212");
	const grouped = $derived(value == null ? "" : signedText(numberParts(value, aurora.locale, written).text));
	const plain = $derived(value == null ? "" : numberParts(value, aurora.locale, { ...written, useGrouping: false }).text);
	const shown = $derived(draft ?? (editing ? plain : grouped));
	// The affix of a number that stands: "1 hour", "2 hours".
	const affix = $derived(numberParts(value ?? 0, aurora.locale, written));
	const suffix = $derived(unit ?? affix.suffix);
	/** A number as it is read out and named in a sentence, with all its digits. */
	const say = (n: number) => {
		const p = numberParts(n, aurora.locale, { ...written, maximumFractionDigits: format?.maximumFractionDigits ?? 12 });
		return [p.prefix, signedText(p.text), unit ?? p.suffix].filter(Boolean).join("\u00A0");
	};

	/** Something stands there that is no number: more than a sign or a mark somebody left behind. */
	const unreadable = (text: string) =>
		read(text).typed === null &&
		[...text.trim()].some((c) => !/^(minus|mark|space)$/.test(numberCharacter(c, aurora.locale) ?? "") && c !== "+");
	/** What a text means: as typed, and as the field takes it. */
	function read(text: string): { typed: number | null; taken: number | null } {
		const own = unit && text.trim().endsWith(unit) ? text.trim().slice(0, -unit.length) : text;
		const typed = parseNumber(own, aurora.locale, { ...format, maximumFractionDigits: undefined });
		let taken = format?.maximumFractionDigits === undefined ? typed : parseNumber(own, aurora.locale, format);
		if (taken !== null && commitBehavior === "clamp") taken = clampNumber(taken, range);
		return { typed, taken };
	}

	const problem = $derived(
		commitBehavior === "validate" && value != null && draft === null ? numberProblem(value, range) : null,
	);
	const problemText = $derived(
		problem === "rangeUnderflow"
			? t.atLeast(say(min ?? 0))
			: problem === "rangeOverflow"
				? t.atMost(say(max ?? 0))
				: problem === "stepMismatch"
					? t.inSteps(say(gap))
					: "",
	);
	/** An unreadable text was dropped: a form does not go off with the last number before somebody looked. */
	let dropped = $state(false);
	/** Enter was held for that text: the next submit goes through. */
	let held = false;
	/** Called by hand as well where a submit may follow in the same task, before any effect. */
	const mark = () => ref?.setCustomValidity(problemText || (dropped ? t.numbersOnly : ""));
	$effect(() => mark());

	/** A reason stands for the value: the Field or FieldGroup that shows it, and the input it is about. */
	let told: { host: Element; of: HTMLElement } | null = null;
	/** The value or its rules moved on without an edit: the reason is no longer true. */
	function moved() {
		if (!told) return;
		const { host, of } = told;
		told = null;
		host.dispatchEvent(new CustomEvent("fieldrefuse-over", { detail: of }));
		host.dispatchEvent(new CustomEvent("fieldproblem", { cancelable: true, detail: { message: null, of } }));
	}
	$effect.pre(() => {
		void [min, max, step, commitBehavior];
		untrack(moved);
	});

	/** The person changed something. */
	let dirty = $state(false);
	/** The value as this field last wrote or saw it; another one came from outside. */
	let known = untrack(() => value ?? null);
	$effect.pre(() => {
		const now = value ?? null;
		untrack(() => {
			if (now === known) return;
			known = now;
			moved();
			dropped = false;
			dirty = draft !== null;
		});
	});
	const report = $derived.by<NumberFieldState>(() => {
		const parsed = draft === null ? (value ?? null) : read(draft).taken;
		const wrong = commitBehavior === "validate" && parsed !== null && numberProblem(parsed, range) !== null;
		return {
			verdict:
				parsed !== null ? (wrong ? "invalid" : "valid") : !draft?.trim() ? "empty" : unreadable(draft) ? "malformed" : "partial",
			parsed,
			canonical: parsed === null ? (draft ?? "") : String(parsed),
			// What Input shows: the field's own word, else its Field's.
			invalid:
				problem !== null ||
				(invalid ?? (restProps["aria-invalid"] == null ? !!field?.invalid : flag(restProps["aria-invalid"]))),
			dirty,
			focused: editing,
			dropped,
		};
	});
	// Told only when something in it changed: a caller may feed the state back into a prop.
	let sent: NumberFieldState | undefined;
	$effect(() => {
		const now = report;
		const before = sent;
		if (before && (Object.keys(now) as (keyof NumberFieldState)[]).every((key) => now[key] === before[key])) return;
		sent = now;
		untrack(() => onStateChange?.(now));
	});

	// ── Changing it ─────────────────────────────────────────────────────────
	/** An event of our own, for the form's listeners: nothing to read from it. */
	let own = false;
	/** `value` changed since the last `onCommit`. */
	let changed = false;
	/** A step wrote the text, so the browser will send no `change` for it. */
	let stepped = false;

	function write(next: number | null) {
		draft = null;
		dropped = false;
		mark();
		take(next);
	}

	/** `value` alone; the text stays as it is. */
	function take(next: number | null) {
		const before = value ?? null;
		if (next === before) return;
		value = next; // a function binding may refuse: read it back
		known = value ?? null;
		mark();
		if (known === before) return;
		changed = true;
		onValueChange?.(known);
		known = value ?? null; // the caller may have put another one in its place
	}

	function tell(name: "input" | "change") {
		own = true;
		ref?.dispatchEvent(new Event(name, { bubbles: true }));
		own = false;
	}

	/**
	 * The reason in the line of the Field or FieldGroup, and spoken. It is about the text that was left, so
	 * it `stays` until the next edit: whoever looks at the next field already still finds it.
	 */
	function explain(event: "fieldrefuse" | "fieldproblem", text: string, speak = true) {
		const host = ref?.closest('[data-slot="field"], [data-slot="field-group"]');
		told = ref && host ? { host, of: ref } : null;
		// Cancelable: the innermost field that shows it takes the event, as from the submit guard.
		ref?.dispatchEvent(new CustomEvent(event, { bubbles: true, cancelable: true, detail: { reason: text, message: text, stays: true } }));
		if (speak) announce(text, { from: ref });
	}

	/**
	 * Read the typed text into `value`; false when it is no number. `later`: the browser still sends its
	 * own `change`, which would clear the reason.
	 */
	function settle(later = false): boolean {
		if (draft === null) return true;
		const { typed, taken } = read(draft);
		const lost = unreadable(draft);
		// The last number stays, and the field says why.
		if (lost) {
			draft = null;
			dropped = true;
			held = false;
			mark();
		} else write(taken);
		const tellWhy = () => {
			if (lost) explain("fieldrefuse", t.numbersOnly);
			else if (taken !== null && taken !== typed && value === taken) explain("fieldrefuse", t.adjusted(say(taken)));
			else if (problemText) explain("fieldproblem", problemText);
		};
		if (later) setTimeout(tellWhy);
		else tellWhy();
		return !lost;
	}

	/** The gesture is over: one `change`, one `onCommit`. */
	function finish() {
		if (stepped) {
			stepped = false;
			tell("change");
			// Focus is not on the field (a finger on a button): say what it became, once.
			if (ref && value != null && ref.ownerDocument.activeElement !== ref) announce(say(value), { from: ref });
		}
		if (!changed) return;
		changed = false;
		onCommit?.(value ?? null);
	}

	const from = () => (draft === null || unreadable(draft) ? (value ?? null) : read(draft).typed);

	/** Add `amount`; false when the value stays. */
	function add(amount: number): boolean {
		const start = from();
		const next = stepNumber(start, amount, range);
		if (next === start) return false;
		put(next);
		return true;
	}

	function put(next: number) {
		dirty = true;
		told = null;
		write(next);
		if (!ref) return;
		ref.value = shown;
		stepped = true;
		tell("input");
	}

	// ── Keys and wheel ──────────────────────────────────────────────────────
	function handleKeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onkeydown?.(e);
		if (e.defaultPrevented || closed() || e.isComposing) return;
		if (e.key === "Enter") {
			// The form would post the last number in place of what stands there: the next Enter sends it.
			if (!settle(true)) {
				e.preventDefault();
				held = true;
			} else dropped = false;
			finish();
			return;
		}
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const large = largeStep ?? gap * 10;
		const by: Record<string, number> = {
			ArrowUp: e.shiftKey ? large : gap,
			ArrowDown: e.shiftKey ? -large : -gap,
			PageUp: large,
			PageDown: -large,
		};
		const amount = by[e.key];
		if (amount !== undefined) add(amount);
		else if (e.key === "Home" && min !== undefined && !e.shiftKey) put(min);
		else if (e.key === "End" && max !== undefined && !e.shiftKey) put(clampNumber(max, range));
		else return;
		e.preventDefault();
	}
	function handleKeyup(e: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onkeyup?.(e);
		if (stepped) finish();
	}
	function handleBlur(e: FocusEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onblur?.(e);
		here = false;
		settle();
		editing = false;
		finish();
	}
	function handleFocus(e: FocusEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onfocus?.(e);
		seen();
		here = true;
		const el = e.currentTarget;
		// After the browser's own focus step: `select()` in Chrome sends this event before it has selected.
		queueMicrotask(() => {
			if (here) dropGroups(el);
		});
	}
	/** Now, not at the next render: the caret and a selection (the Tab key selects all) stay on their digits. */
	function dropGroups(el: HTMLInputElement) {
		editing = true;
		if (el.value === shown || el.readOnly) return;
		const old = el.value;
		const kept = (at: number | null) =>
			[...old.slice(0, at ?? old.length)].filter(
				(c) => shown.includes(c) || /digit|minus/.test(numberCharacter(c, aurora.locale) ?? ""),
			).length;
		const [a, b] = [kept(el.selectionStart), kept(el.selectionEnd)];
		el.value = shown;
		el.setSelectionRange(a, b);
	}
	// Typed and left before the page came alive: no blur will follow.
	onMount(() => {
		if (draft === null || ref?.ownerDocument.activeElement === ref) return;
		settle();
		finish();
	});

	$effect(() => {
		const el = ref;
		if (!wheel || !el) return;
		let rest: ReturnType<typeof setTimeout> | undefined;
		let last = 0;
		const onWheel = (e: WheelEvent) => {
			// With Control it zooms the page.
			if (e.ctrlKey || closed() || !e.deltaY || el.ownerDocument.activeElement !== el) return;
			e.preventDefault();
			// A trackpad sends many small turns for one swipe.
			if (e.timeStamp - last < HOLD_REPEAT_MS) return;
			last = e.timeStamp;
			add(e.deltaY < 0 ? gap : -gap);
			clearTimeout(rest);
			rest = setTimeout(finish, HOLD_DELAY_MS);
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			clearTimeout(rest);
			el.removeEventListener("wheel", onWheel);
		};
	});

	// ── The buttons ─────────────────────────────────────────────────────────
	let holding: ReturnType<typeof setTimeout> | undefined;
	/** This press already stepped, so the click that ends it is not a second step. */
	let pressed = false;
	let forget: ReturnType<typeof setTimeout> | undefined;
	let endPress: (() => void) | undefined;
	const canUp = $derived(!locked && stepNumber(from(), gap, range) > (from() ?? -Infinity));
	const canDown = $derived(!locked && stepNumber(from(), -gap, range) < (from() ?? Infinity));

	function press(e: PointerEvent, amount: number) {
		if (e.button !== 0 || closed()) return;
		endPress?.();
		clearTimeout(forget);
		pressed = false;
		const once = () => {
			pressed = true;
			return !closed() && add(amount);
		};
		const repeat = () => {
			if (once()) holding = setTimeout(repeat, HOLD_REPEAT_MS);
		};
		// A finger may be starting to scroll: it steps on release, or once it has rested.
		if (e.pointerType !== "touch") once();
		holding = setTimeout(repeat, HOLD_DELAY_MS);

		// The release counts wherever it happens, also when the button is gone by then.
		const doc = (e.currentTarget as Element).ownerDocument;
		const end = () => {
			clearTimeout(holding);
			doc.removeEventListener("pointerup", end);
			doc.removeEventListener("pointercancel", end);
			endPress = undefined;
			if (pressed) finish();
			forget = setTimeout(() => (pressed = false), CLICK_AFTER_MS);
		};
		doc.addEventListener("pointerup", end);
		doc.addEventListener("pointercancel", end);
		endPress = end;
	}
	function click(amount: number) {
		if (!pressed && !closed()) {
			add(amount);
			finish();
		}
		pressed = false;
	}
	/** The button left the page while it was held: nobody is holding anything. */
	const stopHold = () => () => clearTimeout(holding);
	onDestroy(() => {
		changed = stepped = false;
		moved();
		endPress?.();
		clearTimeout(forget);
	});

	/** A mouse press moves focus into the field, as a native number field does; a finger opens no keypad. */
	function keepFocus(e: MouseEvent) {
		e.preventDefault();
		if (!closed() && matchMedia("(pointer: fine)").matches) ref?.focus({ preventScroll: true });
	}

	function toggleSign() {
		if (!ref || closed()) return;
		ref.focus();
		dropGroups(ref); // the sign joins the text as it is edited
		const text = ref.value;
		const bare = [...text].filter((c) => c !== "+" && numberCharacter(c, aurora.locale) !== "minus").join("");
		ref.value = bare === text ? `-${text}` : bare;
		ref.dispatchEvent(new Event("input", { bubbles: true }));
	}

	// ── The native input ────────────────────────────────────────────────────
	/**
	 * One character at a time. A paste, a drop or a dictated number goes in whole or not at all
	 * (`paste: "whole"`): the characters that fit would make 1012 of "10-12".
	 */
	function refuse(char: string): string | null {
		const kind = numberCharacter(char, aurora.locale);
		if (kind === "minus" && !signed) return t.atLeast(say(min ?? 0));
		return kind || char === "+" || (affix.prefix + suffix).includes(char) ? null : t.numbersOnly;
	}
	function guard(node: HTMLInputElement) {
		const messages = {
			get refusedMore() {
				return refusedMore();
			},
		};
		return refusable(node, { rule: refuse, paste: "whole", messages }).destroy;
	}

	const initial = untrack(() => value);
	$effect(() => {
		const el = ref;
		const form = el?.form;
		if (!el || !form) return;
		const detach = attachFormData(el, () => {
			// What a commit would make of the text, for a submit that leaves no field.
			return { name: el.name, payload: report.canonical };
		});
		// A caller that wrote `value` in its own reset listener keeps it.
		const offReset = onFormReset(
			form,
			() => value,
			(before) => {
				if (value === before) value = initial;
				known = value ?? null;
				draft = null;
				moved();
				changed = stepped = dropped = dirty = false;
			},
		);
		return () => {
			detach();
			offReset();
		};
	});

	/** A submit reads `value`: give it what stands here, and hold it once for a text that is no number. */
	function waits(): boolean {
		if (!ref || closed()) return false;
		if (draft !== null) {
			// Still typing (a form that saves on every key): the text is the person's, `value` follows it.
			if ((ref.getRootNode() as Document | ShadowRoot).activeElement === ref) {
				const { typed, taken } = read(draft);
				if (typed === null && draft.trim()) return true; // a lone sign too: a digit may follow
				take(taken);
				return false;
			}
			settle();
			finish();
		}
		if (dropped && held) seen();
		return dropped;
	}
	function seen() {
		dropped = false;
		mark();
	}
	$effect(() => {
		const input = ref;
		if (!input) return;
		return untrack(() =>
			holdSubmits({
				input,
				waits,
				mark: () => input.setCustomValidity(t.numbersOnly),
				seen,
				explain: (speak) => explain("fieldrefuse", t.numbersOnly, speak),
			}),
		);
	});

	// ── Look ────────────────────────────────────────────────────────────────
	const sz = $derived(resolveControlSize(size));
	const steppers = $derived(steppersProp ?? aurora.numberSteppers ?? "auto");
	const looks = $derived(steppers === "none" ? null : LOOKS[steppers]);
	/** Which pointer sees a look; both are in the page, so nothing changes at hydration. */
	const only = (look: Look) =>
		!looks || looks[0] === looks[1] ? "" : look === looks[0] ? "pointer-coarse:hidden" : "hidden pointer-coarse:inline-flex";
	/** The longest number between two limits, in characters. */
	const most = $derived.by(() => {
		if (min === undefined || max === undefined) return undefined;
		const digits = step === undefined ? 0 : Math.max(0, fractionDigits(step) - (percent ? 2 : 0));
		return Math.max(...[min, max].map((n) => numberParts(n, aurora.locale, format).text.length)) + (digits && digits + 1);
	});
	const chars = $derived(most === undefined ? 7 : Math.max(3, most));
	const prefix = $derived(unit === undefined ? affix.prefix : "");
	const affixChars = $derived(suffix.length + affix.prefix.length);
	/** The room a unit takes, in digits: letters are of no one width as tabular digits are (measured in the same spec). */
	const letters = (text: string) =>
		[...text].reduce((sum, c) => sum + (/[mw%@]/i.test(c) ? 1.6 : /[\p{Lu}]/u.test(c) ? 1.25 : /[\s\p{P}ijltfr]/u.test(c) ? 0.7 : 1.1), 0);
	/** The room a text takes in digits: a point, a comma or a space takes 0.8 of one at most (measured in number-field.spec.ts), a sign a whole one. */
	const room = (text: string) =>
		[...text].reduce((sum, c) => sum + (/^(mark|space)$/.test(numberCharacter(c, aurora.locale) ?? "") ? 0.8 : 1), 0);
	// The groups keep their room while they are not shown, so focus moves nothing.
	const wide = $derived(
		draft !== null ? Math.max(1, room(draft)) : value == null ? Math.max(1, restProps.placeholder?.length ?? 0) : room(grouped),
	);
	/** Where the number stands: beside its unit, centred between two buttons, or where `align` says. */
	const place = $derived.by(() => {
		if (suffix)
			return cn("[&_input]:w-(--_text) [&_input]:flex-initial", align === "end" ? "justify-end" : "[&>span[data-slot=input-status]]:ms-auto");
		if (align === "end") return "[&_input]:text-end rtl:[&_input]:text-start";
		const start = "rtl:[&_input]:text-end";
		if (align || !looks) return start;
		if (looks[0] === "split") return "[&_input]:text-center";
		return cn(start, looks[1] === "split" && "pointer-coarse:[&_input]:text-center");
	});
	const vars = $derived.by(() => {
		const affixRoom = letters(suffix) + letters(prefix);
		const heightVar = controlHeightVar(sz);
		// Beside the number: the gap to its unit, and an icon of the caller with its gap.
		const gaps = (suffix ? 0.25 : 0) + (prefix ? 0.5 : 0) + (leading ? 1.5 : 0);
		// The type that fits is a length by a plain number: a tabular digit is 0.62 em at most.
		const ems = (wide + affixRoom) * 0.62 + 0.25;
		// Between two limits the longest number decides: a press on + never takes the buttons away.
		const longest = Math.max(most ?? 0, wide);
		const steps = `var(--_steps, 0rem) + var(--_tiles, 0) * (2 * ${heightVar} - 1rem)`;
		return [
			`--_h: ${heightVar}`,
			`--_in: ${INSET[sz]}`,
			`--_text: calc(${wide}ch + 0.25em)`,
			// The number's own width: its characters, the unit, the buttons, the paddings and the mark's slot.
			`--_own: calc(max(${Math.max(chars, wide) + affixChars}ch, ${wide + affixRoom}ch + ${gaps}rem) + ${steps} + var(--_sign, 0rem) + 2 * ${INSET[sz]} + 2.5rem)`,
			// What a narrower column leaves over beside the number and its unit (ROW says what gives way).
			`--_beside: calc(${gaps}rem + var(--_mark, 0rem) + var(--_sign, 0rem))`,
			`--_free: calc(100cqi + 2px - ${longest + affixRoom}ch - 0.25em - var(--_beside) - (${steps}))`,
			`--_fit: max(0.75rem, min(1em, (100cqi - var(--_beside)) / ${ems}))`,
			`--_unit-free: calc(100cqi + 2px - ${ems} * 0.75rem - var(--_beside))`,
		].join("; ");
	});
</script>

{#snippet button(up: boolean, look: Look, show: string)}
	{@const amount = up ? gap : -gap}
	{@const id = `${uid}-${look}-${up ? "up" : "down"}`}
	<button
		type="button"
		tabindex="-1"
		{id}
		data-slot={up ? "number-field-increase" : "number-field-decrease"}
		aria-label={up ? t.increase : t.decrease}
		aria-labelledby={field ? `${id} ${field.labelId}` : undefined}
		aria-disabled={(up ? canUp : canDown) ? undefined : "true"}
		class={cn(BUTTON, SHAPE[look], show)}
		onmousedown={keepFocus}
		onpointerdown={(e) => press(e, amount)}
		onpointerleave={() => clearTimeout(holding)}
		oncontextmenu={(e) => e.preventDefault()}
		onclick={() => click(amount)}
		{@attach stopHold}
	>
		{#if look === "stacked"}
			{#if up}<ChevronUp aria-hidden="true" />{:else}<ChevronDown aria-hidden="true" />{/if}
		{:else if up}<Plus aria-hidden="true" />{:else}<Minus aria-hidden="true" />{/if}
	</button>
{/snippet}

{#snippet lead()}
	{#if looks}
		{#each new Set(looks) as look (look)}
			{#if look === "split"}{@render button(false, look, cn("me-auto -ms-(--_in)", STEPS_GIVE, only(look)))}{/if}
		{/each}
	{/if}
	{@render leading?.()}
	{#if signed}
		<button
			type="button"
			tabindex="-1"
			data-slot="number-field-sign"
			aria-label={t.toggleSign}
			aria-disabled={locked ? "true" : undefined}
			class={cn(BUTTON, "-mx-2 hidden size-hit rounded-md pointer-coarse:inline-flex [&_svg]:size-4")}
			onmousedown={(e) => e.preventDefault()}
			onclick={toggleSign}><Diff aria-hidden="true" /></button
		>
	{/if}
	{#if prefix}<span data-slot="number-field-unit" aria-hidden="true" class={UNIT}>{prefix}</span>{/if}
{/snippet}

{#snippet trail()}
	{#if suffix}
		<span data-slot="number-field-unit" aria-hidden="true" class={cn("-ms-1", UNIT)}>{suffix}</span>
	{/if}
	{#if looks}
		{@const end = cn(
			"order-2 -me-(--_in)",
			align !== "end" && "ms-auto [[data-slot=number-field]:has([data-slot=input-status])_&]:ms-0",
			STEPS_GIVE,
		)}
		{#each new Set(looks) as look (look)}
			{#if look === "split"}
				{@render button(true, look, cn(end, only(look)))}
			{:else}
				<span class={cn("inline-flex shrink-0 group-data-readonly/input:hidden", look === "stacked" && "flex-col-reverse", end, only(look))}>
					{@render button(false, look, "")}{@render button(true, look, "")}
				</span>
			{/if}
		{/each}
	{/if}
{/snippet}

<Input
	bind:ref
	{...restProps}
	data-slot="number-field"
	bind:value={
		() => shown,
		(next) => {
			if (own) return;
			draft = String(next ?? "");
			dirty = true;
			told = null; // the edit itself has cleared it
			seen(); // typed over: the text before is history
		}
	}
	role="spinbutton"
	inputmode={!signed && step !== undefined && !written.maximumFractionDigits ? "numeric" : "decimal"}
	autocomplete={restProps.autocomplete ?? "off"}
	spellcheck="false"
	aria-valuenow={value ?? undefined}
	aria-valuemin={min}
	aria-valuemax={max}
	aria-valuetext={value == null ? undefined : say(value)}
	invalid={problem ? true : invalid}
	{size}
	{width}
	leading={(looks && looks.includes("split")) || signed || leading || affix.prefix ? lead : undefined}
	trailing={looks || suffix ? trail : undefined}
	class={cn(
		ROW,
		looks && ROOM[looks[0]],
		looks && (looks[0] !== looks[1] || looks[1] === "trailing") && ROOM_COARSE[looks[1]],
		signed && "pointer-coarse:[--_sign:2.25rem]",
		// foundations.css asks for the first two by name before it fills a column.
		!width && "w-(--_own) max-w-full min-w-(--_number-fill,0px)",
		place,
		className,
	)}
	style={[vars, style].filter(Boolean).join("; ")}
	onkeydown={handleKeydown}
	onkeyup={handleKeyup}
	onfocus={handleFocus}
	onblur={handleBlur}
	{@attach guard}
/>
