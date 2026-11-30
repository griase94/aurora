<script lang="ts">
	import BottomSheet from './BottomSheet.svelte';

	let { isOpen, onclose }: { isOpen: () => boolean; onclose?: () => void } = $props();
</script>

<!-- A plain button as the content, and no SheetTile anywhere: a tile navigates
     through the router, and navigation is not what these tests are about. -->
<BottomSheet {isOpen} {onclose} title="Create" srOnlyHeader data-testid="test-sheet">
	<button type="button">Expense</button>
</BottomSheet>
