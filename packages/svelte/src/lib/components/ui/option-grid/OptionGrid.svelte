<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ChoiceCardVariant } from '../radio-group/choice-card.js';

	export interface OptionGridItem {
		value: string;
		label: string;
		/** A quiet second line under the label (the payer choice). */
		sub?: string;
		/**
		 * Spans the full row. For a trailing catch-all ("Sonstiges") that is not a
		 * peer of the paired options — giving it half a row would claim it is.
		 */
		full?: boolean;
	}
</script>

<script lang="ts">
	import { onFormReset } from '../_shared/form-reset.js';
	import { useChoiceCardVariant } from '../radio-group/choice-card.js';
	import '../radio-group/radio-group.css';
	import { OPTION_PAIRS } from './option-class.js';

	/**
	 * OptionGrid — a compact radio grid of mutually exclusive presets.
	 *
	 * Native `<input type="radio">` under the hood, deliberately: arrow-key
	 * navigation, the roving tab stop and screen-reader group semantics all come
	 * for free and none of them are re-implementable to the same quality. The
	 * input is visually hidden but focusable; the card asks it (`:checked`).
	 *
	 * The card is RadioGroup's (`layout="cards"`): its stylesheet draws both, so
	 * this file has no look of its own.
	 *
	 * For choosing a VALUE from a small set. Switching between views of the same
	 * data is Tabs `variant="segmented"` — different question, different
	 * semantics (tablist).
	 */
	// Each grid is its own radio group unless the caller names it: two grids
	// on one page (the Handbuch's Light and Dark panels) that share a
	// name are ONE group, and the second steals the first one's selection.
	const uid = $props.id();

	let {
		options,
		value = $bindable(''),
		name = `option-grid-${uid}`,
		legend,
		testid = 'option-grid',
		columns = 2,
		variant,
		legendClass,
		branch,
		onselect
	}: {
		/** The choices, each with its label and an optional sub line. */
		options: OptionGridItem[];
		/** The selected option's value; bindable. */
		value?: string;
		/** Form field name — set it when the grid submits with a form. */
		name?: string;
		/** The group's name; a snippet where the form draws its own section head. */
		legend: string | Snippet;
		/** The test id of the group. */
		testid?: string;
		/** `2` (default) pairs the options where the grid is wide enough for both; `1` stacks them (options with a sub line). */
		columns?: 1 | 2;
		/**
		 * The look of the cards, one with RadioGroup's. `dot` is a filled mark, a
		 * strong edge round the chosen card and a label in the size of a field's
		 * value; `ring` an open circle with a dot, a thin edge and a lower card.
		 * Unset, the context's `choiceCardVariant` applies, else `dot`.
		 */
		variant?: ChoiceCardVariant;
		/** Overrides the legend's look where the form has its own section heads. */
		legendClass?: string;
		/**
		 * What the chosen option asks next (a customer select under “Existing customer”),
		 * rendered right under it and indented, so it reads as that option's,
		 * not as one more peer. Receives the option's value.
		 */
		branch?: Snippet<[string]>;
		/** Fires only on a real user pick, never on a programmatic `value` change. */
		onselect?: (value: string) => void;
	} = $props();

	const look = useChoiceCardVariant(() => variant);

	const initial = value;
	let root = $state<HTMLFieldSetElement | null>(null);

	function pick(next: string): void {
		value = next;
		onselect?.(next);
	}

	$effect(() => {
		const owner = root?.form;
		if (!owner) return;
		// The browser has cleared every radio by then, and a caller that wrote
		// `value` in its own reset listener keeps it. A branch may hold radios
		// of another group: only this one's are set.
		return onFormReset(
			owner,
			() => value,
			(before) => {
				if (value === before) value = initial;
				for (const r of root?.querySelectorAll('input') ?? [])
					if (r.type === 'radio' && r.name === name) r.checked = r.value === value;
			}
		);
	});
</script>

<fieldset bind:this={root} data-testid={testid}>
	<legend class={legendClass ?? 'mb-2 text-meta font-bold text-ink-700'}
		>{#if typeof legend === 'string'}{legend}{:else}{@render legend()}{/if}</legend
	>
	<div class={columns === 2 ? OPTION_PAIRS : 'grid grid-cols-1 gap-2'}>
		{#each options as option (option.value)}
			<label
				data-testid="{testid}-{option.value}"
				data-selected={value === option.value ? '' : undefined}
				data-choice-card={look()}
				class={option.full && columns === 2 ? 'col-span-full' : undefined}
			>
				<input
					type="radio"
					{name}
					value={option.value}
					checked={value === option.value}
					onchange={() => pick(option.value)}
					class="sr-only"
				/>
				<span data-slot="option-radio" data-choice-mark={look()} aria-hidden="true"></span>
				<span data-choice-part="text">
					<span data-choice-part="label">{option.label}</span>
					{#if option.sub}
						<span data-choice-part="description">{option.sub}</span>
					{/if}
				</span>
			</label>
			{#if branch && value === option.value}
				<div class={['border-s-2 border-hairline ps-3.5', columns === 2 && 'col-span-full']} data-slot="option-branch">
					{@render branch(option.value)}
				</div>
			{/if}
		{/each}
	</div>
</fieldset>
