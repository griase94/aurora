<script lang="ts">
	import { FileField } from "./index.js";

	/** A caller that takes no file. */
	let file = $state<File | null>(null);
</script>

<FileField aria-label="Receipt" bind:value={() => file, () => {}} />
