<script lang="ts">
	import "../app.css";
	import { provideAurora } from "@aurora/svelte/context";
	import { sveltekitRouter } from "@aurora/svelte/sveltekit";
	import { Toaster } from "@aurora/svelte/toast";

	let { children } = $props();

	provideAurora({
		locale: "en-GB",
		currency: "EUR",
		timeZone: "Europe/Berlin",
		router: sveltekitRouter,
	});
</script>

{@render children()}
<Toaster />
