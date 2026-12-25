<script lang="ts">
	import Progress, { type ProgressState } from "./Progress.svelte";

	// The caller keeps a job as one object and replaces it on every tick.
	let { job }: { job: { value: number; state: ProgressState } } = $props();
</script>

<Progress label="Uploading receipt.pdf" value={job.value} state={job.state} />
