<script lang="ts">
	/** Test host: a Breadcrumbs whose caller can refuse the menu's state. */
	import Breadcrumbs from "./Breadcrumbs.svelte";
	import type { BreadcrumbItem } from "../../../nav/index.js";

	let {
		items,
		refuse = false,
		onOverflowOpenChange,
	}: { items: BreadcrumbItem[]; refuse?: boolean; onOverflowOpenChange?: (open: boolean) => void } = $props();

	let open = $state(false);
</script>

<Breadcrumbs {items} {onOverflowOpenChange} bind:overflowOpen={() => open, (next) => { if (!refuse) open = next; }} />
<output data-testid="open">{open}</output>
