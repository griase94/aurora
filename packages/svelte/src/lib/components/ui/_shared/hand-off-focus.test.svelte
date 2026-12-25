<script lang="ts">
	import { handOffFocus } from "./hand-off-focus.js";

	let {
		here = true,
		rows = true,
		off = false,
		wrapped = false,
		prefer,
	}: {
		here?: boolean;
		rows?: boolean;
		/** Controls at the place that cannot take focus, before the first that can. */
		off?: boolean;
		/** A page with one root inside a wrapper that outlives it. */
		wrapped?: boolean;
		prefer?: () => HTMLElement | null | false;
	} = $props();
</script>

{#snippet box()}
	<div data-testid="box" {@attach handOffFocus(prefer)}><button>Try again</button></div>
{/snippet}

{#if wrapped}
	<main>
		<div>
			{#if here}
				<section>{@render box()}</section>
			{:else}
				<section><a href="#1">First row</a></section>
			{/if}
		</div>
	</main>
{:else}
	<button>Filters</button>
	<input aria-label="Search" />
	<section>
		<h2>Invoices</h2>
		{#if here}
			{@render box()}
		{:else if rows}
			{#if off}
				<button tabindex="-1">Skipped by Tab</button>
				<button style="visibility: hidden">Hidden</button>
				<div inert><button>Inert</button></div>
				<input aria-label="Filter rows" />
				<button>Refuses</button>
			{/if}
			<ul><li><a href="#1">First row</a></li><li><a href="#2">Second row</a></li></ul>
		{/if}
	</section>
	<button>After</button>
{/if}
