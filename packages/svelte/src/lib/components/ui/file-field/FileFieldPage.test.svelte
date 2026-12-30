<script lang="ts">
	import { FileField, type FileFieldFile } from "./index.js";

	/** A page that keeps both in states of its own and writes them one by one after a save. */
	let { from }: { from: FileFieldFile } = $props();
	// svelte-ignore state_referenced_locally
	let stored = $state.raw<FileFieldFile | null>(from);
	let receipt = $state.raw<File | null>(null);
	export function load() {
		stored = { ...from };
	}
	export function clear() {
		receipt = null;
	}
</script>

<FileField aria-label="Receipt" name="receipt" removedName="receiptRemoved" bind:value={receipt} bind:stored />
