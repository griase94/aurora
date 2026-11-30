<script lang="ts">
	import { provideAurora } from "@aurora/svelte/context";
	import { de } from "@aurora/svelte/locales/de";
	import Specimens from "./Specimens.svelte";

	// The page is German (index.html says lang="de"), so Aurora's own words
	// (a dialog's Close, a field's announcements) are German too.
	provideAurora({ locale: "de-DE", currency: "EUR", timeZone: "Europe/Berlin", messages: de });
</script>

<main>
	<h1>Aurora in einer Vite-App</h1>
	<Specimens />
</main>
