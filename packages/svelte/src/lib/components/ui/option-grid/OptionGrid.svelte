<script lang="ts" module>
	import type { Snippet } from 'svelte';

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
	import { OPTION_CLASS, OPTION_PAIRS, OPTION_TEXT } from './option-class.js';

	/**
	 * OptionGrid — a compact radio grid of mutually exclusive presets.
	 *
	 * Native `<input type="radio">` under the hood, deliberately: arrow-key
	 * navigation, the roving tab stop and screen-reader group semantics all come
	 * for free and none of them are re-implementable to the same quality. The
	 * input is visually hidden but focusable; the card reacts through `peer-*`.
	 *
	 * For choosing a VALUE from a small set. Switching between views of the same
	 * data is Tabs `variant="segmented"` — different question, different
	 * semantics (tablist).
	 *
	 * The selected dot hangs off the LABEL (`has-[:checked]`),
	 * not off the input's `peer`: `peer-*` only reaches the input's siblings,
	 * and the dot is nested inside the ring, so a `peer-*` rule draws a checked radio as
	 * an empty pink ring that read like focus.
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
				class={[
					OPTION_CLASS,
					// The chosen card keeps its tint and edge under the pointer.
					'not-has-[:checked]:hover:border-field-edge-hover not-has-[:checked]:hover:bg-secondary',
					'has-[:checked]:border-(--au-selected-edge) has-[:checked]:bg-(--au-selected-tint)',
					// Forced colours: the system frames every option alike, so the
					// chosen one takes a Highlight edge (the dot below is its cue).
					'forced-colors:has-[:checked]:border-[Highlight]',
					// The label draws the focus: the radio inside is visually hidden.
					'has-[:focus-visible]:focus-ring',
					option.full && columns === 2 && 'col-span-full'
				]}
			>
				<input
					type="radio"
					{name}
					value={option.value}
					checked={value === option.value}
					onchange={() => pick(option.value)}
					class="peer sr-only"
				/>
				<span
					data-slot="option-radio"
					class="grid size-5 shrink-0 place-items-center rounded-full border-[length:var(--au-edges-mark-width,1.5px)] border-control-border bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] transition-colors duration-(--dur-fast) peer-checked:border-(--au-selected) peer-checked:[--option-dot:1] forced-colors:forced-color-adjust-none forced-colors:border-[CanvasText] forced-colors:bg-[Canvas] forced-colors:peer-checked:border-[Highlight]"
				>
					<span
						data-slot="option-dot"
						class="size-2.5 rounded-full bg-(--au-selected) [opacity:var(--option-dot,0)] transition-opacity duration-(--dur-fast) forced-colors:bg-[Highlight]"
					></span>
				</span>
				{#if option.sub}
					<span class={OPTION_TEXT}>
						<span class="block text-body leading-tight font-semibold text-ink-900">{option.label}</span>
						<span class="mt-0.5 block text-meta leading-snug text-ink-500">{option.sub}</span>
					</span>
				{:else}
					<span class={[OPTION_TEXT, 'text-body leading-tight font-semibold text-ink-700']}>{option.label}</span>
				{/if}
			</label>
			{#if branch && value === option.value}
				<div class={['border-s-2 border-hairline ps-3.5', columns === 2 && 'col-span-full']} data-slot="option-branch">
					{@render branch(option.value)}
				</div>
			{/if}
		{/each}
	</div>
</fieldset>
