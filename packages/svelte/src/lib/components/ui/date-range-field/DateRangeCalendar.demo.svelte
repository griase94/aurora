<script lang="ts">
	// A specimen, not exported: the open calendar of one end, as it stands in
	// the popover, so a page can show the band without opening anything.
	import DateCalendar from '../date-field/DateCalendar.svelte';
	import { setDateRangeMarks } from '../date-field/date-range-marks.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { dateRangeFieldMessages } from './messages.js';

	let {
		half = 'to',
		from,
		to,
		today = '2026-10-15'
	}: { half?: 'from' | 'to'; from: string; to: string; today?: string } = $props();

	const m = useMessages(dateRangeFieldMessages);
	// svelte-ignore state_referenced_locally
	let own = $state(half === 'from' ? from : to);
	setDateRangeMarks({
		get half() {
			return half;
		},
		get other() {
			return half === 'from' ? to : from;
		},
		get words() {
			return { start: m.start, end: m.end, inside: m.inside };
		},
		get calendarName() {
			return half === 'from' ? m.start : m.end;
		},
		// No field here, only its calendar.
		typing: () => {},
		hold: () => {}
	});
</script>

<div data-slot="date-range-calendar-demo" data-aurora-plane="overlay" class="max-w-full rounded-surface bg-popover p-3 text-popover-foreground shadow-elev-3" style:width="20.25rem">
	<DateCalendar
		value={own}
		min={half === 'to' ? from : undefined}
		openAt={half === 'from' ? to : from}
		label={half === 'from' ? m.start : m.end}
		{today}
		onselect={(iso) => (own = iso)}
	/>
</div>
