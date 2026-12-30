<!--
	Links out of an open surface, in a real SvelteKit app:
	tests/sveltekit/leave.spec.ts drives this page on each SvelteKit major.

	- "Create" opens a BottomSheet that owns a history entry, "Plain" one
	  that owns none; the tile in each leads to the next page.
	- "Edit" opens a Dialog that owns a history entry; its button leads on.
	  "Edit too" opens it over the first sheet.
	- "Mark" gives the page's own entry state, as an app's replaceState does.
-->
<script lang="ts">
	import { BottomSheet, SheetTile, useNavigateFromSheet } from "@aurora/svelte/bottom-sheet";
	import * as Dialog from "@aurora/svelte/dialog";
	import { sveltekitRouter } from "@aurora/svelte/sveltekit";
	import FilePlus from "@lucide/svelte/icons/file-plus";

	let create = $state(false);
	let plain = $state(false);
	let edit = $state(false);
	const leave = useNavigateFromSheet();
</script>

<svelte:head><title>Aurora · leave, first page</title></svelte:head>

<h1>First page</h1>
<button type="button" onclick={() => (create = true)}>Create</button>
<button type="button" onclick={() => (plain = true)}>Plain</button>
<button type="button" onclick={() => (edit = true)}>Edit</button>
<button type="button" onclick={() => sveltekitRouter.replaceState("", { marked: true })}>Mark</button>
{#if sveltekitRouter.state.marked}<p>Marked</p>{/if}

<BottomSheet bind:open={create} historyEntry="create" title="Create">
	<SheetTile href="leave/next" label="Next" icon={FilePlus} />
	<button type="button" onclick={() => (edit = true)}>Edit too</button>
</BottomSheet>

<BottomSheet bind:open={plain} title="Plain">
	<SheetTile href="leave/next" label="Next" icon={FilePlus} />
</BottomSheet>

<Dialog.Root bind:open={edit}>
	<Dialog.Content historyEntry="edit">
		<Dialog.Header><Dialog.Title>Edit</Dialog.Title></Dialog.Header>
		<Dialog.Footer>
			<button type="button" onclick={() => leave("leave/next")}>Next</button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
