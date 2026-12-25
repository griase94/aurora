<script lang="ts">
	/**
	 * The failure of a table, in one place: the critical notice above rows
	 * that stay, or the error row of a body that has none. Internal.
	 */
	import { Button } from "../button/index.js";
	import { Callout } from "../callout/index.js";
	import { handOffFocus } from "../_shared/hand-off-focus.js";
	import type { TableWords } from "./context.js";

	let {
		error,
		onRetry,
		words,
	}: {
		error: string | true;
		onRetry: (() => void) | undefined;
		words: TableWords;
	} = $props();
</script>

{#snippet retry()}
	<Button variant="secondary" onclick={onRetry} {@attach handOffFocus()}>{words.retry}</Button>
{/snippet}

<Callout tone="critical" title={words.error} actions={onRetry ? retry : undefined}>
	{#if typeof error === "string"}{error}{/if}
</Callout>
