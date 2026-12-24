<!--
	A form in a dialog that asks before typed input is lost, on each SvelteKit
	major: tests/sveltekit/keeps-input.spec.ts closes it in every way a person
	can. EntryDialog.svelte is also the example the skill
	`aurora-building-screens` shows in references/dialogs.md, word for word.

	"Next page" gives the history an entry SvelteKit itself goes back to.
-->
<script lang="ts">
	import { page } from "$app/state";
	import { Button } from "@aurora/svelte/button";
	import EntryDialog from "./EntryDialog.svelte";

	let open = $state(false);
	let entry = $state({ title: "", date: "" });
</script>

<svelte:head><title>Aurora · a dialog that keeps input</title></svelte:head>

<main>
	<h1>Entries</h1>
	<a href="?page=2">Next page</a>
	<output data-keeps="page">{page.url.searchParams.get("page") ?? "1"}</output>
	<Button onclick={() => (open = true)}>Edit entry</Button>
	<output data-keeps="saved">{entry.title}</output>
	<EntryDialog bind:open {entry} onsave={(saved) => (entry = saved)} />
</main>
