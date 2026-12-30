<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLFieldsetAttributes } from "svelte/elements";
	import type { Accessors, ItemState, Option, OptionKey } from "../../../engines/collection/index.js";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize } from "../_shared/control-size.js";
	import type { RadioGroupMessages } from "./messages.js";
	import type { RadioIndicator } from "./indicator.js";
	import type { ChoiceCardVariant } from "./choice-card.js";

	/** The default item shape: the collection's `Option` (value, label, disabled, description). */
	export type RadioItem<K extends string = string> = Option<K>;

	/** What an `item` snippet receives: the collection's item state, with the radio's own. */
	export interface RadioItemState extends ItemState {
		/** The item is the group's answer. */
		checked: boolean;
		/** Why the item is off, when `getDisabled` gave a reason. */
		reason: string | undefined;
	}

	export type RadioGroupProps<T, K extends string = OptionKey<T>> = WithElementRef<
		Omit<HTMLFieldsetAttributes, "children">,
		HTMLFieldSetElement
	> &
		Accessors<T, K> & {
			/** The choices, in order; designed for twelve or fewer. */
			items: readonly T[];
			/** The item's identity: what `value` holds and the form submits; default `item.value`. */
			getKey?: (item: T) => K;
			/** The item's text, for the label and for screen readers; default `item.label`. */
			getLabel?: (item: T) => string;
			/** Whether an item is off; a string is the reason, shown as its description. Default `item.disabled`. */
			getDisabled?: (item: T) => boolean | string;
			/** A second line under the item's label, linked to its radio; default `item.description`. */
			getDescription?: (item: T) => string | undefined;
			/** A card that spans the whole row in `cards` (a catch-all "Other"); a normal row in `list`. */
			getWide?: (item: T) => boolean;
			value?: NoInfer<K> | null;
			/** Called after the person chose an item, with the value the group now holds. */
			onValueChange?: (value: K | null) => void;
			/** `list` (default) or `cards`, which fills the column. */
			layout?: "list" | "cards";
			/**
			 * `cards` only: the look, one with OptionGrid's. `dot` is a filled mark, a
			 * strong edge round the chosen card and a label in the size of a field's
			 * value; `ring` an open circle with a dot, a thin edge and a lower card.
			 * Unset, the context's `choiceCardVariant` applies, else `dot`.
			 */
			variant?: ChoiceCardVariant;
			/** `list` only: `vertical` (default) or `horizontal` (wraps). */
			orientation?: "vertical" | "horizontal";
			/** `cards` only: the most columns; default `"auto"` (by the group's width). */
			columns?: 1 | 2 | 3 | "auto";
			/** The group's visible name, rendered as its legend. Inside a Field, the Field's label names it. */
			label?: string;
			/** One line under the legend. */
			description?: string;
			/** The error line under the group; marks it invalid. */
			error?: string;
			/** The name every radio submits under; default a unique id, so two groups never merge. */
			name?: string;
			/** The id of the form the radios belong to, when they sit outside it. */
			form?: string;
			required?: boolean;
			disabled?: boolean;
			/** Shows the answer, cannot be changed, one tab stop, still submitted (`aria-readonly`). */
			readonly?: boolean;
			invalid?: boolean;
			/** The control's scale; default `md`. */
			size?: ControlSize;
			/** Renders one choice's text; its label and description when absent. */
			item?: Snippet<[T, RadioItemState]>;
			/** Overrides the component's own words. */
			messages?: Partial<RadioGroupMessages>;
			/**
			 * `list` only: overrides {@link RADIO_INDICATOR} (the specimens show both).
			 * @studio
			 */
			indicator?: RadioIndicator;
		};
</script>

<script lang="ts" generics="T, K extends string = OptionKey<T>">
	/**
	 * @component
	 * RadioGroup: one answer from a short list, as native radios in a
	 * fieldset (`role="radiogroup"`). Tab enters at the answer, arrows move
	 * and choose. `list` is a column of rows, `cards` a grid of cards that
	 * fills the column. Inside a Field (`labelable={false}`) the Field's label
	 * names the group.
	 */
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
	import { resolveControlSize } from "../_shared/control-size.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { useWords } from "../_shared/words.js";
	import { guardProblem } from "../_shared/guard-problem.svelte.js";
	import { ownRequiredWords } from "../_shared/required-words.js";
	import { joinField } from "../field/join.js";
	import { formHasSummary } from "../field-messages/jump.js";
	import { radioGroupMessagesEn } from "./messages.js";
	import { RADIO_INDICATOR } from "./indicator.js";
	import { useChoiceCardVariant } from "./choice-card.js";
	import "./radio-group.css";

	let {
		ref = $bindable(null),
		class: className,
		items,
		getKey = (it: T) => (it as Option<K>).value,
		getLabel = (it: T) => (it as Option).label,
		getDisabled = (it: T) => (it as Option).disabled ?? false,
		getDescription = (it: T) => (it as Option).description,
		getWide,
		value = $bindable(null),
		onValueChange,
		layout = "list",
		variant,
		orientation = "vertical",
		columns = "auto",
		label,
		description,
		error,
		name,
		form,
		required,
		disabled,
		readonly,
		invalid,
		size,
		item,
		messages,
		indicator = RADIO_INDICATOR,
		...rest
	}: RadioGroupProps<T, K> = $props();

	const words = useWords("radioGroup", radioGroupMessagesEn, () => messages);
	const t = $derived(words());
	const look = useChoiceCardVariant(() => variant);
	const card = $derived(layout === "cards" ? look() : undefined);
	const uid = $props.id();
	const initial = value;

	/** The submit guard's word where no Field stands around; the caller's error goes first. */
	const guard = guardProblem(() => ref, { alone: true });
	const problem = $derived(error ? null : guard.message);
	const ownDescribedBy = $derived(
		[description && `${uid}-d`, (error || problem !== null) && `${uid}-e`, rest["aria-describedby"]].filter(Boolean).join(" ") ||
			undefined,
	);
	const field = joinField(
		() => ({
			id: rest.id,
			name,
			required,
			disabled,
			readonly,
			"aria-invalid": invalid ?? (error || problem !== null ? true : undefined),
			"aria-describedby": ownDescribedBy,
		}),
		() => () => focusAnswer(),
		false,
	);
	const fa = $derived(field?.attrs);
	const off = $derived(field ? field.disabled : !!disabled);
	const locked = $derived(field ? field.readonly : !!readonly);
	const bad = $derived(field ? field.invalid : !!invalid || !!error || problem !== null);
	const needed = $derived(field ? field.required : !!required);
	/** Read-only cannot be answered, so it never stops a form. */
	const asked = $derived(needed && !locked);
	const groupName = $derived(fa?.name ?? name ?? uid);
	const sz = $derived(resolveControlSize(size));
	/** The form's ErrorSummary speaks for every field. */
	const summaryOwned = $derived(formHasSummary(ref));

	const inputs = () => [...(ref?.querySelectorAll<HTMLInputElement>('[data-slot="radio-group-input"]') ?? [])];

	function focusAnswer() {
		const all = inputs().filter((r) => !r.disabled);
		(all.find((r) => r.checked) ?? all[0])?.focus();
	}

	function pick(key: K) {
		const prev = value;
		value = key; // a function binding may refuse: read it back
		for (const r of inputs()) r.checked = r.value === value;
		if (value === prev) return;
		onValueChange?.(value);
	}

	// The browser's bubble and the form's summary say the same words, on the
	// first radio that can take focus; every other one stays clear. Reading
	// the keys and disabled flags re-runs it when the order or the disabled
	// set changes, an in-place change of `items` included.
	const shape = $derived(items.map((it) => `${getKey(it)}:${!!getDisabled(it)}`).join("\n"));
	$effect(() => {
		void [items.length, shape, off];
		const message = asked && value == null ? (ownRequiredWords(ref) ?? t.required) : "";
		const all = inputs();
		for (const r of all) r.setCustomValidity("");
		all.find((r) => !r.disabled)?.setCustomValidity(message);
	});

	$effect(() => {
		const owner = inputs()[0]?.form;
		if (!owner) return;
		// The browser has cleared every radio by then, and a caller that wrote
		// `value` in its own reset listener keeps it.
		return onFormReset(
			owner,
			() => value,
			(before) => {
				if (value === before) value = initial;
				for (const r of inputs()) r.checked = r.value === value;
			},
		);
	});
</script>

<!-- No box of its own to carry the icon, so it stands before the sentence, as under a Checkbox. -->
{#snippet sentence(message: string)}
	<p id="{uid}-e" data-slot="radio-group-error">
		<CircleAlertIcon class="mt-px size-3.5 flex-none" aria-hidden="true" /><span>{message}</span>
	</p>
{/snippet}

<fieldset
	bind:this={ref}
	data-slot="radio-group"
	data-layout={layout}
	data-orientation={orientation}
	data-columns={columns}
	data-size={sz}
	data-indicator={indicator}
	data-disabled={off ? "" : undefined}
	data-readonly={locked ? "" : undefined}
	data-invalid={bad ? "" : undefined}
	role="radiogroup"
	disabled={off}
	aria-readonly={locked ? "true" : undefined}
	aria-required={needed ? "true" : undefined}
	aria-invalid={bad ? "true" : undefined}
	class={className}
	{...rest}
	id={fa?.id ?? rest.id}
	aria-labelledby={fa?.["aria-labelledby"] ?? rest["aria-labelledby"]}
	aria-describedby={fa ? fa["aria-describedby"] : ownDescribedBy}
	onkeydown={(e) => {
		rest.onkeydown?.(e);
		if (locked && e.key.startsWith("Arrow")) e.preventDefault();
	}}
>
	{#if label}
		<legend data-slot="radio-group-legend">{label}</legend>
	{/if}
	{#if description}
		<p id="{uid}-d" data-slot="radio-group-description">{description}</p>
	{/if}
	<div data-slot="radio-group-items">
		{#each items as it, index (getKey(it))}
			{@const key = getKey(it)}
			{@const why = getDisabled(it)}
			{@const reason = typeof why === "string" ? why : undefined}
			{@const itemOff = off || !!why}
			{@const checked = key === value}
			{@const text = item ? undefined : (getDescription(it) ?? reason)}
			<label
				data-slot="radio-group-item"
				data-choice-card={card}
				data-state={checked ? "checked" : "unchecked"}
				data-disabled={itemOff ? "" : undefined}
				data-wide={getWide?.(it) ? "" : undefined}
			>
				<input
					type="radio"
					class="radio-group-input"
					data-slot="radio-group-input"
					name={groupName}
					value={key}
					{form}
					{checked}
					required={asked}
					disabled={itemOff}
					aria-labelledby={item ? undefined : `${uid}-${index}-l`}
					aria-describedby={text ? `${uid}-${index}-d` : undefined}
					onclick={(e) => locked && !checked && e.preventDefault()}
					onchange={() => pick(key)}
				/>
				<span
					data-slot="radio-group-indicator"
					data-choice-mark={card ?? (indicator === "ring" ? "ring" : "dot")}
					aria-hidden="true"
				></span>
				<span data-slot="radio-group-text" data-choice-part="text">
					{#if item}
						{@render item(it, { selected: checked, checked, disabled: itemOff, highlighted: false, index, reason })}
					{:else}
						<span id="{uid}-{index}-l" data-slot="radio-group-label" data-choice-part="label">{getLabel(it)}</span>
						{#if text}
							<span id="{uid}-{index}-d" data-slot="radio-group-item-description" data-choice-part="description">{text}</span>
						{/if}
					{/if}
				</span>
			</label>
		{/each}
	</div>
	<!-- Always mounted: an error that comes later is announced. -->
	<div aria-live={summaryOwned ? "off" : "polite"} data-slot="radio-group-error-live">
		{#if error}{@render sentence(error)}{/if}
	</div>
	<!-- Outside the live region: the guard has already spoken this sentence. -->
	{#if problem !== null}{@render sentence(problem)}{/if}
</fieldset>
