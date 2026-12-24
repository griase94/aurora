<script lang="ts">
	/**
	 * Select — the Kit dropdown. Wears FIELD_CLASS, the ONE field baseline.
	 *
	 * The field consolidation created this: the app had 29 raw `<select>` elements across
	 * roughly a dozen anatomies (h-9, h-10, h-11, min-h-9, and one styled
	 * entirely in scoped CSS), because there was no Kit select to reach for.
	 *
	 * `pr-9` + the chevron: a native select needs room for its own arrow on
	 * some platforms and ours on all of them; `appearance-none` makes the
	 * rendering identical across browsers instead of Safari-tall.
	 */
	import type { HTMLSelectAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../utils.js";
	import { FIELD_CLASS } from "../field-class/index.js";
	import { joinField } from "../field/join.js";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		/** Overrides the element's `data-slot` hook, for styling and tests. */
		"data-slot": dataSlot = "select",
		children,
		...restProps
	}: WithElementRef<HTMLSelectAttributes> & { "data-slot"?: string } = $props();

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => restProps);
</script>

<!-- The wrapper takes the field's width, so the chevron stays on the field
     when `--au-field-width` narrows it. -->
<div class="relative w-[min(100%,var(--au-field-width,100%))]">
	<select
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(
			"peer",
			FIELD_CLASS,
			"w-full appearance-none pe-9",
			// Invalid: the alert icon sits just inside the chevron, never on it.
			"aria-invalid:bg-position-[right_2.25rem_center] rtl:aria-invalid:bg-position-[left_2.25rem_center] aria-invalid:pe-15",
			// A required select still on its empty prompt („Kategorie wählen")
			// has no answer yet, so the prompt reads in the placeholder ink, as
			// an Input's or the Combobox's does (it rendered in full ink and looked answered). The open list keeps its ink. An optional
			// select whose empty option is a real choice („— kein —") is valid,
			// so it keeps the full ink.
			"[&:required:invalid]:text-placeholder [&_option]:text-ink-900",
			// The field's ground can be a see-through layer, which some browsers hand on
			// to the open list.
			"[&_:is(option,optgroup)]:bg-popover",
			// In a read-only Field a select takes the attribute, which does nothing to
			// it: it can still be changed. So it keeps box and chevron in every
			// data-aurora-readonly scope and only quiets its edge.
			"[&[readonly]]:not-aria-invalid:border-[color-mix(in_srgb,var(--au-field-edge-readonly)_calc(var(--au-readonly-box,1)*100%),color-mix(in_srgb,var(--au-field-edge-readonly-strong)_var(--au-edges-readonly),transparent))]",
			className
		)}
		bind:value
		{...restProps}
		{...field?.attrs}
	>
		{@render children?.()}
	</select>
	<!-- The one chevron: Lucide like every other icon, ink-500 at rest and
	     ink-300 when the select is disabled. -->
	<ChevronDown
		class="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-500 peer-disabled:text-ink-300"
		aria-hidden="true"
		strokeWidth={1.75}
	/>
</div>
