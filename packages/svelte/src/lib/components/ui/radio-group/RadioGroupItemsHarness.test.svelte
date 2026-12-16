<script lang="ts">
	import { RadioGroup } from "./index.js";

	const items = $state([
		{ value: "a", label: "A", disabled: false },
		{ value: "b", label: "B", disabled: false },
	]);
	/** Disables the first item in place: the same array, a changed entry. */
	export function disableFirst() {
		items[0]!.disabled = true;
	}
</script>

<RadioGroup label="L" required {items} />
