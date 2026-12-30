<script lang="ts">
	/**
	 * Internal: one end of a DateRangeField. A FieldGroup with a DateField, and
	 * around them what this end's calendar needs to know of the other
	 * (`date-range-marks.ts`). A component of its own, because a context belongs
	 * to one component and each end has a different one.
	 */
	import type { ComponentProps } from 'svelte';
	import { DateField } from '../date-field/index.js';
	import { setDateRangeMarks, type DateRangeEnd, type DateRangeMarkWords } from '../date-field/date-range-marks.js';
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
		optional,
		typing,
		hold,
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
		optional: boolean;
		/** The day typed here may still become another. */
		typing?: (growing: boolean) => void;
		/** Hands the pair this end's field. */
		hold: (end: DateRangeEnd) => void;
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
		},
		get calendarName() {
			return calendarName;
		},
		typing: (growing) => typing?.(growing),
		hold: (end) => hold(end)
	});
</script>

<FieldGroup {label} for={id} {required} {optional} {hint} class="date-range-half">
	{#snippet children({ describedBy })}
		<DateField
			{...field}
			{id}
			name={name ?? ''}
			bind:value={() => value, (day) => (value = day ?? '')}
			{required}
			{label}
			openAt={other || undefined}
			aria-describedby={describedBy}
		/>
	{/snippet}
</FieldGroup>
