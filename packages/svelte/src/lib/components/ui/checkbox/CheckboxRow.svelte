<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';

	type Root = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onchange'>;

	export type CheckboxRowProps = WithElementRef<Root, HTMLDivElement> & {
		/** Whether the box is checked; bindable. */
		checked?: boolean;
		/** Mixed: some of what the box stands for is selected, shown while unchecked. */
		indeterminate?: boolean;
		/** Fires with the new state after a toggle. */
		onCheckedChange?: (checked: boolean) => void;
		disabled?: boolean;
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
	import { cn } from '../../../utils.js';
	import Checkbox from './Checkbox.svelte';

	const uid = $props.id();

	let {
		ref = $bindable(null),
		class: className,
		checked = $bindable(false),
		indeterminate = false,
		onCheckedChange,
		disabled = false,
		label,
		description,
		name,
		value,
		required,
		invalid,
		touchHeight = 'coarse',
		children,
		...rest
	}: CheckboxRowProps = $props();

	const labelId = $derived(`${uid}-label`);
	const descriptionId = $derived(`${uid}-description`);
</script>

<div
	bind:this={ref}
	data-slot="checkbox-row"
	data-touch-height={touchHeight}
	data-disabled={disabled ? '' : undefined}
	class={cn('flex w-full', className)}
	{...rest}
>
	<Checkbox
		bind:checked
		{indeterminate}
		{onCheckedChange}
		{disabled}
		{name}
		{value}
		{required}
		aria-invalid={invalid ? 'true' : undefined}
		aria-labelledby={labelId}
		aria-describedby={description ? descriptionId : undefined}
		labelClass="flex w-full items-center gap-3 py-2 {touchHeight === 'always'
			? 'min-h-control-md'
			: 'pointer-coarse:min-h-control-md'}"
		contentClass="flex min-w-0 flex-1 flex-col"
	>
		<span id={labelId} data-slot="checkbox-row-label" class="text-sm text-ink-900">
			{#if children}{@render children()}{:else}{label}{/if}
		</span>
		{#if description}
			<span id={descriptionId} data-slot="checkbox-row-description" class="text-xs text-ink-500">
				{description}
			</span>
		{/if}
	</Checkbox>
</div>
