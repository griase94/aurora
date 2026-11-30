<!-- @kit-internal: a story helper, not a kit component (Atlas's register skips it). -->
<script lang="ts">
	// Story helper (not exported from the kit): one Button wired to `done`,
	// optionally through a simulated request, with a live width readout.
	import Button, { type ButtonVariant } from "./button.svelte";

	let {
		variant = "primary",
		label,
		doneLabel,
		async: viaRequest = false,
	}: { variant?: string; label: string; doneLabel: string; async?: boolean } = $props();

	let done = $state(false);
	let loading = $state(false);
	let w = $state(0);

	async function press() {
		if (!viaRequest) {
			done = true;
			return;
		}
		loading = true;
		await new Promise((r) => setTimeout(r, 1100));
		loading = false;
		done = true;
	}
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
	<span class="inline-flex max-w-full min-w-0" bind:clientWidth={w}>
		<Button size="cta" variant={variant as ButtonVariant} loading={viaRequest ? loading : undefined} bind:done {doneLabel} onclick={press}>{label}</Button>
	</span>
	<!-- The state and the measured width: the width must not change between them. -->
	<span class="text-meta text-ink-500 tabular-nums">{done ? "done" : loading ? "busy" : "rest"} · {w} px</span>
</div>
