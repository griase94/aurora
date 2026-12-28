<!--
	A form in a dialog that asks before typed input is lost, on each SvelteKit
	major: tests/sveltekit/keeps-input.spec.ts closes it in every way a test
	can (Android's own Back is not one). EntryDialog.svelte is also the example
	the skill `aurora-building-screens` shows in references/dialogs.md, word for
	word.

	"Next page" gives the history an entry SvelteKit itself goes back to.
	`open` is bound to a getter over the entry, and an app that loads its data
	anew replaces that entry under the open dialog: here on `online`.
-->
<script lang="ts">
	import { page } from "$app/state";
	import { Button } from "@aurora/svelte/button";
	import EntryDialog from "./EntryDialog.svelte";

	let entry = $state({ title: "", date: "" });
	let editing = $state<typeof entry | null>(null);
	let saves = $state(0);

	const loadAgain = () => (editing = { title: "Loaded again", date: "" });
	function save(saved: typeof entry) {
		entry = saved;
		saves += 1;
	}
</script>

<svelte:window ononline={loadAgain} />
<svelte:head><title>Aurora · a dialog that keeps input</title></svelte:head>

<main>
	<h1>Entries</h1>
	<a href="?page=2">Next page</a>
	<output data-keeps="page">{page.url.searchParams.get("page") ?? "1"}</output>
	<Button onclick={() => (editing = entry)}>Edit entry</Button>
	<output data-keeps="saved">{entry.title}</output>
	<output data-keeps="saves">{saves}</output>
	<EntryDialog
		bind:open={() => editing !== null, (open) => (editing = open ? entry : null)}
		entry={editing ?? entry}
		onsave={save}
	/>
</main>
