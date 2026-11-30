<script lang="ts" module>
	import type { FilterChipToggleProps } from './FilterChipToggle.svelte';

	/** @deprecated use FilterChips `mode="multiple"`. It is on its way out. */
	export type TogglePillProps = Omit<FilterChipToggleProps, 'count'>;
</script>

<script lang="ts">
	/**
	 * @deprecated FilterChips absorbs TogglePill. A row or grid of
	 * on/off filters is `<FilterChips mode="multiple" options value
	 * onValueChange />` (with `layout="grid"` for the month picker), which
	 * also brings „Alle zurücksetzen". This wrapper keeps existing
	 * filter bars compiling untouched until they move over; it is on its way out.
	 * It renders exactly the chip FilterChips draws (FilterChipToggle).
	 */
	import FilterChipToggle from './FilterChipToggle.svelte';

	let props: TogglePillProps = $props();
</script>

<FilterChipToggle {...props} />
