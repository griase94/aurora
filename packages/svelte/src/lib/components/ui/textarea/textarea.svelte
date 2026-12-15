<script lang="ts">
	/**
	 * Textarea — the Kit multi-line field. Wears FIELD_CLASS minus its height:
	 * it starts at `rows` (at least 80px) and grows with its text where the
	 * browser supports `field-sizing`, so `h-11` would cap it at one line.
	 *
	 * The field consolidation created this: the app had 15 raw textareas, several of them
	 * hand-copying FIELD_CLASS-minus-the-height with the padding drifting
	 * between `py-2` and `py-2.5`.
	 */
	import type { HTMLTextareaAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../utils.js";
	import { FIELD_SURFACE } from "../field-class/index.js";
	import { nativeOwn, useFieldControl } from "../field/context.svelte.js";

	/**
	 * The field surface without the single-line height — a textarea grows by
	 * rows. FIELD_SURFACE rather than a string replace on FIELD_CLASS (round
	 * 1), so a change to the field height cannot leave a
	 * stray `md:h-10` on every textarea.
	 */
	const TEXTAREA_BASE = FIELD_SURFACE;

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		/** Overrides the element's `data-slot` hook, for styling and tests. */
		"data-slot": dataSlot = "textarea",
		...restProps
	}: WithElementRef<HTMLTextareaAttributes> & { "data-slot"?: string } = $props();

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins.
	const field = useFieldControl(() => nativeOwn(restProps));
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		TEXTAREA_BASE,
		"min-h-20 resize-y py-2.5 leading-relaxed transition-colors",
		// The grip is a browser surface (craft floor): the UA's grey hatch
		// belongs to no theme. Where the browser can size a field to its
		// content, the field grows with its text up to 20 lines and needs no
		// grip at all; elsewhere the WebKit/Blink grip is redrawn as two
		// strokes in the field's own edge colour, in both themes.
		"supports-[field-sizing:content]:[field-sizing:content] supports-[field-sizing:content]:resize-none max-h-[calc(20lh+1.25rem)]",
		"[&::-webkit-resizer]:bg-transparent [&::-webkit-resizer]:bg-[linear-gradient(135deg,transparent_0_55%,var(--field-edge-hover)_55%_61%,transparent_61%_72%,var(--field-edge-hover)_72%_78%,transparent_78%)]",
		// A dead or read-only textarea offers no grip to drag.
		"disabled:resize-none [&[readonly]]:resize-none",
		// Invalid: the alert icon sits on the first line, not mid-height.
		"aria-invalid:bg-position-[right_0.75rem_top_0.95rem]",
		className
	)}
	bind:value
	{...restProps}
	{...field.attrs}
></textarea>
