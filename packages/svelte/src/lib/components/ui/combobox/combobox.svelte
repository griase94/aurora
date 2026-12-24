<script lang="ts" module>
	import type { ControlSize, FieldWidth } from "../_shared/control-size.js";

	/** Height, type, inset and radius per size, as Input's; the trigger grows past it with a wrapped pick. */
	const SIZE: Record<ControlSize, string> = {
		sm: "min-h-[calc(var(--au-control-h-sm)*var(--field-box,1))] px-[calc(0.625rem*var(--field-box,1))] text-base pointer-fine:text-body",
		md: "min-h-[calc(var(--au-control-h-md)*var(--field-box,1))]",
		lg: "min-h-[calc(var(--au-control-h-lg)*var(--field-box,1))] px-[calc(1rem*var(--field-box,1))] rounded-surface text-[1.0625rem] pointer-fine:text-[1.0625rem]",
		xl: "min-h-[calc(var(--au-control-h-xl)*var(--field-box,1))] px-[calc(1.25rem*var(--field-box,1))] rounded-surface text-xl pointer-fine:text-xl",
	};

	/** 8px above and below, less where a compact row makes the control lower than that needs. */
	const PAD: Record<ControlSize, string> = {
		sm: "py-[min(0.5rem,calc((var(--au-control-h-sm)-1lh)/2-1px))]",
		md: "py-[min(0.5rem,calc((var(--au-control-h-md)-1lh)/2-1px))]",
		lg: "py-[min(0.5rem,calc((var(--au-control-h-lg)-1lh)/2-1px))]",
		xl: "py-[min(0.5rem,calc((var(--au-control-h-xl)-1lh)/2-1px))]",
	};
	/** The same, gone with the box of a read-only field. */
	const PAD_QUIET: Record<ControlSize, string> = {
		sm: "py-[calc(min(0.5rem,(var(--au-control-h-sm)-1lh)/2-1px)*var(--field-box))]",
		md: "py-[calc(min(0.5rem,(var(--au-control-h-md)-1lh)/2-1px)*var(--field-box))]",
		lg: "py-[calc(min(0.5rem,(var(--au-control-h-lg)-1lh)/2-1px)*var(--field-box))]",
		xl: "py-[calc(min(0.5rem,(var(--au-control-h-xl)-1lh)/2-1px)*var(--field-box))]",
	};

	/**
	 * The inset at the end while the chevron stands there. As on Select, the chevron and its room
	 * keep their size when someone enlarges the text, so the choice gets the space.
	 */
	const END: Record<ControlSize, string> = {
		sm: "gap-[min(0.5rem,8px)] pe-[min(0.625rem,10px)]",
		md: "gap-[min(0.5rem,8px)] pe-[min(0.75rem,12px)]",
		lg: "gap-[min(0.5rem,8px)] pe-[min(1rem,16px)]",
		xl: "gap-[min(0.5rem,8px)] pe-[min(1.25rem,20px)]",
	};
	/** Invalid: FIELD_CLASS's alert icon moves just inside the chevron and takes its size, as on Select. */
	const INVALID: Record<ControlSize, string> = {
		sm: "aria-invalid:bg-position-[right_min(2.125rem,34px)_center] rtl:aria-invalid:bg-position-[left_min(2.125rem,34px)_center] aria-invalid:pe-[min(0.625rem,10px)]",
		md: "aria-invalid:bg-position-[right_min(2.25rem,36px)_center] rtl:aria-invalid:bg-position-[left_min(2.25rem,36px)_center] aria-invalid:pe-[min(0.75rem,12px)]",
		lg: "aria-invalid:bg-position-[right_min(2.75rem,44px)_center] rtl:aria-invalid:bg-position-[left_min(2.75rem,44px)_center] aria-invalid:bg-size-[1.25rem] aria-invalid:pe-[min(1rem,16px)]",
		xl: "aria-invalid:bg-position-[right_min(3.25rem,52px)_center] rtl:aria-invalid:bg-position-[left_min(3.25rem,52px)_center] aria-invalid:bg-size-[1.5rem] aria-invalid:pe-[min(1.25rem,20px)]",
	};
	/** The chevron's distance from the text then: the alert icon and a gap of 8px. */
	const INVALID_ROOM: Record<ControlSize, string> = { sm: "ms-6", md: "ms-6", lg: "ms-7", xl: "ms-8" };
	/** Invalid and read-only: no chevron, so the alert icon sits at the size's own inset. */
	const INVALID_ALONE: Record<ControlSize, string> = {
		sm: "",
		md: "",
		lg: "aria-invalid:bg-position-[right_1rem_center] rtl:aria-invalid:bg-position-[left_1rem_center] aria-invalid:bg-size-[1.25rem] aria-invalid:pe-11",
		xl: "aria-invalid:bg-position-[right_1.25rem_center] rtl:aria-invalid:bg-position-[left_1.25rem_center] aria-invalid:bg-size-[1.5rem] aria-invalid:pe-13",
	};

	const CHEVRON: Record<ControlSize, string> = {
		sm: "size-[min(1rem,16px)]",
		md: "size-[min(1rem,16px)]",
		lg: "size-[min(1.25rem,20px)]",
		xl: "size-[min(1.5rem,24px)]",
	};
</script>

<script lang="ts">
	import type { PickerMessages } from "./messages.js";
	import { pickerMessages } from "./messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { flushSync, untrack } from "svelte";
	import { onFormReset } from "../_shared/form-reset.js";
	import { accessibleLabelText } from "../smart-field/label-text.js";
	import { announce } from "../../../a11y/announce.js";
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
	 *
	 * In a form the chosen values are hidden inputs, which the browser never
	 * validates. With `required` the first one is a visually hidden text input:
	 * it blocks the submit while nothing is chosen and hands focus to the
	 * trigger. It has the name only while it holds a choice, so an empty
	 * Combobox submits nothing. A commit dispatches a bubbling `input` and
	 * `change` from inside the Field, and a form reset brings the initial
	 * value back.
	 */
	import * as Popover from "../popover/index.js";
	import { cn } from "../../../utils.js";
	import { FIELD_CLASS } from "../field-class/index.js";
	import { fieldWidthKnob, resolveControlSize } from "../_shared/control-size.js";
	import { joinField } from "../field/join.js";
	import Check from "@lucide/svelte/icons/check";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import FieldLock from "../_shared/FieldLock.svelte";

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
		readonly: ownReadonly,
		required: ownRequired,
		size,
		width,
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
		/** Shows the choice, cannot be changed, stays focusable and is submitted. */
		readonly?: boolean;
		/** A native submit stops while nothing is chosen. */
		required?: boolean;
		/** Control height on the size map; default `md`. */
		size?: ControlSize;
		/** Caps the field's width by its content type; default `full` (the column's width). The open list keeps its own least width. */
		width?: FieldWidth;
		class?: string;
		/** Overrides of this instance's words (the picker family). */
		messages?: Partial<PickerMessages>;
	} = $props();
	const t = useMessages(pickerMessages, () => ownMessages);
	const placeholder = $derived(placeholderProp ?? t.placeholder);
	const searchPlaceholder = $derived(searchPlaceholderProp ?? t.search);
	const emptyText = $derived(emptyTextProp ?? t.empty);

	const sz = $derived(resolveControlSize(size));
	// A string: the trigger is a component, which takes no `style:` directive.
	const widthKnob = $derived(fieldWidthKnob(width));

	const ariaLabel = $derived(ariaLabelAttr ?? ariaLabelAlias);

	// Inside a Field: id, name, required, disabled, readonly and the describedby
	// and invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => ({
		id: ownId,
		name: ownName,
		disabled: ownDisabled,
		readonly: ownReadonly,
		required: ownRequired,
		"aria-invalid": ariaInvalid,
		"aria-describedby": ariaDescribedBy,
	}));
	const id = $derived(field?.attrs ? field.attrs.id : ownId);
	const name = $derived(field?.attrs ? field.attrs.name : ownName);
	const describedBy = $derived(field?.attrs ? field.attrs["aria-describedby"] : ariaDescribedBy);
	const disabled = $derived(field ? field.disabled : !!ownDisabled);
	const locked = $derived(field ? field.readonly : !!ownReadonly);
	const needed = $derived(field ? field.required : !!ownRequired);
	const shown = $derived(open && !locked);
	const initial = untrack(() => [...value]);
	let triggerRef = $state<HTMLElement | null>(null);
	let standIn = $state<HTMLInputElement | null>(null);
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

	/**
	 * The field's name, for the parts of the open list: they stand in another
	 * layer, where neither the `<label>` nor the trigger's name reaches them.
	 */
	const fieldName = $derived.by(() => {
		if (ariaLabel || !shown || !triggerRef) return ariaLabel ?? undefined;
		const by = field?.attrs?.["aria-labelledby"];
		const label = by ? document.getElementById(by) : (triggerRef as HTMLButtonElement).labels?.[0];
		return (label && accessibleLabelText(label)) || undefined;
	});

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
		// The hidden inputs hold the new value before a form listener reads them.
		flushSync();
		const from = standIn ?? triggerRef;
		from?.dispatchEvent(new Event("input", { bubbles: true }));
		from?.dispatchEvent(new Event("change", { bubbles: true }));
	}

	$effect(() => {
		const owner = (triggerRef as HTMLButtonElement | null)?.form;
		if (!owner) return;
		// A caller that wrote `value` in its own reset listener keeps it.
		// Compared by content, since a function binding may build a new array
		// on every read.
		return onFormReset(
			owner,
			() => [...value],
			(before) => {
				if (value.length === before.length && value.every((v, i) => v === before[i])) value = [...initial];
			},
		);
	});

	function setOpen(next: boolean) {
		if (next === open || (next && locked)) return;
		open = next;
		onOpenChange?.(next);
	}

	function toggle(v: string) {
		if (locked) return;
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
				if (opt && !moved && isSelected(opt.value)) setOpen(false);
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
		if (!shown) return;
		untrack(() => {
			query = "";
			activeVia = "pointer";
			moved = false;
			activeIndex = Math.max(0, options.findIndex((o) => isSelected(o.value)));
		});
	});

	// The list's last row says it to the eye only: focus stays in the search input.
	// After the effect above, so the last search is gone when the list opens again.
	const nothing = $derived(shown && filtered.length === 0);
	$effect(() => {
		if (nothing) announce(untrack(() => emptyText), { from: untrack(() => inputRef) });
	});

	// Follow the active option with the scroll viewport during keyboard nav —
	// the list's cap and its overflow-y-auto mean ArrowDown/End past the fold would
	// otherwise move the active descendant off-screen.
	$effect(() => {
		if (!shown) return;
		document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
	});

	// One normalised verdict for the attribute AND the chevron's room for the
	// alert icon: the prop type allows the string "false", which is truthy,
	// so a bare `ariaInvalid &&` moved the chevron for an icon never drawn.
	const invalid = $derived(field ? field.invalid : ariaInvalid === true || ariaInvalid === "true");

	/** Read-only and nothing else to show: an invalid or a disabled one keeps that look. */
	const quiet = $derived(locked && !invalid && !disabled);
	/** There is a list to open; a disabled trigger keeps the glyph, dimmed. */
	const chevron = $derived(!locked || disabled);

	// A Field whose label cannot use `for` names the trigger by the label's id;
	// otherwise the trigger resolves to its own `<label>`. The pick follows.
	const labelledBy = $derived.by(() => {
		if (ariaLabel) return undefined;
		const label = field?.attrs?.["aria-labelledby"];
		if (!selectedLabels.length) return label;
		const by = label ?? id;
		return by ? `${by} ${valueId}` : undefined;
	});
</script>

<Popover.Root bind:open={() => shown, setOpen}>
	<!-- Read-only has no ARIA attribute here: a button takes no aria-readonly. -->
	<Popover.Trigger
		bind:ref={triggerRef}
		data-slot="combobox-trigger"
		data-size={sz}
		data-readonly={locked ? "" : undefined}
		style={widthKnob ? `--au-field-width: ${widthKnob}` : undefined}
		{id}
		{disabled}
		aria-invalid={invalid ? "true" : undefined}
		aria-describedby={describedBy}
		aria-label={ariaLabel
			? selectedLabels.length
				? `${ariaLabel}: ${triggerLabel}`
				: ariaLabel
			: undefined}
		aria-labelledby={labelledBy}
		title={selectedLabels.length ? triggerLabel : undefined}
		class={cn(
			FIELD_CLASS,
			SIZE[sz],
			// A field-shaped trigger: the field baseline, plus room for two
			// lines of a long selection on a phone (it grows past 44px instead
			// of clipping a member's name), one line with an ellipsis from sm.
			"flex h-auto items-center justify-between gap-2 text-start",
			PAD[sz],
			// While its list is open the trigger holds the hover edge: the focus is in the list.
			"data-[state=open]:not-aria-invalid:border-field-edge-hover",
			chevron ? [END[sz], INVALID[sz]] : INVALID_ALONE[sz],
			// Read-only: one look for every field, picked by data-aurora-readonly.
			// A button has no `readonly`, so FIELD_CLASS's own rules do not reach it.
			quiet && [
				"[--field-box:var(--au-readonly-box,1)] border-field-edge-readonly bg-(--au-field-readonly-ground)",
				"enabled:hover:not-aria-invalid:[&:not([readonly])]:border-field-edge-readonly",
				PAD_QUIET[sz],
			],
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
		{#if quiet}
			<FieldLock class="ms-[calc(-0.5rem*(1_-_var(--au-readonly-lock,1)))]" />
		{:else if chevron}
			<ChevronDown
				class={cn("shrink-0 text-ink-500", CHEVRON[sz], disabled && "text-ink-300", invalid && INVALID_ROOM[sz])}
				aria-hidden="true"
				strokeWidth={1.75}
			/>
		{/if}
	</Popover.Trigger>
	{#if needed}
		<!-- `defaultValue`, so a form reset leaves the value alone: the Combobox restores it itself. -->
		<input
			bind:this={standIn}
			data-slot="combobox-stand-in"
			type="text"
			name={value.length ? name : undefined}
			defaultValue={value[0] ?? ""}
			class="sr-only"
			aria-hidden="true"
			aria-label={ariaLabel}
			tabindex="-1"
			autocomplete="off"
			required={!value.length}
			readonly={locked}
			{disabled}
			onfocus={() => triggerRef?.focus()}
		/>
	{/if}
	{#if name}
		{#each needed ? value.slice(1) : value as v, i (i)}<input type="hidden" {name} value={v} {disabled} />{/each}
	{/if}
	<Popover.Content
		presentation="anchored"
		data-slot="combobox-content"
		aria-label={fieldName ?? placeholder}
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
				aria-label={fieldName ?? searchPlaceholder}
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
				aria-label={fieldName ?? placeholder}
				class="max-h-[min(16rem,calc(var(--bits-popover-content-available-height,100vh)-3.5rem))] overflow-y-auto overscroll-contain p-1"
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
