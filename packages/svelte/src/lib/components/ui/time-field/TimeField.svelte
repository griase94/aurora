<script lang="ts" module>
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { HourCycle } from "../../../engines/date/hour-cycle.js";
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";
	import type { TimeFieldMessages } from "./messages.js";
	import type { TimeFieldChoices } from "./time-options.js";

	type Native = Omit<
		HTMLInputAttributes,
		"value" | "defaultValue" | "type" | "min" | "max" | "step" | "size" | "width" | "children" | "list"
	>;

	export type TimeFieldProps = WithElementRef<Native, HTMLInputElement> & {
		/**
		 * The time as `"HH:mm"`, `""` while there is none. Bindable. It follows the typing as soon as the
		 * text can mean one time only, else when the entry is finished (leaving, Enter, a submit). An entry
		 * the rules refuse leaves it `""` and stays in the field, and is taken once they allow it; a stored
		 * time a rule starts to refuse stays.
		 */
		value?: string;
		/** Fires after the person changed `value`. */
		onValueChange?: (value: string) => void;
		/** The first time allowed, `"HH:mm"`. A `min` after `max` is a night: `22:00` to `06:00`. */
		min?: string;
		/** The last time allowed, `"HH:mm"`. With `allowNextDay` and no `min`, a `max` that is not after the start is on the next day. */
		max?: string;
		/** Minutes between the times allowed, counted from midnight. A time between two of them is never rounded: both neighbours are offered. */
		step?: number;
		/** Arrow keys step the time: a quarter of an hour (or `step`), an hour with Shift and with the page keys. Default true. */
		stepKeys?: boolean;
		/**
		 * The list behind the clock button: `half-hour` (default), `quarter-hour`, `hour`, a distance in
		 * minutes, the times themselves (`["08:00", "12:30"]`), or `none` for a field without the button.
		 */
		choices?: TimeFieldChoices;
		/** Where the list and the arrow keys begin while the field is empty, `"HH:mm"`. Default: now, or the time after `durationFrom`. */
		openAt?: string;
		/** How times are read and written: 12 with AM and PM, or 24. Default: the app's, else the locale's. */
		hourCycle?: HourCycle;
		/** The start this time ends, `"HH:mm"`: the list begins after it, and the field says how long it takes. An end that is not later is a problem. */
		durationFrom?: string;
		/** With `durationFrom`: an end that is not later is on the next day instead of a problem. Default false. */
		allowNextDay?: boolean;
		/** Marks the value wrong: `aria-invalid`, the critical edge and mark. */
		invalid?: boolean;
		/** A form's or a server's error: shown at once, gone with the next edit. */
		error?: string;
		/** A quiet line under a field that stands alone; in a FieldGroup or a Field, theirs. */
		hint?: string;
		/** The hint stays while the field shows an error, which then stands below it: for a hint that says how to fill the field in. In a FieldGroup, the group's. Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepHint?: boolean;
		/** Control height on the size map; default `md`. */
		size?: ControlSize;
		/** Caps the field's width by its content type; default `full` (the column's width). `xs` has no room for a time and its key. */
		width?: Exclude<FieldWidth, "xs">;
		/** What an empty press says under this field, in the form's own words ("When does it begin?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		/** Overrides the component's own words. */
		messages?: Partial<TimeFieldMessages>;
	};

	const HEIGHT: Record<ControlSize, string> = {
		sm: "[--au-control-h-md:var(--au-control-h-sm)]",
		md: "",
		lg: "[--au-control-h-md:var(--au-control-h-lg)]",
		xl: "[--au-control-h-md:var(--au-control-h-xl)]",
	};
</script>

<!--
@component
A time of day, typed the way it comes: `930`, `9:30`, `9pm`, `noon`. Leaving the field writes the
time in the reader's own way. Holds and posts `HH:mm`. `ref` and the native attributes are the
input's, `class`, `style` and `hidden` the wrapper's (`data-slot="time-field"`). Joins the nearest Field.
-->
<script lang="ts">
	import { onMount, tick, untrack } from "svelte";
	import Clock from "@lucide/svelte/icons/clock";
	import { toZoned } from "../../../engines/date/instant.js";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { resolveControlSize } from "../_shared/control-size.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { getFieldLineHost } from "../field-group/field-line.js";
	import { joinField } from "../field/join.js";
	import * as Popover from "../popover/index.js";
	import {
		SmartField,
		SmartSuggestion,
		keepFocus,
		type SmartFieldApi,
		type SmartFieldProps,
		type SmartFieldState,
		type Validation,
	} from "../smart-field/index.js";
	import { accessibleLabelText } from "../smart-field/label-text.js";
	import { timeFieldMessages } from "./messages.js";
	import TimeList from "./TimeList.svelte";
	import { createTimeMask } from "./time-mask.js";
	import { lengthText, openingIndex, stepTime, timeOptions, type TimeOption } from "./time-options.js";
	import {
		displayTime,
		halfOf,
		otherHalf,
		plainTimeOf,
		readTime,
		type TimeReading,
		type TimeRules,
	} from "./time-reading.js";

	let {
		ref = $bindable(null),
		value = $bindable(""),
		onValueChange,
		min,
		max,
		step,
		stepKeys = true,
		choices,
		openAt,
		hourCycle,
		durationFrom,
		allowNextDay = false,
		invalid,
		error,
		hint,
		keepHint,
		size,
		width,
		requiredMessage,
		messages,
		placeholder,
		class: className,
		style,
		hidden,
		...restProps
	}: TimeFieldProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const t = useMessages(timeFieldMessages, () => messages);
	const host = getFieldLineHost();
	// Inside a Field, id, name and the flags come from it; an attribute set here wins.
	const joined = joinField(() => (invalid === undefined ? restProps : { ...restProps, "aria-invalid": invalid }));
	const flag = (v: unknown) => v === true || v === "true" || v === "";
	const own = $derived({ ...restProps, ...(joined?.attrs ?? {}) });
	const id = $derived(own.id ?? `${uid}-time`);
	const name = $derived(own.name ?? undefined);
	const disabled = $derived(joined ? joined.disabled : flag(restProps.disabled));
	const readonly = $derived(joined ? joined.readonly : flag(restProps.readonly));
	const required = $derived(joined ? joined.required : flag(restProps.required));
	const wrong = $derived(joined ? joined.invalid : (invalid ?? flag(restProps["aria-invalid"])));
	const locked = $derived(disabled || readonly);

	const start = $derived(plainTimeOf(durationFrom) || undefined);
	const rules = $derived<TimeRules>({
		locale: aurora.locale,
		hourCycle: hourCycle ?? aurora.hourCycle,
		words: t.words,
		step,
		min,
		max,
		start,
		allowNextDay,
	});
	const show = (time: string) => displayTime(time, rules);
	const now = () => toZoned(aurora.now(), aurora.timeZone).slice(11, 16);

	// ── The value ───────────────────────────────────────────────────────────
	let field = $state<SmartFieldApi>();
	/** The time this field last wrote or was handed; another one came from outside. */
	let known: string = untrack(() => plainTimeOf(value));
	const initial = untrack(() => value ?? "");
	/** The input's text. Bound, so that a change of the rest props never puts the first text back. */
	let text = $state(untrack(() => known));
	/** The person changed the text and the entry is not finished yet. */
	let edited = false;
	/** The value the last `change` event stood for. */
	let settledValue = known;
	/** The time the person's last entry named, where only a rule refuses it. */
	let refused = "";

	/** Text the field wrote itself: no edit, no undo step. */
	function put(time: string, keep = false) {
		edited = false;
		refused = "";
		field?.reseed(show(time), { keep });
		// A time a rule refuses comes back as its text, and the form posts `text`.
		text = time;
	}

	$effect(() => {
		const next = plainTimeOf(value);
		untrack(() => {
			if (next === known) return;
			known = settledValue = next;
			put(next);
		});
	});

	// Another locale or clock: the same time, written anew before the mask reads the old text.
	// svelte-ignore state_referenced_locally
	let writtenBy = rules;
	$effect.pre(() => {
		const next = rules;
		untrack(() => {
			const before = writtenBy;
			writtenBy = next;
			if (next.locale === before.locale && next.hourCycle === before.hourCycle) return;
			const raw = field?.getRaw();
			if (!raw) return;
			const time = readTime(raw, before).time;
			const written = time ? show(time) : raw;
			if (written === raw) return;
			field?.reseed(written, { keep: true });
			// As in `put`: the time the field holds is what the form posts.
			if (time && time === known) text = time;
		});
	});

	/** The event on its way is this field's own. */
	let telling = false;
	function tell(type: "input" | "change") {
		telling = true;
		ref?.dispatchEvent(new Event(type, { bubbles: true }));
		telling = false;
	}
	/** An edit whose `input` event is still to be sent. */
	let unsent = false;
	/** The browser's own `input` event is on its way up: the edit needs no second one. */
	let native = false;
	function tellInput() {
		if (!unsent) return;
		unsent = false;
		tell("input");
	}

	function write(next: string) {
		if (next === known) return;
		const before = value ?? "";
		value = next;
		// A caller may refuse the write: what stands there now is the value.
		const after = value ?? "";
		known = plainTimeOf(after);
		if (after !== before) onValueChange?.(after);
		// A refused "" leaves the text for the person to mend.
		if (known !== next && next !== "") queueMicrotask(() => put(known));
	}

	function take(r: TimeReading, finished: boolean) {
		refused = r.problem === null ? "" : (r.time ?? "");
		const fits = r.time !== null && r.problem === null;
		// What the next key may still change waits; the rest is a time that fits, or none.
		if (r.raw.trim() !== "" && !finished && (r.growing || (fits && r.open))) return;
		write(fits ? r.time! : "");
	}

	// A rule moved (a bound, the steps, the start) and the time it refused fits now. Nobody will
	// come back to this field, which shows a good time, so its value cannot wait for another edit.
	$effect(() => {
		const next = rules;
		// A locked field changes nothing; it is asked again once it is open.
		if (locked) return;
		untrack(() => {
			// An entry on its way is read by the new rules when it is finished.
			if (!refused || edited || !field) return;
			const r = readTime(field.getRaw(), next);
			if (r.time === null || r.problem !== null) return;
			const before = known;
			write(r.time);
			if (known === r.time) put(known, true);
			if (known === before) return;
			settledValue = known;
			tell("input");
			tell("change");
		});
	});

	/** The entry is over: what it means is the value now. */
	function finish() {
		if (edited && field) {
			edited = false;
			const r = readTime(field.getRaw(), rules);
			take(r, true);
			// Typed while a rule still refused it: SmartField posts the text until it is written anew.
			if (known && r.time === known && text !== known) put(known, true);
		}
		tellInput();
		if (known === settledValue) return;
		settledValue = known;
		tell("change");
	}

	/** An event of the person's own is being handled, and whether its edit was followed. */
	let typing = false;
	let followed = false;

	function follow(r: TimeReading) {
		followed = edited = true;
		take(r, false);
		if (native) return;
		// The mask types for the browser, which then sends no event of its own.
		unsent = true;
		queueMicrotask(tellInput);
	}

	function onEdit(_text: string, v: Validation<TimeReading>) {
		const r = v.parsed;
		// A refused time written the field's own way as the field is left: the same entry still.
		if (!r || (!typing && r.problem !== null && refused !== "" && r.time === refused)) return;
		follow(r);
	}

	/**
	 * An edit that means the same time ("9:30", then "a") is no change to SmartField, yet may
	 * settle the value. Seen on the person's own events alone: a reset, another clock or a value
	 * from outside write the text too.
	 */
	function followTyping(el: HTMLInputElement) {
		let before = "";
		/** Of the keys only undo and redo write by themselves; the others come back as an edit. */
		const quiet = (e: Event) => e instanceof KeyboardEvent && !e.ctrlKey && !e.metaKey;
		const begin = (e: Event) => {
			if (telling || quiet(e)) return;
			before = field?.getRaw() ?? "";
			typing = true;
			followed = false;
		};
		// Added after SmartField's own listeners, so the text is read by now.
		const end = (e: Event) => {
			// Composed text is read a task later.
			if (e.type === "compositionend") setTimeout(read);
			else if (!quiet(e)) read();
		};
		const read = () => {
			if (!typing) return;
			typing = false;
			const raw = field?.getRaw() ?? "";
			if (!followed && raw !== before) follow(readTime(raw, rules));
		};
		const types = ["beforeinput", "input", "paste", "drop", "compositionend", "keydown"];
		for (const type of types) {
			el.addEventListener(type, begin, true);
			el.addEventListener(type, end);
		}
		return () => {
			for (const type of types) {
				el.removeEventListener(type, begin, true);
				el.removeEventListener(type, end);
			}
		};
	}

	onMount(() => {
		const el = ref;
		// Typed and left before the page woke up: no leave will follow.
		if (edited && document.activeElement !== el) {
			finish();
			if (known) put(known, true);
		}
		if (!el) return;
		// Dictation, autofill, a cut: at the input, capture runs before the mask reads the text.
		const heard = () => {
			if (telling) return;
			native = true;
			setTimeout(() => (native = false));
		};
		el.addEventListener("input", heard, true);
		const offTyping = followTyping(el);
		const offHeard = () => {
			el.removeEventListener("input", heard, true);
			offTyping();
		};
		const form = el.form;
		if (!form) return offHeard;
		// Before any submit handler reads the value; the guard finishes the text itself.
		form.addEventListener("submit", finish, true);
		const offReset = onFormReset(
			form,
			() => value,
			(before) => {
				if (value === before) value = initial;
				known = settledValue = plainTimeOf(value);
				put(known);
			}
		);
		return () => {
			form.removeEventListener("submit", finish, true);
			offHeard();
			offReset();
		};
	});

	// ── What the text says ──────────────────────────────────────────────────
	const mask = $derived(createTimeMask(rules, t));
	let engine = $state.raw<SmartFieldState<TimeReading> | null>(null);
	/** The reading of the text on screen; before the first state, of the value. */
	const reading = $derived(engine?.parsed ?? null);
	const focused = $derived(engine?.focused ?? false);

	const lasts = (o: { minutes: number | null; nextDay: boolean }) =>
		o.minutes === null ? "" : [lengthText(o.minutes, aurora.locale), o.nextDay ? t.nextDay : ""].filter(Boolean).join(", ");

	function problemOf(r: TimeReading): string | undefined {
		switch (r.problem) {
			case "impossible":
				return t.noSuchTime;
			case "unknown":
				return t.notRead;
			case "min":
				return t.notBefore(show(plainTimeOf(min)));
			case "max":
				return t.notAfter(show(plainTimeOf(max)));
			case "start":
				return t.afterStart(show(start ?? ""));
			case "step":
				return t.inSteps(lengthText(step ?? 0, aurora.locale));
			default:
				// A word somebody left half-typed.
				return r.partial && !r.time ? t.notRead : undefined;
		}
	}

	/** "9:30" says nothing new to somebody who typed 09:30. */
	const bare = (text: string) => text.trim().replace(/^0(?=\d)/, "").toLowerCase();

	function validate(raw: string): Validation<TimeReading> {
		const r = readTime(raw, rules);
		if (raw.trim() === "") return { verdict: "empty", progress: NaN, parsed: r };
		const whole = r.time !== null && !r.partial && r.problem === null;
		const time = r.time ? show(r.time) : "";
		const length = whole ? lasts(r) : "";
		return {
			// Never scolded for a time that is still being typed.
			verdict: whole ? "valid" : r.partial || r.growing ? "partial" : r.problem === "unknown" ? "malformed" : "invalid",
			progress: r.progress,
			canonical: whole ? r.time! : undefined,
			parsed: r,
			// The neighbours on offer say it better than a sentence.
			problem: r.offers.length ? undefined : problemOf(r),
			confirmation: length || undefined,
			confirmationTone: "idle",
			announce: whole ? [time, length].filter(Boolean).join(", ") : undefined,
			progressText:
				!whole || r.growing
					? undefined
					: [bare(time) === bare(raw + r.ghost) ? "" : time, length].filter(Boolean).join(", ") || undefined,
			suggestion: r.offers.length ? { kind: "chip", value: r.offers.join(" "), confident: false, blocking: true } : null,
		};
	}

	const offers = $derived(
		(reading?.offers ?? []).map((time) => ({ value: time, label: show(time) }))
	);
	const offerLead = $derived(reading?.problem === "step" ? t.inSteps(lengthText(step ?? 0, aurora.locale)) : t.meant);

	/** Put a whole time into the field as the person's own act. */
	function choose(time: string, rest = true) {
		const text = show(time);
		if (field?.getRaw() !== text) field?.replace(text, undefined, undefined, { rest });
		else edited = true;
		if (rest) finish();
	}

	function takeGhost() {
		if (reading?.time) choose(reading.time);
	}

	// ── Keys ────────────────────────────────────────────────────────────────
	let sayTimer: ReturnType<typeof setTimeout> | undefined;
	let ticks = $state(0);
	let ticked = $state<"up" | "down">("up");
	onMount(() => () => clearTimeout(sayTimer));

	const DIRECTION: Record<string, 1 | -1> = { ArrowUp: 1, ArrowDown: -1, PageUp: 1, PageDown: -1 };

	function onkeydown(e: KeyboardEvent) {
		if (locked || e.isComposing || !field) return;
		if (e.key === "Enter") return finish();
		if (e.altKey && e.key === "ArrowDown" && hasList) {
			e.preventDefault();
			openList("input");
			return;
		}
		const dir = DIRECTION[e.key];
		if (!dir || !stepKeys || e.altKey || e.metaKey || e.ctrlKey) return;
		e.preventDefault();
		const raw = field.getRaw();
		const from = readTime(raw, rules).time;
		if (raw.trim() && !from) return;
		const next = stepTime(from, dir, e.shiftKey || e.key.startsWith("Page"), {
			step,
			min,
			max,
			start,
			allowNextDay,
			openAt,
			now: now(),
		});
		if (!next) return;
		if (next.time !== from || show(next.time) !== raw) {
			// A step is no decision yet: more of them may follow.
			choose(next.time, false);
			ticked = dir > 0 ? "up" : "down";
			ticks++;
			// A held key is heard once, for the time it stopped at.
			clearTimeout(sayTimer);
			sayTimer = setTimeout(() => {
				const r = field ? readTime(field.getRaw(), rules) : null;
				if (r?.time) field?.say([show(r.time), lasts(r)].filter(Boolean).join(", "));
			}, 250);
		}
		if (next.wall) {
			const at = show(next.wall.time);
			field.refuseNow("", { start: t.afterStart, min: t.notBefore, max: t.notAfter }[next.wall.rule](at));
		}
	}

	// ── The half of the day, for a finger ───────────────────────────────────
	let coarse = $state(false);
	onMount(() => {
		const mq = window.matchMedia?.("(pointer: coarse)");
		if (!mq) return;
		const read = () => (coarse = mq.matches);
		read();
		mq.addEventListener?.("change", read);
		return () => mq.removeEventListener?.("change", read);
	});
	/** The number pad has no letters: on the 12-hour clock a key in the field switches the half. */
	const half = $derived(
		coarse && focused && !locked && rules.hourCycle === 12 && reading?.time ? reading.time : null
	);

	// ── The list ────────────────────────────────────────────────────────────
	const hasList = $derived(choices !== "none" && !locked);
	let open = $state(false);
	let trigger = $state<HTMLElement | null>(null);
	let list = $state<HTMLElement | null>(null);
	let options = $state.raw<TimeOption[]>([]);
	let opensAt = $state(0);
	let fieldName = $state("");
	/** Where the focus goes when the list closes: back to where it came from. */
	let backTo: "input" | "trigger" = "trigger";

	/** The field's name, from its label or its own attributes. */
	function readName() {
		const label = own["aria-label"];
		const by = own["aria-labelledby"]?.split(/\s+/).map((it) => document.getElementById(it)) ?? [];
		const labels = by.length ? by : [...(ref?.labels ?? [])];
		fieldName = label || labels.map((el) => (el ? accessibleLabelText(el) : "")).filter(Boolean).join(" ");
	}
	onMount(readName);

	function prepare() {
		readName();
		options = timeOptions(choices, { step, min, max, start, allowNextDay });
		opensAt = openingIndex(options, { value: reading?.time ?? known, openAt, now: now(), start, min, max });
	}
	function openList(from: "input" | "trigger") {
		backTo = from;
		open = true;
	}
	$effect.pre(() => {
		if (open) untrack(prepare);
	});
	$effect(() => {
		if (open && !hasList) open = false;
	});

	function pick(time: string) {
		// Under a finger the keyboard would come up over a field that is done.
		backTo = coarse ? "trigger" : "input";
		open = false;
		choose(time);
		if (backTo === "input") void tick().then(() => field?.focus());
	}

	// ── The input's attributes ──────────────────────────────────────────────
	const typingHintId = `${uid}-typing`;
	const triggerHintId = `${uid}-for`;
	const described = $derived(
		[
			...new Set(
				[
					...(own["aria-describedby"] ?? "").split(/\s+/),
					host ? host.hintId : `${id}-line`,
					locked ? "" : typingHintId,
				].filter(Boolean)
			),
		].join(" ")
	);
</script>

{#snippet offerRow()}
	<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-700" data-slot="time-field-offers">
		<span class="flex-none">{offerLead}:</span>
		<SmartSuggestion kind="starters" for={id} items={offers} onpick={(time) => choose(time)} />
	</div>
{/snippet}

{#snippet trail()}
	{#if half}
		{@const next = otherHalf(half)}
		<button
			type="button"
			use:keepFocus
			tabindex="-1"
			aria-label={t.switchPeriod({ now: halfOf(half, rules), next: halfOf(next, rules) })}
			data-slot="time-field-period"
			class="time-period grid h-full min-w-[min(2.75rem,44px)] place-items-center px-1.5 text-body font-semibold text-ink-700 focus-visible:focus-ring focus-visible:outline-offset-[-2px]!"
			onclick={() => choose(next, false)}
		>
			<span class="rounded-inner bg-secondary px-1.5 py-0.5">{halfOf(half, rules)}</span>
		</button>
	{/if}
	{#if choices !== "none" && !readonly}
		<Popover.Root bind:open>
			<Popover.Trigger
				bind:ref={trigger}
				{disabled}
				aria-label={t.chooseTime}
				aria-describedby={fieldName ? triggerHintId : undefined}
				data-slot="time-field-trigger"
				class="time-trigger grid h-full w-[min(2.75rem,44px)] place-items-center rounded-inner bg-transparent text-ink-500 transition-colors duration-(--dur-fast) enabled:hover:text-ink-900 focus-visible:focus-ring focus-visible:outline-offset-[-2px]! disabled:text-ink-300 pointer-coarse:text-ink-700"
				onclick={() => (backTo = "trigger")}
			>
				<Clock class="size-[min(1.125rem,18px)]" aria-hidden="true" />
			</Popover.Trigger>
			<Popover.Content
				align="end"
				sideOffset={8}
				aria-label={fieldName || t.chooseTime}
				data-smart-for={id}
				initialFocus={() => list}
				returnFocus={() => (backTo === "input" ? ref : trigger)}
				class={start ? "[--au-popover-width:var(--au-time-field-list-width,16rem)]" : "[--au-popover-width:var(--au-time-field-list-width,11rem)]"}
			>
				<TimeList
					bind:ref={list}
					{options}
					value={reading?.time ?? plainTimeOf(value)}
					at={opensAt}
					label={fieldName || t.chooseTime}
					title={fieldName || t.chooseTime}
					nextDay={t.nextDay}
					empty={t.noTimes}
					{show}
					length={(o) => (o.minutes === null ? "" : lengthText(o.minutes, aurora.locale))}
					onpick={pick}
				/>
			</Popover.Content>
		</Popover.Root>
		{#if fieldName}<span id={triggerHintId} hidden>{fieldName}</span>{/if}
	{/if}
{/snippet}

<div
	{hidden}
	{style}
	class={cn("time-field flex w-full min-w-0 flex-col gap-[var(--space-label,0.375rem)]", HEIGHT[resolveControlSize(size)], className)}
	data-slot="time-field"
	data-switch={half ? "" : undefined}
	data-tick={ticks ? ticked : undefined}
	data-tick-play={ticks % 2}
>
	<SmartField
		{...{ inputProps: own as SmartFieldProps["inputProps"] }}
		bind:this={field}
		bind:ref
		{id}
		{name}
		{mask}
		{validate}
		bind:value={text}
		{required}
		{requiredMessage}
		{width}
		{disabled}
		{readonly}
		{error}
		{hint}
		{keepHint}
		label={own["aria-label"] || (own["aria-labelledby"] && fieldName) || undefined}
		invalid={wrong}
		placeholder={placeholder ?? t.placeholder}
		inputmode={own.inputmode ?? "numeric"}
		enterkeyhint={own.enterkeyhint ?? "done"}
		autocomplete={own.autocomplete ?? "off"}
		numeric
		fit={false}
		describedBy={described}
		ghost={focused ? (reading?.ghost ?? "") : ""}
		onghostaccept={takeGhost}
		suggestion={offers.length ? offerRow : undefined}
		suggestionAnnounce={offers.length ? t.offers({ lead: offerLead, times: offers.map((o) => o.label) }) : undefined}
		trail={readonly || (choices === "none" && !half) ? undefined : trail}
		statusAt="inside"
		seededCheck={false}
		{onkeydown}
		onleave={finish}
		onstate={(s) => (engine = s)}
		onValueChange={onEdit}
		class="time-shell"
	/>
	{#if !locked}<span id={typingHintId} class="sr-only">{t.typingHint}</span>{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.time-field {
			container: time-field / inline-size;
			contain-intrinsic-inline-size: 10rem;
		}
		.time-field :global(.time-shell) {
			container: time-shell / inline-size;
		}
		/* A time is written left to right in every script; the frame mirrors. */
		.time-field :global(.smart-input),
		.time-field :global(.smart-overlay) {
			direction: ltr;
		}
		:global([dir="rtl"]) .time-field :global(.smart-input) {
			text-align: end;
			/* Its own start is the frame's end. */
			margin-inline: calc(-1 * var(--_reach-end)) calc(-1 * var(--_reach-start));
			padding-inline: var(--_reach-end) var(--_reach-start);
		}
		:global([dir="rtl"]) .time-field :global(.smart-overlay) {
			justify-content: flex-end;
		}
		/* The clock stands where a date field's calendar does, as tall as the frame. */
		.time-field :global(.time-shell .smart-trail) {
			align-self: stretch;
			gap: 0;
			margin-block: -1px;
			margin-inline-start: calc(1px - var(--smart-gap, 0.5rem));
			margin-inline-end: calc(-1px - var(--smart-pad-x, 0.75rem));
		}
		.time-field :global(.time-shell .smart-input:not(:focus)) {
			text-overflow: ellipsis;
		}
		@media (prefers-reduced-motion: no-preference) {
			.time-field[data-tick="up"][data-tick-play="0"] :global(.smart-input) {
				animation: time-up-a var(--dur-fast) var(--ease-out);
			}
			.time-field[data-tick="up"][data-tick-play="1"] :global(.smart-input) {
				animation: time-up-b var(--dur-fast) var(--ease-out);
			}
			.time-field[data-tick="down"][data-tick-play="0"] :global(.smart-input) {
				animation: time-down-a var(--dur-fast) var(--ease-out);
			}
			.time-field[data-tick="down"][data-tick-play="1"] :global(.smart-input) {
				animation: time-down-b var(--dur-fast) var(--ease-out);
			}
		}
	}

	@layer utilities {
		/* In half a phone's row it keeps the insets of the date beside it. Narrower, insets, clock
		   and mark give way before "10:30 PM" does; the edge and the line still tell a problem.
		   The key keeps its 44 px: what it gives up it takes back over the end of the text. */
		@container time-field (max-width: 9.5rem) {
			.time-field :global(.time-shell) {
				--smart-pad-x: 0.5rem;
				--smart-gap: 0.375rem;
			}
			.time-field :global(.time-shell .time-trigger) {
				margin-inline-start: calc(-1 * min(0.75rem, 12px));
				padding-inline-start: min(0.75rem, 12px);
			}
		}
		/* Measured in the frame, inside its insets: a `width` can make it narrower than its column. */
		@container time-shell (max-width: 8.625rem) {
			.time-field :global(.time-shell .smart-status:not([data-s="lock"])) {
				display: none;
			}
		}
		/* Half a phone's row holds the time and one key: while AM and PM can be switched, the clock waits. */
		@container time-shell (max-width: 11.375rem) {
			.time-field[data-switch] :global(.time-shell .time-trigger) {
				display: none;
			}
		}
	}

	@keyframes time-up-a {
		from {
			transform: translateY(3px);
			opacity: 0.5;
		}
	}
	@keyframes time-up-b {
		from {
			transform: translateY(3px);
			opacity: 0.5;
		}
	}
	@keyframes time-down-a {
		from {
			transform: translateY(-3px);
			opacity: 0.5;
		}
	}
	@keyframes time-down-b {
		from {
			transform: translateY(-3px);
			opacity: 0.5;
		}
	}
</style>
