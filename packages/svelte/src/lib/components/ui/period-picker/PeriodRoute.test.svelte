<script lang="ts">
	/**
	 * Test host: a page whose period lives in its address, with a stand-in for
	 * the router. It takes a link's click where a router does, on the document
	 * after the component, and `answer()` or `fail()` ends the wait.
	 */
	import { untrack } from "svelte";
	import { provideAurora } from "../_shared/aurora-context.js";
	import PeriodPicker from "./PeriodPicker.svelte";

	let {
		value = "2026-03",
		guard = false,
		log = [],
		name = undefined,
	}: { value?: string | null; guard?: boolean; log?: string[]; name?: string } = $props();

	provideAurora(() => ({ locale: "en", today: () => "2026-03-18" }));

	let current = $state(untrack(() => value));
	let going = $state<string | null>(null);

	function route(e: MouseEvent) {
		const href = (e.target as Element).closest("a")?.getAttribute("href");
		if (!href || e.defaultPrevented || e.ctrlKey) return;
		e.preventDefault();
		if (guard) return;
		log.push(href);
		going = href;
	}
	export function answer(to?: string) {
		current = to ?? going?.slice("?period=".length) ?? current;
		going = null;
	}
	export function fail() {
		going = null;
	}
</script>

<svelte:document onclick={route} />

<form>
	<PeriodPicker
		aria-label="Period"
		value={current}
		getHref={(period) => `?period=${period ?? ""}`}
		pending={going !== null}
		{name}
	/>
</form>
