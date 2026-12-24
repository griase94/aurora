<script lang="ts">
	/**
	 * Internal: one end of a DateRangeField. A FieldGroup with a DateField, and
	 * around them what this end's calendar needs to know of the other
	 * (`date-range-marks.ts`). A component of its own, because a context belongs
	 * to one component and each end has a different one.
	 */
	import type { ComponentProps } from 'svelte';
	import { DateField } from '../date-field/index.js';
	import { setDateRangeMarks, type DateRangeMarkWords } from '../date-field/date-range-marks.js';
	import { FieldGroup } from '../field-group/index.js';

	type Field = ComponentProps<typeof DateField>;

	let {
		half,
		id,
		name,
		label,
		calendarName,
		hint,
		value = $bindable(''),
		other,
		words,
		required,
		...field
	}: {
		half: 'from' | 'to';
		id: string;
		name?: string;
		label: string;
		/** Names the calendar: "From" alone says nothing in a dialog's title. */
		calendarName: string;
		hint?: string;
		value?: string;
		/** The day at the other end, ISO or "". */
		other: string;
		words: DateRangeMarkWords;
		required: boolean;
	} & Pick<
		Field,
		'min' | 'max' | 'minError' | 'disabled' | 'readonly' | 'error' | 'years' | 'today' | 'statusAt' | 'onValueChange' | 'onstate'
	> = $props();

	setDateRangeMarks({
		get half() {
			return half;
		},
		get other() {
			return other;
		},
		get words() {
			return words;
		}
	});
</script>

<FieldGroup {label} for={id} {required} {hint} class="date-range-half">
	{#snippet children({ describedBy })}
		<DateField
			{...field}
			{id}
			{name}
			bind:value
			{required}
			label={calendarName}
			openAt={other || undefined}
			aria-describedby={describedBy}
		/>
	{/snippet}
</FieldGroup>
