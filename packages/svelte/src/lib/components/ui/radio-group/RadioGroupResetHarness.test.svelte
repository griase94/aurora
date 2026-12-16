<script lang="ts">
	import { RadioGroup } from "./index.js";

	let {
		items = [
			{ value: "a", label: "A" },
			{ value: "b", label: "B" },
		],
	}: { items?: { value: string; label: string; disabled?: boolean }[] } = $props();
	let plan = $state<string | null>("a");
	/** The caller's own reset listener restores a saved value. */
	const restore = () => (plan = "b");
</script>

<form onreset={restore}>
	<RadioGroup label="L" {items} bind:value={plan} />
</form>
