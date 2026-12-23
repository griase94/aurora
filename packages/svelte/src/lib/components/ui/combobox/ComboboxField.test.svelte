<script lang="ts">
	import { untrack } from "svelte";
	import * as Field from "../field/index.js";
	import type { FieldRootProps } from "../field/FieldRoot.svelte";
	import { Combobox } from "./index.js";

	let {
		root = {},
		own = {},
		initial = ["a"],
		onreset,
	}: {
		root?: Partial<FieldRootProps>;
		/** Props set on the Combobox itself. */
		own?: Record<string, unknown>;
		initial?: string[];
		/** The caller's own reset listener; what it returns becomes the value. */
		onreset?: () => string[] | undefined;
	} = $props();
	let value = $state(untrack(() => initial));
</script>

<form onreset={() => (value = onreset?.() ?? value)}>
	<Field.Root {...root}>
		<Field.Label>Kind</Field.Label>
		<!-- A function binding that builds a new array on every read. -->
		<Combobox
			options={[
				{ value: "a", label: "Alpha" },
				{ value: "b", label: "Beta" },
				{ value: "c", label: "Gamma" },
			]}
			bind:value={() => [...value], (next) => (value = next)}
			{...own}
		/>
	</Field.Root>
</form>
