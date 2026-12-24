<script lang="ts" module>
	import type { HTMLSelectAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";

	/** The native `size` (rows of an open list) is not here: this is the closed, one-line select. */
	export type SelectProps = WithElementRef<Omit<HTMLSelectAttributes, "size">> & {
		/** Control height on the size map; default `md`. */
		size?: ControlSize;
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		/** Overrides the element's `data-slot` hook, for styling and tests. */
		"data-slot"?: string;
	};

	/** Height, type, inset and radius per size, as Input's; `md` is FIELD_CLASS's own. */
	const SIZE: Record<ControlSize, string> = {
		sm: "h-control-sm min-h-[calc(var(--au-control-h-sm)*var(--field-box,1))] px-[calc(0.625rem*var(--field-box,1))] text-base pointer-fine:text-body",
		md: "h-control-md min-h-[calc(var(--au-control-h-md)*var(--field-box,1))]",
		lg: "h-control-lg min-h-[calc(var(--au-control-h-lg)*var(--field-box,1))] px-[calc(1rem*var(--field-box,1))] rounded-surface text-[1.0625rem] pointer-fine:text-[1.0625rem]",
		xl: "h-control-xl min-h-[calc(var(--au-control-h-xl)*var(--field-box,1))] px-[calc(1.25rem*var(--field-box,1))] rounded-surface text-xl pointer-fine:text-xl",
	};

	/**
	 * The room at the end: the inset, the chevron and a gap. Invalid: the alert icon, at the
	 * chevron's size as Input's is, sits 8px inside the chevron, and the text ends 8px before it.
	 */
	const END: Record<ControlSize, string> = {
		sm: "pe-8.5 aria-invalid:bg-position-[right_2.125rem_center] rtl:aria-invalid:bg-position-[left_2.125rem_center] aria-invalid:pe-14.5",
		md: "pe-9 aria-invalid:bg-position-[right_2.25rem_center] rtl:aria-invalid:bg-position-[left_2.25rem_center] aria-invalid:pe-15",
		lg: "pe-11 aria-invalid:bg-position-[right_2.75rem_center] rtl:aria-invalid:bg-position-[left_2.75rem_center] aria-invalid:bg-size-[1.25rem] aria-invalid:pe-18",
		xl: "pe-13 aria-invalid:bg-position-[right_3.25rem_center] rtl:aria-invalid:bg-position-[left_3.25rem_center] aria-invalid:bg-size-[1.5rem] aria-invalid:pe-21",
	};

	/** The chevron: at the size's inset, at the size's icon size. */
	const CHEVRON: Record<ControlSize, string> = {
		sm: "end-2.5 size-4",
		md: "end-3 size-4",
		lg: "end-4 size-5",
		xl: "end-5 size-6",
	};
</script>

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
	import { cn } from "../../../utils.js";
	import { FIELD_CLASS } from "../field-class/index.js";
	import { FIELD_WIDTHS, resolveControlSize } from "../_shared/control-size.js";
	import { joinField } from "../field/join.js";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";

	let {
		ref = $bindable(null),
		value = $bindable(),
		size,
		width,
		class: className,
		"data-slot": dataSlot = "select",
		children,
		...restProps
	}: SelectProps = $props();

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => restProps);

	const sz = $derived(resolveControlSize(size));
</script>

<!-- The wrapper takes the field's width, so the chevron stays on the field
     when `width` or `--au-field-width` narrows it. -->
<div
	class="relative w-[min(100%,var(--au-field-width,100%))]"
	style:--au-field-width={width && width !== "full" ? FIELD_WIDTHS[width] : undefined}
>
	<select
		bind:this={ref}
		data-slot={dataSlot}
		data-size={sz}
		class={cn(
			"peer",
			FIELD_CLASS,
			SIZE[sz],
			"w-full appearance-none",
			END[sz],
			// A required select still on its empty prompt („Kategorie wählen")
			// has no answer yet, so the prompt reads in the placeholder ink, as
			// an Input's or the Combobox's does (it rendered in full ink and looked answered). The open list keeps its ink. An optional
			// select whose empty option is a real choice („— kein —") is valid,
			// so it keeps the full ink.
			"[&:required:invalid]:text-placeholder [&_option]:text-ink-900",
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
		class={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-500 peer-disabled:text-ink-300", CHEVRON[sz])}
		aria-hidden="true"
		strokeWidth={1.75}
	/>
</div>
