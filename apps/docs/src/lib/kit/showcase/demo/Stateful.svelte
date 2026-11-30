<!-- Local state for a controlled specimen: starts from the stage's control
     value and follows it when the control changes, but lets the reader click
     the live component in between. -->
<script lang="ts" generics="T">
  import type { Snippet } from "svelte";
  let { initial, children }: { initial: T; children: Snippet<[T, (v: T) => void]> } = $props();
  // Follows the stage control; a click on the live component overrides it until the control changes again.
  let value = $derived(initial);
  const set = (v: T) => (value = v);
</script>

{@render children(value, set)}
