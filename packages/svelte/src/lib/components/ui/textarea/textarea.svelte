<script lang="ts" module>
	import type { HTMLAttributes, HTMLTextareaAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";
	import type { TextareaMessages } from "./messages.js";


	export type TextareaProps = WithElementRef<
		Omit<HTMLTextareaAttributes, "value" | "children">,
		HTMLTextAreaElement
	> & {
		/** The text; bindable. */
		value?: string | null;
		/** Fires with the new text after the user changes it. */
		onValueChange?: (value: string) => void;
		/** Marks the value wrong: `aria-invalid`, the critical edge and mark. */
		invalid?: boolean;
		/** Type size and padding on the size map; default `md`. */
		size?: ControlSize;
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		/** Soft limit in UTF-16 code units (as `maxlength` counts): counts and warns, never blocks typing. */
		limit?: number;
		/** Props of the frame. `class`, `style` (custom properties too) and `hidden` given to Textarea land on the frame as well; every other attribute goes to the native textarea. */
		frameProps?: HTMLAttributes<HTMLDivElement>;
		/** Overrides the component's own words. */
		messages?: Partial<TextareaMessages>;
		/** Overrides the frame's `data-slot` hook, for styling and tests. */
		"data-slot"?: string;
	};

	const FRAME = [
		"group/textarea relative flex flex-col w-[min(100%,var(--au-field-width,100%))] min-w-0 cursor-text",
		"rounded-control border-[length:calc(1px*var(--field-box,1))] border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] text-foreground transition-[border-color] duration-(--dur-fast)",
		"pointer-fine:hover:not-data-invalid:not-data-readonly:not-data-disabled:not-has-[textarea:user-invalid]:border-field-edge-hover",
		"data-invalid:border-severity-critical-accent forced-colors:data-invalid:border-2",
		"has-[textarea:user-invalid]:border-severity-critical-accent",
		// Read-only: one look for every field, picked by data-aurora-readonly (field-class/index.ts).
		"data-readonly:not-data-invalid:not-data-disabled:[--field-box:var(--au-readonly-box,1)] data-readonly:not-data-invalid:not-data-disabled:border-field-edge-readonly data-readonly:not-data-invalid:not-data-disabled:bg-(--au-field-readonly-ground)",
		"data-disabled:cursor-not-allowed data-disabled:border-hairline data-disabled:bg-(--au-field-disabled-ground) data-disabled:text-ink-500",
		"forced-colors:data-disabled:border-[GrayText] forced-colors:data-disabled:text-[GrayText]",
		"has-[textarea:focus-visible]:focus-ring",
	].join(" ");

	const SIZE: Record<ControlSize, string> = {
		sm: "text-body pointer-coarse:text-base [--ta-px:0.625rem] rounded-control",
		md: "text-base pointer-fine:text-lead [--ta-px:0.75rem]",
		lg: "text-[1.0625rem] [--ta-px:1rem] rounded-surface",
		xl: "text-xl [--ta-px:1.25rem] rounded-surface",
	};

	const INNER = [
		// A field sized to its content ignores the native `rows`: the least height carries it.
		"block w-full min-h-[max(5rem,var(--_rows,0)_*_1lh_+_1.25rem)] border-0 bg-transparent px-(--ta-px) py-2.5 leading-relaxed outline-none",
		"[font-size:inherit] [color:inherit] [overflow-wrap:anywhere]",
		"placeholder:text-placeholder forced-colors:placeholder:text-[GrayText] disabled:cursor-not-allowed",
		// Where the browser can size a field to its content, the field grows with its text up to
		// 20 lines and needs no grip; elsewhere the grip is redrawn in the field's own edge colour.
		"resize-y supports-[field-sizing:content]:[field-sizing:content] supports-[field-sizing:content]:resize-none max-h-[calc(20lh+1.25rem)]",
		"[&::-webkit-resizer]:bg-transparent [&::-webkit-resizer]:bg-[linear-gradient(135deg,transparent_0_55%,var(--field-edge-hover)_55%_61%,transparent_61%_72%,var(--field-edge-hover)_72%_78%,transparent_78%)]",
		"disabled:resize-none read-only:resize-none",
		"autofill:[transition:background-color_600000s_0s] autofill:[-webkit-text-fill-color:var(--foreground)]",
	].join(" ");

	/** The insets and the least height with the box, the text alone without; at the end the lock's room. */
	const READONLY = [
		"ps-[calc(var(--ta-px)*var(--au-readonly-box,1))] py-[calc(0.625rem*var(--au-readonly-box,1))] min-h-[calc(max(5rem,var(--_rows,0)_*_1lh_+_1.25rem)*var(--au-readonly-box,1))]",
		"pe-[calc(2.25rem*var(--au-readonly-lock,1)_+_var(--ta-px)*var(--au-readonly-box,1)*(1_-_var(--au-readonly-lock,1)))]",
	].join(" ");
</script>

<!--
@component
The multi-line field: a frame (`data-slot="textarea"`, `class`, `style`, `hidden`) around a bare native textarea
(`data-slot="textarea-input"`, `ref` and the native attributes). Grows with its text. With
`limit`, a count sits inside the frame and an over-long text is refused by a native submit
with a sentence, without blocking typing. Joins the nearest Field.
-->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import CircleAlert from "@lucide/svelte/icons/circle-alert";
	import { cn } from "../../../utils.js";
	import FieldLock from "../_shared/FieldLock.svelte";
	import { fieldWidthKnob, resolveControlSize } from "../_shared/control-size.js";
	import { joinField } from "../field/join.js";
	import { messageKey } from "../_shared/message-key.js";
	import { textareaMessagesEn } from "./messages.js";

	let {
		ref = $bindable(null),
		value = $bindable(),
		onValueChange,
		invalid,
		size,
		width,
		limit,
		frameProps,
		messages,
		class: className,
		style,
		hidden,
		"data-slot": dataSlot = "textarea",
		oninput,
		...restProps
	}: TextareaProps = $props();

	// Only the textarea family's keys, not the whole messages machinery.
	const countWord = messageKey("textarea", "count", textareaMessagesEn.count);
	const remainingWord = messageKey("textarea", "remaining", textareaMessagesEn.remaining);
	const overWord = messageKey("textarea", "over", textareaMessagesEn.over);
	const m = $derived({
		count: messages?.count ?? countWord(),
		remaining: messages?.remaining ?? remainingWord(),
		over: messages?.over ?? overWord(),
	});
	const count = $derived((value ?? "").length);
	const over = $derived(limit === undefined ? 0 : Math.max(0, count - limit));

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() =>
		invalid === undefined && !over ? restProps : { ...restProps, "aria-invalid": invalid || over > 0 }
	);

	const sz = $derived(resolveControlSize(size));
	const flag = (v: unknown) => v === true || v === "true" || v === "";
	const inv = $derived(over > 0 || (field ? field.invalid : (invalid ?? flag(restProps["aria-invalid"]))));
	const dis = $derived(field ? field.disabled : flag(restProps.disabled));
	const ro = $derived(field ? field.readonly : flag(restProps.readonly));

	const locked = $derived(ro && !dis && !inv);

	// The one constraint this component owns: over the soft limit, a native submit is refused.
	$effect(() => {
		ref?.setCustomValidity(over > 0 ? m.over({ over }) : "");
	});

	let said = $state("");
	let wasOver = false;
	$effect(() => {
		if (limit === undefined) return;
		const o = over;
		const left = limit - count;
		if (o > 0) {
			// Once per crossing, at once.
			if (!wasOver) said = m.over({ over: o });
			wasOver = true;
			return;
		}
		wasOver = false;
		if (left > limit * 0.2) return;
		const t = setTimeout(() => (said = m.remaining({ left })), 800);
		return () => clearTimeout(t);
	});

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
		if (wroteEarly && ref && ref.value !== started.replace(/\r\n?/g, "\n")) onValueChange?.(ref.value);
	});

	function handleInput(e: Event & { currentTarget: EventTarget & HTMLTextAreaElement }) {
		onValueChange?.(e.currentTarget.value);
		(oninput as ((e: Event) => void) | null | undefined)?.(e);
	}

	// A press on the frame (its padding, the counter) focuses the textarea, as Input's frame does.
	function handleFrameDown(e: MouseEvent) {
		(frameProps?.onmousedown as ((e: MouseEvent) => void) | null | undefined)?.(e);
		const t = e.target as Element | null;
		if (e.defaultPrevented || !ref || dis || t === ref) return;
		if (t?.closest("a, button, input, select, textarea, label, [tabindex], [contenteditable]")) return;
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
	class={cn(FRAME, SIZE[sz], frameProps?.class, className)}
	style={[frameProps?.style, style].filter(Boolean).join("; ") || undefined}
	hidden={hidden ?? frameProps?.hidden}
	style:--au-field-width={fieldWidthKnob(width)}
	onmousedown={handleFrameDown}
>
	<textarea
		bind:this={ref}
		data-slot="textarea-input"
		class={cn(INNER, inv && "pe-9", locked && READONLY)}
		bind:value={() => value, write}
		aria-invalid={inv ? "true" : undefined}
		oninput={handleInput}
		{...restProps}
		{...nativeDefault}
		{...field?.attrs}
		style:--_rows={restProps.rows}
	></textarea>
	{#if inv || locked}
		<span
			data-slot="textarea-status"
			aria-hidden="true"
			class="pointer-events-none absolute end-3 top-3.5 inline-flex text-ink-500 group-data-invalid/textarea:text-severity-critical-accent [&_svg]:size-4"
		>
			{#if inv}<CircleAlert />{:else}<FieldLock />{/if}
		</span>
	{/if}
	{#if limit !== undefined && !ro}
		<div data-slot="textarea-footer" class="flex justify-end px-(--ta-px) pb-1.5 text-meta tabular-nums">
			<span
				data-slot="textarea-count"
				aria-hidden="true"
				class={over > 0
					? "text-severity-critical-text"
					: count >= limit * 0.9
						? "text-severity-warn-text"
						: "text-placeholder"}>{m.count({ count, limit })}</span
			>
			<span data-slot="textarea-announcer" role="status" class="sr-only">{said}</span>
		</div>
	{/if}
</div>
