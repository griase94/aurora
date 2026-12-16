<script lang="ts">
  import * as Dialog from "@aurora/svelte/dialog";
  import { toast } from "@aurora/svelte/toast";
  import { EmptyState } from "@aurora/svelte/empty-state";

  let { data } = $props();
  let search = $state("");
  let noteOpen = $state(false);
  let note = $state("");
  const shown = $derived(data.entries.filter((e) => e.title.includes(search)));

  async function saveNote() {
    if (!note.trim()) return toast.critical("Please write a note first");
    const res = await fetch("/api/notes", { method: "POST", body: note });
    if (!res.ok) return toast.critical("The server did not answer");
    toast.success("Saved");
    noteOpen = false;
  }
</script>

<main class="h-dvh overflow-y-auto p-6">
  <div class="flex gap-2 py-3">
    <input placeholder="Search" bind:value={search} class="ml-2" />
  </div>
  {#if data.entries.length === 0}
    <EmptyState headingLevel={2} title="No entries yet" />
  {/if}
  <ul>
    {#each shown as entry (entry.id)}
      <li class="pl-4">{entry.title}</li>
    {/each}
  </ul>
  <button onclick={() => (noteOpen = true)}>Add note</button>
</main>

<Dialog.Root bind:open={noteOpen}>
  <Dialog.Content>
    <Dialog.Header><Dialog.Title>Note</Dialog.Title></Dialog.Header>
    <textarea bind:value={note}></textarea>
    <Dialog.Footer><button onclick={saveNote}>Save</button></Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
