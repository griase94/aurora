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
		/** Shows the choice, cannot be changed, stays focusable and is submitted. */
		readonly?: boolean;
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
	 * The room at the end: the inset, the chevron and a gap. The chevron and its room keep their
	 * size when someone enlarges the text, so the choice gets the space; one that is still too
	 * long ends in "…".
	 */
	const END: Record<ControlSize, string> = {
		sm: "pe-[min(2.125rem,34px)]",
		md: "pe-[min(2.25rem,36px)]",
		lg: "pe-[min(2.75rem,44px)]",
		xl: "pe-[min(3.25rem,52px)]",
	};

	/** Invalid: the alert icon, at the chevron's size as Input's is, sits 8px inside the chevron, and the text ends 8px before it. */
	const END_INVALID: Record<ControlSize, string> = {
		sm: "aria-invalid:bg-position-[right_min(2.125rem,34px)_center] rtl:aria-invalid:bg-position-[left_min(2.125rem,34px)_center] aria-invalid:pe-[calc(min(2.125rem,34px)+1.5rem)]",
		md: "aria-invalid:bg-position-[right_min(2.25rem,36px)_center] rtl:aria-invalid:bg-position-[left_min(2.25rem,36px)_center] aria-invalid:pe-[calc(min(2.25rem,36px)+1.5rem)]",
		lg: "aria-invalid:bg-position-[right_min(2.75rem,44px)_center] rtl:aria-invalid:bg-position-[left_min(2.75rem,44px)_center] aria-invalid:bg-size-[1.25rem] aria-invalid:pe-[calc(min(2.75rem,44px)+1.75rem)]",
		xl: "aria-invalid:bg-position-[right_min(3.25rem,52px)_center] rtl:aria-invalid:bg-position-[left_min(3.25rem,52px)_center] aria-invalid:bg-size-[1.5rem] aria-invalid:pe-[calc(min(3.25rem,52px)+2rem)]",
	};

	/** Invalid and read-only: no chevron, so the alert icon sits at the size's own inset, as on Combobox. */
	const INVALID_ALONE: Record<ControlSize, string> = {
		sm: "",
		md: "",
		lg: "aria-invalid:bg-position-[right_1rem_center] rtl:aria-invalid:bg-position-[left_1rem_center] aria-invalid:bg-size-[1.25rem] aria-invalid:pe-11",
		xl: "aria-invalid:bg-position-[right_1.25rem_center] rtl:aria-invalid:bg-position-[left_1.25rem_center] aria-invalid:bg-size-[1.5rem] aria-invalid:pe-13",
	};

	/** Read-only: the end inset with the lock's room, and the size's inset times the box without one. */
	const QUIET_END: Record<ControlSize, string> = {
		sm: "pe-[calc(2.125rem*var(--au-readonly-lock,1)_+_0.625rem*var(--field-box)*(1_-_var(--au-readonly-lock,1)))]",
		md: "pe-[calc(2.25rem*var(--au-readonly-lock,1)_+_0.75rem*var(--field-box)*(1_-_var(--au-readonly-lock,1)))]",
		lg: "pe-[calc(2.5rem*var(--au-readonly-lock,1)_+_1rem*var(--field-box)*(1_-_var(--au-readonly-lock,1)))]",
		xl: "pe-[calc(2.75rem*var(--au-readonly-lock,1)_+_1.25rem*var(--field-box)*(1_-_var(--au-readonly-lock,1)))]",
	};
	/** The lock: at the size's inset inside the edge, in the column of the other fields' locks. */
	const LOCK: Record<ControlSize, string> = {
		sm: "end-[calc(0.625rem+1px)]",
		md: "end-[calc(0.75rem+1px)]",
		lg: "end-[calc(1rem+1px)]",
		xl: "end-[calc(1.25rem+1px)]",
	};

	/** The chevron: at the size's inset, at the size's icon size. */
	const CHEVRON: Record<ControlSize, string> = {
		sm: "end-[min(0.625rem,10px)] size-[min(1rem,16px)]",
		md: "end-[min(0.75rem,12px)] size-[min(1rem,16px)]",
		lg: "end-[min(1rem,16px)] size-[min(1.25rem,20px)]",
		xl: "end-[min(1.25rem,20px)] size-[min(1.5rem,24px)]",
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
	import { fieldWidthKnob, resolveControlSize } from "../_shared/control-size.js";
	import { joinField } from "../field/join.js";
	import FieldLock from "../_shared/FieldLock.svelte";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";

	let {
		ref = $bindable(null),
		value = $bindable(),
		size,
		width,
		class: className,
		"data-slot": dataSlot = "select",
		readonly,
		children,
		...restProps
	}: SelectProps = $props();

	// Inside a Field: id, name, required, disabled, readonly and the describedby
	// and invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => ({ ...restProps, readonly }));
	const locked = $derived(field ? field.readonly : !!readonly);
	// Without `readonly`: it is no attribute of a select, and a `false` would be written out as one.
	const own = $derived({ ...restProps, ...field?.attrs, readonly: undefined });
	const quiet = $derived(locked && !own.disabled && String(own["aria-invalid"]) !== "true");
	/** There is a list to open; a disabled select keeps the glyph, dimmed. */
	const chevron = $derived(!locked || !!own.disabled);

	/*
	 * HTML has no read-only select: the attribute does nothing on it, and
	 * `disabled` drops the value from the form and the control from the tab
	 * order. So a locked one refuses what would change it: the pointer by CSS,
	 * the keys below, and a change that comes another way (a picker opened by
	 * its label or by a screen reader, autofill) is put back.
	 */
	let refused = $state(0);

	/** A key that opens the list or picks from it. Tab, Escape and shortcuts pass. */
	function refuseKey(e: KeyboardEvent) {
		if (!locked || e.ctrlKey || e.metaKey) return;
		// With Alt only the up and down arrows open the list; the rest belongs to the browser.
		const opens = e.altKey ? /^Arrow(Up|Down)$/ : /^(.|Arrow.+|Page.+|Home|End|Enter|F4)$/u;
		if (opens.test(e.key)) e.preventDefault();
	}

	/** In the capture phase, so neither the binding nor a caller's handler hears of it. */
	function refuseChange(e: Event) {
		if (!locked) return;
		e.stopPropagation();
		refused++;
	}

	/** Reads `refused`, so a refused change writes the held value to the element again. */
	function held() {
		void refused;
		return value;
	}

	/**
	 * What the binding hears: a pick, the element's own first choice where the caller gave no
	 * value, and a form reset, which no event of the select announces. A reset takes the option
	 * the markup marks, or the first one: a locked select keeps what it shows. A microtask later,
	 * for the binding passes over a write made while it is still handling the reset.
	 */
	function take(next: typeof value) {
		if (locked && value !== undefined) queueMicrotask(() => refused++);
		else value = next;
	}

	const sz = $derived(resolveControlSize(size));
</script>

<!-- The wrapper takes the field's width, so the chevron stays on the field
     when `width` or `--au-field-width` narrows it. -->
<div
	class="relative w-[min(100%,var(--au-field-width,100%))]"
	style:--au-field-width={fieldWidthKnob(width)}
	onkeydowncapture={refuseKey}
	oninputcapture={refuseChange}
	onchangecapture={refuseChange}
>
	<select
		bind:this={ref}
		data-slot={dataSlot}
		data-size={sz}
		data-readonly={locked ? "" : undefined}
		aria-readonly={locked ? "true" : undefined}
		class={cn(
			"peer",
			FIELD_CLASS,
			SIZE[sz],
			"w-full appearance-none text-ellipsis",
			END[sz],
			chevron ? END_INVALID[sz] : INVALID_ALONE[sz],
			// A required select still on its empty prompt („Kategorie wählen")
			// has no answer yet, so the prompt reads in the placeholder ink, as
			// an Input's or the Combobox's does (it rendered in full ink and looked answered). The open list keeps its ink. An optional
			// select whose empty option is a real choice („— kein —") is valid,
			// so it keeps the full ink.
			"[&:required:invalid]:text-placeholder [&_option]:text-ink-900",
			// The field's ground can be a see-through layer, which some browsers hand on
			// to the open list.
			"[&_:is(option,optgroup)]:bg-popover",
			locked && "pointer-events-none",
			// The same ink without `required`, which a locked select drops.
			locked && own.required && "has-[option[value='']:checked]:text-placeholder",
			// Read-only: one look for every field, picked by data-aurora-readonly.
			// FIELD_CLASS leaves a raw select out of its own rules, for it can be changed.
			quiet && [
				"[--field-box:var(--au-readonly-box,1)] border-field-edge-readonly bg-(--au-field-readonly-ground)",
				"enabled:hover:not-aria-invalid:[&:not([readonly])]:border-field-edge-readonly",
				"max-h-[calc(1lh_+_var(--field-box)*100vh)]",
				QUIET_END[sz],
			],
			className
		)}
		bind:value={held, take}
		{...own}
		{...locked && { required: undefined }}
	>
		{@render children?.()}
	</select>
	<!-- The one chevron: Lucide like every other icon, ink-500 at rest and
	     ink-300 when the select is disabled. A locked select shows the lock. -->
	{#if quiet}
		<FieldLock class={cn("pointer-events-none absolute top-1/2 -translate-y-1/2", LOCK[sz])} />
	{:else if chevron}
		<ChevronDown
			class={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-500 peer-disabled:text-ink-300", CHEVRON[sz])}
			aria-hidden="true"
			strokeWidth={1.75}
		/>
	{/if}
</div>
