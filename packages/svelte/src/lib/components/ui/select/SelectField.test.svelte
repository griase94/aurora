<script lang="ts">
	import { untrack } from "svelte";
	import * as Field from "../field/index.js";
	import type { FieldRootProps } from "../field/FieldRoot.svelte";
	import { Select } from "./index.js";

	interface Kind {
		name: string;
	}

	let {
		root = {},
		own = {},
		initial = "a",
		options = ["", "a", "b"],
		onvalue,
	}: {
		root?: Partial<FieldRootProps>;
		/** Props set on the Select itself. */
		own?: Record<string, unknown>;
		initial?: string | Kind;
		options?: readonly (string | Kind)[];
		/** Hears every write of the binding. */
		onvalue?: (value: unknown) => void;
	} = $props();
	let value = $state.raw<unknown>(untrack(() => initial));

	/** What a script of the app does. */
	export function set(next: unknown) {
		value = next;
	}
</script>

<form>
	<Field.Root name="kind" {...root}>
		<Field.Label>Kind</Field.Label>
		<Select bind:value={() => value, (next) => { value = next; onvalue?.(next); }} {...own}>
			{#each options as option, i (i)}
				<option value={option}>{typeof option === "string" ? option || "Choose" : option.name}</option>
			{/each}
		</Select>
	</Field.Root>
</form>
