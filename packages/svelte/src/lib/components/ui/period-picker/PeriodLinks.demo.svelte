<script lang="ts">
	/**
	 * Story demo (not exported from the kit): the period lives in the address.
	 * A stand-in for the app's router takes the links; the page answers a
	 * moment later.
	 */
	import PeriodPicker from "./PeriodPicker.svelte";

	const LOAD_MS = 700;
	let address = $state("?period=2026-03");
	let loading = $state(false);

	function route(e: MouseEvent) {
		const link = (e.target as Element | null)?.closest?.('a[href^="?period="]');
		if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		loading = true;
		setTimeout(() => {
			address = link.getAttribute("href") ?? address;
			loading = false;
		}, LOAD_MS);
	}
</script>

<svelte:document onclick={route} />

<div class="flex flex-col items-start gap-2">
	<PeriodPicker
		aria-label="Period"
		value={address.slice("?period=".length)}
		getHref={(period) => `?period=${period ?? ""}`}
		pending={loading}
	/>
	<output class="text-meta text-ink-500">{address}</output>
</div>
