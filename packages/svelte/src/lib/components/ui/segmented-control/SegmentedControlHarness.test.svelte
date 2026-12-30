<script lang="ts">
	import { untrack } from "svelte";
	import * as Field from "../field/index.js";
	import type { FieldRootProps } from "../field/FieldRoot.svelte";
	import { Input } from "../input/index.js";
	import { SegmentedControl } from "./index.js";

	let {
		root,
		own = {},
		initial = "a",
		input = false,
		twin = false,
		resetTo,
	}: {
		/** With it, the control sits in a Field. */
		root?: Partial<FieldRootProps>;
		/** Props set on the SegmentedControl itself. */
		own?: Record<string, unknown>;
		initial?: string | null;
		/** An Input after the control, in the same Field. */
		input?: boolean;
		/** A second control with the same props. */
		twin?: boolean;
		/** What the form's own reset listener writes. */
		resetTo?: string | null;
	} = $props();

	const items = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
	let value = $state(untrack(() => initial));
</script>

{#snippet control()}
	<SegmentedControl {items} bind:value {...own} />
	{#if twin}<SegmentedControl {items} value="b" {...own} />{/if}
	{#if input}<Input />{/if}
{/snippet}

<form onreset={() => resetTo !== undefined && (value = resetTo)}>
	{#if root}
		<Field.Root {...root}>
			<Field.Label>Kind</Field.Label>
			{@render control()}
		</Field.Root>
	{:else}
		{@render control()}
	{/if}
</form>
