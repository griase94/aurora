<script lang="ts">
	import { handOffFocus } from "./hand-off-focus.js";

	let {
		here = true,
		rows = true,
		prefer,
	}: {
		here?: boolean;
		rows?: boolean;
		prefer?: () => HTMLElement | null | false;
	} = $props();
</script>

<input aria-label="Search" />
<section>
	<h2>Invoices</h2>
	{#if here}
		<div data-testid="box" {@attach handOffFocus(prefer)}><button>Try again</button></div>
	{:else if rows}
		<ul><li><a href="#1">First row</a></li><li><a href="#2">Second row</a></li></ul>
	{/if}
</section>
<button>After</button>
