<script lang="ts">
	// A result with its parts, for the tests that need snippets on both sides.
	import Inbox from "@lucide/svelte/icons/inbox";
	import Result, { type ResultProps } from "./Result.svelte";

	type Changing = Partial<ResultProps> & { words?: string };
	let {
		withIcon = false,
		withDetails = false,
		withActions = false,
		...given
	}: Changing & {
		withIcon?: boolean;
		withDetails?: boolean;
		withActions?: boolean;
	} = $props();

	let changed = $state.raw<Changing>({});
	/** New props for a result that was hydrated, where nothing else can hand them in. */
	export function change(next: Changing) {
		changed = { ...changed, ...next };
	}
	const { words = "We check it and write to you.", ...props } = $derived({ ...given, ...changed });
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
