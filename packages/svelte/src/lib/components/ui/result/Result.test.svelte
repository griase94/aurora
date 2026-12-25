<script lang="ts">
	// A result with its parts, for the tests that need snippets on both sides.
	import Inbox from "@lucide/svelte/icons/inbox";
	import Result, { type ResultProps } from "./Result.svelte";

	let {
		words = "We check it and write to you.",
		withIcon = false,
		withDetails = false,
		withActions = false,
		...props
	}: Partial<ResultProps> & {
		words?: string;
		withIcon?: boolean;
		withDetails?: boolean;
		withActions?: boolean;
	} = $props();
</script>

{#snippet details()}<p>Reference 4711</p>{/snippet}
{#snippet actions()}<button type="button">Back to expenses</button>{/snippet}

<Result
	title="Expense submitted"
	headingLevel={2}
	{...props}
	icon={withIcon ? Inbox : undefined}
	details={withDetails ? details : undefined}
	actions={withActions ? actions : undefined}
>
	{words}
</Result>
