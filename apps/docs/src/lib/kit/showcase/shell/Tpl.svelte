<!-- A chrome sentence with German content slotted in: "Press {btn} and {amt}
     go back to Anna." The slots render inside lang="de"; the rest goes
     through Prose, so code in the sentence is set as code. -->
<script lang="ts">
  import Prose from "./Prose.svelte";
  let { text, slots }: { text: string; slots: Record<string, string> } = $props();
  const parts = $derived(text.split(/(\{[a-z]+\})/g));
</script>

{#each parts as p, i (i)}{#if /^\{[a-z]+\}$/.test(p) && slots[p.slice(1, -1)] !== undefined}<span lang="de" class="whitespace-nowrap">{slots[p.slice(1, -1)]}</span>{:else}<Prose text={p} />{/if}{/each}
