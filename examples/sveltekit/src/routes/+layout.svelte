<script lang="ts">
	import "../app.css";
	import { provideAurora } from "@aurora/svelte/context";
	import { de } from "@aurora/svelte/locales/de";
	import { sveltekitRouter } from "@aurora/svelte/sveltekit";

	let { children } = $props();

	// The router adapter is the one entry that needs @sveltejs/kit. The page
	// is German (app.html says lang="de"), so Aurora's own words are too.
	provideAurora({
		locale: "de-DE",
		currency: "EUR",
		timeZone: "Europe/Berlin",
		messages: de,
		router: sveltekitRouter,
	});
</script>

{@render children()}
