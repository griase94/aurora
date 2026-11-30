<script lang="ts">
	/**
	 * @deprecated FilterChips absorbs MultiselectChip. A row of active
	 * filters is `<FilterChips mode="removable" items onRemove onReset />`,
	 * which also brings „Alle zurücksetzen" and keeps focus in the row after a
	 * removal. This wrapper keeps the FilterBar, the list head and two routes
	 * compiling untouched until they adopt FilterChips; the next major version removes it. It renders
	 * exactly the chip FilterChips draws (FilterChipRemovable).
	 */
	import FilterChipRemovable from "./FilterChipRemovable.svelte";

	let props: {
		/** What the filter is, the chip's first half. */
		label: string;
		/** The filter's current value, the chip's second half. */
		value: string;
		/** Called when the × is pressed (or Backspace or Delete on it). */
		onRemove: () => void;
		class?: string;
		/** For the one chip a page needs to name. */
		"data-testid"?: string;
	} = $props();
</script>

<FilterChipRemovable {...props} />
