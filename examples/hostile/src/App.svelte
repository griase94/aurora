<!--
	The hostile consumer's page. The same specimens as the other two
	fixtures, under an app stylesheet that restyles every element a legacy
	app restyles, and four rows that put the app's own classes on Aurora's
	components: the consumer's utilities, its own Tailwind utilities, a state
	under a utility, and one unlayered rule.
-->
<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import { provideAurora } from "@aurora/svelte/context";
	import { de } from "@aurora/svelte/locales/de";
	import Specimens from "./Specimens.svelte";

	// The page is German (index.html says lang="de"), so Aurora's own words
	// (a dialog's Close, a field's announcements) are German too.
	provideAurora({ locale: "de-DE", currency: "EUR", timeZone: "Europe/Berlin", messages: de });
</script>

<main>
	<h1 class="font-display text-legacy">Aurora in einer alten App</h1>
	<Specimens />
	<div data-specimen-row data-utility-rows>
		<Button data-specimen="consumer-utility" class="hostile-p-2 hostile-rounded-none hostile-bg-forest"
			>Eigene Klassen</Button
		>
		<Button data-specimen="tailwind-utility" class="rounded-none px-1">Eigenes Tailwind</Button>
		<Button data-specimen="state" gated class="hostile-bg-forest">Wartet</Button>
		<Button data-specimen="unlayered" data-hostile-unlayered>Ungeschichtet</Button>
	</div>
</main>
