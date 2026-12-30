<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';

	/** Native input attributes reach the input (C-ROOT-4); `class` styles the row frame. */
	type Native = Omit<
		HTMLInputAttributes,
		| 'children'
		| 'checked'
		| 'disabled'
		| 'readonly'
		| 'size'
		| 'type'
		| 'name'
		| 'value'
		| 'required'
		| 'onchange'
	>;

	export type CheckboxRowProps = WithElementRef<Native, HTMLInputElement> & {
		/** Whether the box is checked; bindable. */
		checked?: boolean;
		/** Mixed: some of what the box stands for is selected, shown while unchecked. */
		indeterminate?: boolean;
		/** Fires with the new state after a toggle. */
		onCheckedChange?: (checked: boolean) => void;
		disabled?: boolean;
		/** Shows the state, cannot be changed, stays focusable and is submitted. */
		readonly?: boolean;
		/** The visible label, rendered as text. Use `children` for richer content. */
		label?: string;
		/** A second line under the label; it describes the box for screen readers. */
		description?: string;
		/** The form field name of the box. */
		name?: string;
		/** The value the form submits while checked. */
		value?: string;
		/** Whether the form needs the box checked. */
		required?: boolean;
		/** Marks the unchecked box as failing its question. */
		invalid?: boolean;
		/**
		 * When the row holds at least the control height: `coarse` (default) only
		 * under a coarse pointer, `always` on every pointer.
		 */
		touchHeight?: 'coarse' | 'always';
		/** The visible label as markup; replaces `label`. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * CheckboxRow — a checkbox that owns its whole row: the box, a visible
	 * label, an optional description, the row as the click target and a row
	 * at least as tall as the control height token. Use it for labelled
	 * lists, where `Checkbox` alone leaves rows as tall as their text.
	 */
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import { getContext } from 'svelte';
	import { cn } from '../../../utils.js';
	import type { FieldContext } from '../field/context.svelte.js';
	import { guardProblem } from '../_shared/guard-problem.svelte.js';
	import Checkbox from './Checkbox.svelte';

	const uid = $props.id();

	let {
		ref = $bindable(null),
		class: className,
		checked = $bindable(false),
		indeterminate = false,
		onCheckedChange,
		disabled,
		label,
		description,
		name,
		value,
		required,
		invalid,
		touchHeight = 'coarse',
		children,
		'aria-labelledby': ariaLabelledby,
		'aria-describedby': ariaDescribedby,
		...rest
	}: CheckboxRowProps = $props();

	const labelId = $derived(`${uid}-label`);
	const descriptionId = $derived(`${uid}-description`);
	const errorId = $derived(`${uid}-error`);

	/** A row that no Field stands around says itself why the form did not go. */
	const guard = guardProblem(() => ref, { alone: true });

	// The Field's label names the row too; the Checkbox inside joins the Field.
	const field = getContext<FieldContext | undefined>(Symbol.for('aurora.field'));

	// The row's own ids first (after the Field's label), then whatever the consumer points at.
	const join = (...ids: (string | undefined | null | false)[]) => ids.filter(Boolean).join(' ') || undefined;
	const labelledby = $derived(join(field?.renderedLabelId, labelId, ariaLabelledby));
	const describedby = $derived(join(description && descriptionId, guard.message !== null && errorId, ariaDescribedby));
</script>

<div
	data-slot="checkbox-row"
	data-touch-height={touchHeight}
	data-disabled={disabled ? '' : undefined}
	class={cn('checkbox-row flex w-full', className)}
>
	<Checkbox
		bind:ref
		bind:checked
		{indeterminate}
		{onCheckedChange}
		{disabled}
		{name}
		{value}
		{required}
		{...rest}
		data-slot="checkbox-row-input"
		aria-invalid={invalid || guard.message !== null || (rest['aria-invalid'] !== undefined && rest['aria-invalid'] !== false && rest['aria-invalid'] !== 'false') ? 'true' : undefined}
		aria-labelledby={labelledby}
		aria-describedby={describedby}
		class={cn(
			'grid w-full gap-3 py-2 text-lead',
			touchHeight === 'always' ? 'min-h-control-md' : 'pointer-coarse:min-h-control-md'
		)}
		labelProps={{ class: 'flex min-w-0 flex-col' }}
	>
		<span id={labelId} data-slot="checkbox-row-label" class="text-ink-900 group-data-disabled/checkbox:text-ink-500">
			{#if children}{@render children()}{:else}{label}{/if}
		</span>
		{#if description}
			<span id={descriptionId} data-slot="checkbox-row-description" class="text-meta text-ink-500">
				{description}
			</span>
		{/if}
		{#if guard.message !== null}
			<span
				id={errorId}
				data-slot="checkbox-row-error"
				class="flex items-start gap-1.5 text-meta text-severity-critical-text"
			>
				<CircleAlertIcon class="mt-px size-3.5 flex-none" aria-hidden="true" /><span class="text-balance">{guard.message}</span>
			</span>
		{/if}
	</Checkbox>
</div>
