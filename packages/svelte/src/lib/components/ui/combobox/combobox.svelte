<script lang="ts">
	import type { PickerMessages } from "./messages.js";
	import { pickerMessages } from "./messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { untrack } from "svelte";
	/**
	 * Combobox: a searchable single or multiple choice from a long list (a
	 * member, a category). A field-shaped trigger opens a popover with a search
	 * input and a listbox driven by `aria-activedescendant`.
	 *
	 * The one value API (`value` + `onValueChange`, `open` +
	 * `onOpenChange`, native `aria-label`; `ariaLabel` is a deprecated alias);
	 * long option labels clamp to two lines with the full text in the
	 * accessible name and `title`; the trigger wraps to two lines below `sm`
	 * and carries the full selection as `title`; the list wears `elev-3`, the
	 * anchored-surface level.
	 *
	 * It joins a Field or a FieldGroup like any field: `id`,
	 * `aria-invalid`, `aria-describedby`, `disabled` and `aria-label` reach the
	 * TRIGGER, the element a `<label for>` names and the one that carries the
	 * invalid edge and icon. With `aria-label` the trigger is named „Kategorie:
	 * Pacht Gartengrundstück", the field's purpose plus the pick. Without it,
	 * a `<label for>` would name the button alone („Kategorie") and the pick
	 * would never be read (a button's own text comes after its label in the
	 * name computation): once something is picked the trigger is
	 * labelled by itself (which resolves to its `<label>`) plus the value
	 * line, „Kategorie Pacht Gartengrundstück".
	 */
	import * as Popover from "../popover/index.js";
	import { cn } from "../../../utils.js";
	import { FIELD_CLASS } from "../field-class/index.js";
	import { joinField } from "../field/join.js";
	import Check from "@lucide/svelte/icons/check";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";

	type Option = { value: string; label: string };

	let {
		options,
		value = $bindable([]),
		onValueChange,
		open = $bindable(false),
		onOpenChange,
		multiple = false,
		placeholder: placeholderProp,
		searchPlaceholder: searchPlaceholderProp,
		emptyText: emptyTextProp,
		"aria-label": ariaLabelAttr,
		ariaLabel: ariaLabelAlias,
		id: ownId,
		name: ownName,
		"aria-invalid": ariaInvalid,
		"aria-describedby": ariaDescribedBy,
		disabled: ownDisabled,
		class: className,
		messages: ownMessages,
	}: {
		/** Every choice as `{ value, label }`; the search matches the label. */
		options: Option[];
		/** The chosen values, always an array (one entry unless `multiple`); bindable. */
		value?: string[];
		/** Called with the new selection (the option values) whenever it changes. */
		onValueChange?: (v: string[]) => void;
		/** Whether the list is open; bindable. */
		open?: boolean;
		/** Called when the list opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Several choices: the list stays open while you pick, and the trigger lists every label. */
		multiple?: boolean;
		placeholder?: string;
		/** The search field's placeholder inside the open list. */
		searchPlaceholder?: string;
		/** The line the list shows when the search matches nothing. */
		emptyText?: string;
		/** Names the search input and the listbox. */
		"aria-label"?: string;
		/** @deprecated Use the native `aria-label`. */
		ariaLabel?: string;
		/** The trigger's id: what a FieldGroup's `<label for>` points at. */
		id?: string;
		/** The form field name: each chosen value is submitted under it. */
		name?: string;
		/** FieldGroup's `invalid`: the red edge and the alert icon on the trigger. */
		"aria-invalid"?: boolean | "true" | "false";
		/** FieldGroup's `describedBy`: the hint or the error line. */
		"aria-describedby"?: string;
		disabled?: boolean;
		class?: string;
		/** Overrides of this instance's words (the picker family). */
		messages?: Partial<PickerMessages>;
	} = $props();
	const t = useMessages(pickerMessages, () => ownMessages);
	const placeholder = $derived(placeholderProp ?? t.placeholder);
	const searchPlaceholder = $derived(searchPlaceholderProp ?? t.search);
	const emptyText = $derived(emptyTextProp ?? t.empty);

	const ariaLabel = $derived(ariaLabelAttr ?? ariaLabelAlias);

	// Inside a Field: id, name, disabled and the describedby and invalid wiring
	// come from the field; a prop set here wins, false too.
	const field = joinField(() => ({
		id: ownId,
		name: ownName,
		disabled: ownDisabled,
		"aria-invalid": ariaInvalid,
		"aria-describedby": ariaDescribedBy,
	}));
	const id = $derived(field?.attrs ? field.attrs.id : ownId);
	const name = $derived(field?.attrs ? field.attrs.name : ownName);
	const describedBy = $derived(field?.attrs ? field.attrs["aria-describedby"] : ariaDescribedBy);
	const disabled = $derived(field ? field.disabled : !!ownDisabled);
	let query = $state("");
	let activeIndex = $state(0);
	/**
	 * Who moved the cursor. DOM focus stays in the input, so the keyboard's
	 * active option IS the focus indicator: it wears the one focus ring
	 * inset over its well; the pointer's hover keeps the well alone. The well
	 * alone measures about 1.1:1 on the popover (WCAG 2.4.7).
	 */
	let activeVia = $state<"key" | "pointer">("pointer");
	/** Whether the person has moved the cursor since the list opened. */
	let moved = false;
	let inputRef = $state<HTMLInputElement | null>(null);
	let listboxId = $props.id();
	const optionId = (i: number) => `${listboxId}-opt-${i}`;
	const valueId = `${listboxId}-value`;

	const filtered = $derived(
		options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
	);

	const selectedLabels = $derived(
		options.filter((o) => value.includes(o.value)).map((o) => o.label)
	);

	const triggerLabel = $derived(
		selectedLabels.length ? selectedLabels.join(", ") : placeholder
	);

	// Keep the active option in range whenever the filtered list shrinks/grows.
	$effect(() => {
		if (activeIndex > filtered.length - 1) {
			activeIndex = Math.max(0, filtered.length - 1);
		}
	});

	function isSelected(v: string): boolean {
		return value.includes(v);
	}

	function commit(next: string[]) {
		value = next;
		onValueChange?.(next);
	}

	function setOpen(next: boolean) {
		if (next === open) return;
		open = next;
		onOpenChange?.(next);
	}

	function toggle(v: string) {
		if (multiple) {
			const next = isSelected(v)
				? value.filter((x) => x !== v)
				: [...value, v];
			commit(next);
			// Multiple mode keeps the popover open for further toggling.
		} else {
			commit(isSelected(v) ? [] : [v]);
			setOpen(false);
		}
	}

	function onInput(e: Event) {
		query = (e.currentTarget as HTMLInputElement).value;
		activeIndex = 0;
		moved = true;
	}

	function onKeyDown(e: KeyboardEvent) {
		if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) moved = true;
		switch (e.key) {
			case "ArrowDown":
				e.preventDefault();
				activeVia = "key";
				if (filtered.length) activeIndex = (activeIndex + 1) % filtered.length;
				break;
			case "ArrowUp":
				e.preventDefault();
				activeVia = "key";
				if (filtered.length)
					activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
				break;
			case "Home":
				e.preventDefault();
				activeVia = "key";
				activeIndex = 0;
				break;
			case "End":
				e.preventDefault();
				activeVia = "key";
				activeIndex = filtered.length - 1;
				break;
			case "Enter": {
				e.preventDefault();
				const opt = filtered[activeIndex];
				// Opened and confirmed as it stood: the choice stays. Only a cursor
				// the person moved there may take the chosen option back.
				if (opt && !moved && !multiple && isSelected(opt.value)) setOpen(false);
				else if (opt) toggle(opt.value);
				break;
			}
			case "Escape":
				e.preventDefault();
				// Stop the surface beneath (e.g. the FilterBar mobile Sheet/Dialog)
				// from also closing on this Escape.
				e.stopPropagation();
				setOpen(false);
				break;
		}
	}

	// Each time the popover opens: the full list, the cursor on the first chosen
	// option (as a native select), and no focus ring on it. The search input has
	// the focus and shows it; the option's ring comes with the first arrow key.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			query = "";
			activeVia = "pointer";
			moved = false;
			activeIndex = Math.max(0, options.findIndex((o) => isSelected(o.value)));
		});
	});

	// Follow the active option with the scroll viewport during keyboard nav —
	// max-h-64 + overflow-y-auto means ArrowDown/End past the fold would
	// otherwise move the active descendant off-screen.
	$effect(() => {
		if (!open) return;
		document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
	});

	// One normalised verdict for the attribute AND the chevron's room for the
	// alert icon: the prop type allows the string "false", which is truthy,
	// so a bare `ariaInvalid &&` moved the chevron for an icon never drawn.
	const invalid = $derived(field ? field.invalid : ariaInvalid === true || ariaInvalid === "true");
</script>

<Popover.Root bind:open={() => open, setOpen}>
	<Popover.Trigger
		data-slot="combobox-trigger"
		{id}
		{disabled}
		aria-invalid={invalid ? "true" : undefined}
		aria-describedby={describedBy}
		aria-label={ariaLabel
			? selectedLabels.length
				? `${ariaLabel}: ${triggerLabel}`
				: ariaLabel
			: undefined}
		aria-labelledby={!ariaLabel && id && selectedLabels.length ? `${id} ${valueId}` : undefined}
		title={selectedLabels.length ? triggerLabel : undefined}
		class={cn(
			FIELD_CLASS,
			// A field-shaped trigger: the field baseline, plus room for two
			// lines of a long selection on a phone (it grows past 44px instead
			// of clipping a member's name), one line with an ellipsis from sm.
			"flex h-auto items-center justify-between gap-2 text-start",
			// 8px, less where a compact row makes the control lower than that needs.
			"py-[min(0.5rem,calc((var(--au-control-h-md)-1lh)/2-1px))]",
			// While its list is open the trigger holds the hover edge: the focus is in the list.
			"data-[state=open]:not-aria-invalid:border-field-edge-hover",
			// Invalid: FIELD_CLASS's alert icon moves just inside the chevron,
			// as on Select, instead of under it.
			"aria-invalid:bg-position-[right_2.25rem_center] rtl:aria-invalid:bg-position-[left_2.25rem_center] aria-invalid:pe-3",
			className
		)}
	>
		<span
			id={valueId}
			class={cn(
				"line-clamp-2 min-w-0 sm:line-clamp-1",
				!selectedLabels.length && "text-placeholder"
			)}
		>
			{triggerLabel}
		</span>
		<!-- The Select's glyph: two field-shaped triggers side by side in one
		     form (the Ausgabe sheet) read as two different controls with two
		     glyphs. Search is what the open list adds. -->
		<ChevronDown
			class={cn("size-4 shrink-0 text-ink-500", disabled && "text-ink-300", invalid && "ms-6")}
			aria-hidden="true"
			strokeWidth={1.75}
		/>
	</Popover.Trigger>
	{#if name}
		{#each value as v (v)}<input type="hidden" {name} value={v} {disabled} />{/each}
	{/if}
	<Popover.Content
		data-slot="combobox-content"
		class="w-(--bits-popover-anchor-width) min-w-72 rounded-surface p-0 shadow-elev-3 forced-colors:border forced-colors:border-[CanvasText]"
		onOpenAutoFocus={(e) => {
			// Keep focus on our search input instead of the first option.
			e.preventDefault();
			inputRef?.focus();
		}}
	>
		<div class="flex flex-col">
			<input
				bind:this={inputRef}
				bind:value={query}
				role="combobox"
				aria-expanded={open}
				aria-controls={listboxId}
				aria-activedescendant={filtered.length ? optionId(activeIndex) : undefined}
				aria-autocomplete="list"
				aria-label={ariaLabel ?? searchPlaceholder}
				placeholder={searchPlaceholder}
				autocomplete="off"
				class="h-control-md rounded-t-surface border-b border-hairline bg-transparent px-3 text-base placeholder:text-placeholder focus-visible:focus-ring-inset md:pointer-fine:text-lead"
				oninput={onInput}
				onkeydown={onKeyDown}
			/>
			<ul
				id={listboxId}
				role="listbox"
				aria-multiselectable={multiple}
				aria-label={ariaLabel ?? placeholder}
				class="max-h-64 overflow-y-auto overscroll-contain p-1"
			>
				{#each filtered as opt, i (opt.value)}
					<!-- Keyboard nav is driven by the controlling combobox input
					     (aria-activedescendant); the option itself is pointer-only. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id={optionId(i)}
						role="option"
						aria-selected={isSelected(opt.value)}
						aria-label={opt.label}
						title={opt.label}
						data-slot="combobox-item"
						data-active={i === activeIndex ? activeVia : undefined}
						class={cn(
							"flex min-h-option cursor-default items-center gap-2 rounded-inner px-2 py-1.5 text-body select-none",
							"data-active:bg-muted data-active:text-ink-900",
							"data-[active=key]:focus-ring-inset",
							// Forced colours repaint bg-muted as Canvas, and the listbox
							// is driven by aria-activedescendant, so the active row is a
							// keyboard user's only focus cue: it takes the system
							// selection pair, the check included (2.4.7).
							"forced-colors:data-active:forced-color-adjust-none forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText] forced-colors:data-active:[&_svg]:text-[HighlightText]",
							isSelected(opt.value) ? "font-medium text-ink-900" : "text-ink-700"
						)}
						onclick={() => toggle(opt.value)}
						onmousemove={() => {
							activeVia = "pointer";
							activeIndex = i;
							moved = true;
						}}
					>
						<Check
							class={cn(
								"size-4 shrink-0 text-primary-text",
								!isSelected(opt.value) && "invisible"
							)}
							aria-hidden="true"
							strokeWidth={2.25}
						/>
						<span class="line-clamp-2 min-w-0">{opt.label}</span>
					</li>
				{:else}
					<li class="px-2 py-2.5 text-body text-ink-500">{emptyText}</li>
				{/each}
			</ul>
		</div>
	</Popover.Content>
</Popover.Root>
