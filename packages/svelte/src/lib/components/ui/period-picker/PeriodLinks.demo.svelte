<script lang="ts">
	/**
	 * Story demo (not exported from the kit): the period lives in the address.
	 * A stand-in for the app's router takes the links; the page answers a
	 * moment later. The two attributes are the ones a SvelteKit app sets, on the
	 * picker for its steps and on the list, which lies elsewhere in the document.
	 */
	import PeriodPicker from "./PeriodPicker.svelte";

	const LOAD_MS = 700;
	let address = $state("?period=2026-03");
	let loading = $state(false);
	let answer: ReturnType<typeof setTimeout> | undefined;
	const STAY = { "data-sveltekit-keepfocus": true, "data-sveltekit-noscroll": true } as const;

	function route(e: MouseEvent) {
		const link = (e.target as Element | null)?.closest?.('a[href^="?period="]');
		if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		const to = link.getAttribute("href") ?? address;
		loading = true;
		clearTimeout(answer);
		answer = setTimeout(() => {
			address = to;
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
		{...STAY}
		contentProps={STAY}
	/>
	<output class="text-meta text-ink-500">{address}</output>
</div>
