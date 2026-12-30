<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { HTMLAttributes, HTMLInputAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";

	export interface InputMessages {
		/** Accessible name of the clear button; default from the pack's `common.clear`. */
		clear: string;
		/** Spoken once when `pending` turns on; default from the pack's `common.loading`. */
		pending: string;
	}

	/** Text-like types. File, checkbox, radio, range, colour and the button types have their own components. */
	export type InputType =
		| "text"
		| "email"
		| "tel"
		| "url"
		| "password"
		| "search"
		| "number"
		| "date"
		| "time"
		| "datetime-local"
		| "month"
		| "week";

	/** Types whose native chrome already clears (date and time) or must not (password). */
	type NoClearType = "date" | "time" | "datetime-local" | "month" | "week" | "password";

	type Native = Omit<HTMLInputAttributes, "size" | "width" | "children" | "type" | "value" | "files">;

	type Clearing =
		| {
				/** The input type; default `text`. */
				type?: Exclude<InputType, NoClearType>;
				/** Shows a clear button while there is a value and the field is editable. Not for date, time and password types. */
				clearable?: boolean;
		  }
		| { type: NoClearType; clearable?: false };

	export type InputProps = WithElementRef<Native, HTMLInputElement> &
		Clearing & {
			/**
			 * The text; bindable. A `type="number"` field binds a number, `null` when empty, as
			 * Svelte's own number binding does.
			 */
			value?: string | number | null;
			/** Fires with the new text, always a string, after the user changes it (also on clear). */
			onValueChange?: (value: string) => void;
			/** Marks the value wrong: `aria-invalid`, `data-invalid`, the critical edge and mark. */
			invalid?: boolean;
			/** A check is running (a uniqueness lookup): spinner in the status slot, the field stays editable. */
			pending?: boolean;
			/** Escape clears the value (search fields do this natively). Default false. */
			clearOnEscape?: boolean;
			/** Control height on the size map; default `md`. */
			size?: ControlSize;
			/** Caps the field's width by its content type; default `full` (the column's width). */
			width?: FieldWidth;
			/** Content before the text: an icon or a fixed prefix (`https://`). Not focusable. */
			leading?: Snippet;
			/** Content after the text: a unit (`kg`) or one short action. */
			trailing?: Snippet;
			/** An icon before the text, at the size's icon size. A custom glyph is `leading`. */
			icon?: Component;
			/** Props of the frame. `class`, `style` (custom properties too) and `hidden` given to Input land on the frame as well; every other attribute goes to the native input. */
			frameProps?: HTMLAttributes<HTMLDivElement>;
			/** Overrides the component's own words. */
			messages?: Partial<InputMessages>;
			/** Overrides the frame's `data-slot` hook, for styling and tests. */
			"data-slot"?: string;
		};

	/** The frame: the field's edge, ground and states. The native input inside is bare. */
	const FRAME = [
		"group/input relative flex items-center gap-2 w-[min(100%,var(--au-field-width,100%))] min-w-0 cursor-text",
		"rounded-control border-[length:calc(1px*var(--field-box,1))] border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] text-foreground transition-[border-color] duration-(--dur-fast)",
		// State order: invalid beats hover; read-only and disabled promise no hover; never on touch.
		"pointer-fine:hover:not-data-invalid:not-data-readonly:not-data-disabled:not-has-[input:user-invalid]:border-field-edge-hover",
		"data-invalid:border-severity-critical-accent forced-colors:data-invalid:border-2",
		"has-[input:user-invalid]:border-severity-critical-accent",
		// Read-only: one look for every field, picked by data-aurora-readonly (field-class/index.ts).
		"data-readonly:not-data-invalid:not-data-disabled:[--field-box:var(--au-readonly-box,1)] data-readonly:not-data-invalid:not-data-disabled:border-field-edge-readonly data-readonly:not-data-invalid:not-data-disabled:bg-(--au-field-readonly-ground)",
		"data-disabled:cursor-not-allowed data-disabled:border-hairline data-disabled:bg-(--au-field-disabled-ground) data-disabled:text-ink-500",
		"forced-colors:data-disabled:border-[GrayText] forced-colors:data-disabled:text-[GrayText]",
		"has-[input:focus-visible]:focus-ring",
	].join(" ");

	/** Height, type, padding and radius per size (the shared size table); `--field-box` is 1 except in a read-only field without its box. */
	const SIZE: Record<ControlSize, string> = {
		sm: "min-h-[calc(var(--au-control-h-sm)*var(--field-box,1))] px-[calc(0.625rem*var(--field-box,1))] rounded-control text-body pointer-coarse:text-base [&_svg]:size-4",
		md: "min-h-[calc(var(--au-control-h-md)*var(--field-box,1))] px-[calc(0.75rem*var(--field-box,1))] text-base pointer-fine:text-lead [&_svg]:size-4",
		lg: "min-h-[calc(var(--au-control-h-lg)*var(--field-box,1))] px-[calc(1rem*var(--field-box,1))] rounded-surface text-[1.0625rem] [&_svg]:size-5",
		xl: "min-h-[calc(var(--au-control-h-xl)*var(--field-box,1))] px-[calc(1.25rem*var(--field-box,1))] rounded-surface text-xl [&_svg]:size-6",
	};

	/** The native input: transparent, inheriting the frame's type; `w-full` keeps it compressible (no 20ch floor in a grid track). */
	const INNER = [
		"w-full min-w-0 flex-1 self-stretch border-0 bg-transparent p-0 outline-none",
		"[font:inherit] [letter-spacing:inherit] [text-align:inherit] [color:inherit]",
		"placeholder:text-placeholder text-ellipsis forced-colors:placeholder:text-[GrayText]",
		"disabled:cursor-not-allowed",
		// Native chrome per type: Aurora's clear replaces the search cancel; NumberField owns steppers.
		"[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
		"[&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [&[type=number]]:[appearance:textfield]",
		"[&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100",
		"autofill:[transition:background-color_600000s_0s] autofill:[-webkit-text-fill-color:var(--foreground)]",
	].join(" ");
</script>

<!--
@component
The text field: a frame (`data-slot="input"`, `class`, `style`, `hidden`) around a bare native input
(`data-slot="input-input"`, `ref` and the native attributes). The frame draws the edge, the
states, an optional leading icon or prefix, a status mark (pending, invalid, read-only), a clear
button and a trailing unit or action. Joins the nearest Field.
-->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import CircleAlert from "@lucide/svelte/icons/circle-alert";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import X from "@lucide/svelte/icons/x";
	import { cn } from "../../../utils.js";
	import FieldLock from "../_shared/FieldLock.svelte";
	import { fieldWidthKnob, resolveControlSize } from "../_shared/control-size.js";
	import { messageKey } from "../_shared/message-key.js";
	import { joinField } from "../field/join.js";

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		onValueChange,
		invalid,
		pending,
		clearable = false,
		clearOnEscape = false,
		size,
		width,
		leading,
		trailing,
		icon: Icon,
		frameProps,
		messages,
		class: className,
		style,
		hidden,
		"data-slot": dataSlot = "input",
		oninput,
		onkeydown,
		...restProps
	}: InputProps = $props();

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => (invalid === undefined ? restProps : { ...restProps, "aria-invalid": invalid }));

	const clearWord = messageKey("common", "clear", "Clear");
	const pendingWord = messageKey("common", "loading", "Loading…");

	const sz = $derived(resolveControlSize(size));
	const flag = (v: unknown) => v === true || v === "true" || v === "";
	const inv = $derived(field ? field.invalid : (invalid ?? flag(restProps["aria-invalid"])));
	const dis = $derived(field ? field.disabled : flag(restProps.disabled));
	const ro = $derived(field ? field.readonly : flag(restProps.readonly));
	const showClear = $derived(clearable && value != null && value !== "" && !dis && !ro);
	const status = $derived(pending ? "pending" : inv ? "invalid" : ro && !dis ? "readonly" : "");

	// While hydrating, Svelte clears the server's text for a later form reset only where no
	// `defaultValue` is named at all, so the key stays out while the caller names none. A default
	// that is empty or went away is "": Svelte would write it as the word "null".
	let hadDefault = false;
	const nativeDefault = $derived.by(() => {
		if (restProps.defaultValue != null) hadDefault = true;
		return hadDefault || "defaultValue" in restProps ? { defaultValue: restProps.defaultValue ?? "" } : {};
	});

	// A real binding on the native field, not a one-way value: Svelte's binding reads the text a
	// person typed (or autofill put in) before hydration and follows a form reset.
	// For a number it hands over a number, or null for an empty field, and never rewrites a
	// half-typed "0.0".
	// The text the field starts with; anything else in it on mount was put there by a person.
	const started = untrack(() => String(value ?? restProps.defaultValue ?? ""));
	let mounted = false;
	let wroteEarly = false;
	function write(next: typeof value) {
		value = next;
		// Not `!ref`: a caller may bind a `ref` that already holds an element.
		if (!mounted) wroteEarly = true;
	}
	onMount(() => {
		mounted = true;
		if (wroteEarly && ref && ref.value !== started) onValueChange?.(ref.value);
	});

	function handleInput(e: Event & { currentTarget: EventTarget & HTMLInputElement }) {
		onValueChange?.(e.currentTarget.value);
		(oninput as ((e: Event) => void) | null | undefined)?.(e);
	}

	function clear() {
		if (!ref) return;
		ref.value = "";
		ref.dispatchEvent(new Event("input", { bubbles: true }));
		ref.dispatchEvent(new Event("change", { bubbles: true }));
		ref.focus();
	}

	function handleKeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		(onkeydown as ((e: KeyboardEvent) => void) | null | undefined)?.(e);
		// Only an opted-in field eats Escape, and only while it has a value: a second
		// Escape on the empty field bubbles (a dialog closes).
		if (e.defaultPrevented || e.key !== "Escape" || !clearOnEscape || value == null || value === "" || ro || dis) return;
		e.preventDefault();
		e.stopPropagation();
		clear();
	}

	function handleFrameDown(e: MouseEvent) {
		(frameProps?.onmousedown as ((e: MouseEvent) => void) | null | undefined)?.(e);
		const t = e.target as Element | null;
		if (e.defaultPrevented || !ref || dis || t === ref) return;
		if (t?.closest("a, button, input, select, textarea, label, [tabindex], [contenteditable]")) return;
		// Cancelling mousedown keeps focus off the body and stops a text selection.
		e.preventDefault();
		ref.focus();
	}
</script>

<div
	{...frameProps}
	data-slot={dataSlot}
	data-size={sz}
	data-invalid={inv ? "" : undefined}
	data-disabled={dis ? "" : undefined}
	data-readonly={ro ? "" : undefined}
	data-pending={pending ? "" : undefined}
	class={cn(FRAME, SIZE[sz], frameProps?.class, className)}
	style={[frameProps?.style, style].filter(Boolean).join("; ") || undefined}
	hidden={hidden ?? frameProps?.hidden}
	style:--au-field-width={fieldWidthKnob(width)}
	onmousedown={handleFrameDown}
>
	{#if Icon || leading}
		<span
			data-slot="input-leading"
			class="inline-flex shrink-0 items-center text-placeholder group-data-disabled/input:text-ink-500"
			aria-hidden={Icon ? "true" : undefined}
		>
			{#if Icon}<Icon />{:else}{@render leading?.()}{/if}
		</span>
	{/if}
	<input
		bind:this={ref}
		data-slot="input-input"
		class={INNER}
		{type}
		bind:value={() => value, write}
		aria-invalid={inv ? "true" : undefined}
		oninput={handleInput}
		onkeydown={handleKeydown}
		{...restProps}
		{...nativeDefault}
		{...field?.attrs}
	/>
	{#if showClear}
		<button
			type="button"
			tabindex="-1"
			data-slot="input-clear"
			aria-label={messages?.clear ?? clearWord()}
			onmousedown={(e) => e.preventDefault()}
			class="-mx-1 inline-flex size-6 shrink-0 cursor-default items-center justify-center rounded-sm text-ink-500 hover:text-ink-900 pointer-coarse:size-hit"
			onclick={clear}><X aria-hidden="true" /></button
		>
	{/if}
	{#if status || pending !== undefined || invalid !== undefined}
		<!-- Reserved while pending or invalid is defined, so the value never jumps when the mark appears. -->
		<span
			data-slot="input-status"
			aria-hidden="true"
			class="inline-flex w-4 shrink-0 items-center justify-center text-ink-500 group-data-invalid/input:text-severity-critical-accent [&_svg]:translate-y-[0.5px] data-[status=readonly]:justify-end data-[status=readonly]:w-[calc(1rem*var(--au-readonly-lock,1))] data-[status=readonly]:ms-[calc(-0.5rem*(1_-_var(--au-readonly-lock,1)))]"
			data-status={status || undefined}
		>
			{#if status === "pending"}
				<LoaderCircle class="motion-safe:animate-spin" />
			{:else if status === "invalid"}
				<CircleAlert />
			{:else if status === "readonly"}
				<FieldLock />
			{/if}
		</span>
	{/if}
	{#if pending !== undefined}
		<span data-slot="input-announcer" role="status" class="sr-only"
			>{pending ? (messages?.pending ?? pendingWord()) : ""}</span
		>
	{/if}
	{#if trailing}
		<!-- A button has room around its glyph and reaches into the inset; a unit
		     has none and ends where every other field's text and icon end. -->
		<span data-slot="input-trailing" class="inline-flex shrink-0 items-center text-placeholder group-data-disabled/input:text-ink-500 has-[button,a]:-me-2 group-[[data-readonly]:not([data-invalid],[data-disabled])]/input:has-[button,a]:me-[calc(-0.5rem*var(--au-readonly-box,1))]">{@render trailing()}</span>
	{/if}
</div>
