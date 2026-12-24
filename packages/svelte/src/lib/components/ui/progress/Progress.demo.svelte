<script lang="ts">
	// An invented upload that runs by itself on a press: its share is unknown at
	// first, it finishes for a moment at the full bar, and it can fail once.
	import { onDestroy } from "svelte";
	import { Button } from "../button/index.js";
	import { Progress, type ProgressStatus } from "./index.js";

	let {
		label = "Uploading receipt.pdf",
		start = "Upload",
		fails = false,
	}: {
		label?: string;
		/** The button's words. */
		start?: string;
		/** The first run stops on the way. */
		fails?: boolean;
	} = $props();

	let run = $state(0);
	let value = $state<number | null>(null);
	let status = $state<ProgressStatus>("running");
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	const after = (ms: number, next: () => void) => (timer = setTimeout(next, ms));

	function step() {
		value = Math.min(100, (value ?? 0) + 4);
		if (fails && run === 1 && value >= 60) status = "failed";
		else if (value < 100) after(120, step);
		else after(1200, () => (status = "done"));
	}

	function begin() {
		clearTimeout(timer);
		run += 1;
		value = null;
		status = "running";
		after(1500, step);
	}
</script>

<div class="flex max-w-md flex-col items-start gap-4">
	<Button variant="secondary" onclick={begin}>{start}</Button>
	{#if run}
		<Progress {label} {value} state={status} onRetry={begin} />
	{/if}
</div>
