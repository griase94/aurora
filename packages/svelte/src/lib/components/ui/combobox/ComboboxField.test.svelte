<script lang="ts">
	import * as Field from "../field/index.js";
	import type { FieldRootProps } from "../field/FieldRoot.svelte";
	import { Combobox } from "./index.js";

	let { root = {} }: { root?: Partial<FieldRootProps> } = $props();
</script>

<Field.Root {...root}>
	<Field.Label>Kind</Field.Label>
	<Combobox options={[{ value: "a", label: "Alpha" }]} value={["a"]} />
</Field.Root>
