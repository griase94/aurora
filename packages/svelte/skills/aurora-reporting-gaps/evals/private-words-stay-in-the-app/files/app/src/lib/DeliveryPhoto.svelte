<script lang="ts">
  const MOST = 8 * 1024 * 1024;

  let { name }: { name: string } = $props();
  let input: HTMLInputElement;
  let preview = $state("");
  let error = $state("");

  function show(file: File | undefined) {
    if (preview) URL.revokeObjectURL(preview);
    error = file && file.size > MOST ? "This photo is larger than 8 MB." : "";
    preview = file && !error ? URL.createObjectURL(file) : "";
    if (!preview) input.value = "";
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    if (!event.dataTransfer?.files.length) return;
    input.files = event.dataTransfer.files;
    show(input.files[0]);
  }
</script>

<label class="grid gap-2" ondragover={(e) => e.preventDefault()} ondrop={drop}>
  Photo of the delivery note
  <input
    bind:this={input}
    type="file"
    accept="image/*"
    {name}
    onchange={() => show(input.files?.[0])}
  />
</label>
{#if error}<p role="alert">{error}</p>{/if}
{#if preview}
  <img src={preview} alt="The chosen photo" class="max-h-48" />
  <button type="button" onclick={() => show(undefined)}>Remove</button>
{/if}
