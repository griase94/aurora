<script lang="ts">
  import { Banner } from "@aurora/svelte/banner";
  import { Button } from "@aurora/svelte/button";

  let online = $state(true);
  let locked = $state(true);
</script>

<!-- Reads the browser at once, also for a page that is opened offline. -->
<svelte:window bind:online />

<!-- One at a time, the most serious first. In an AppShell this is its `banner` slot. -->
{#if !online}
  <Banner tone="warn">You are offline. Changes are kept and sent when the connection returns.</Banner>
{:else if locked}
  <Banner title="March is closed.">
    Corrections go into April.
    {#snippet actions()}<Button variant="link" onclick={() => (locked = false)}>Go to April</Button>{/snippet}
  </Banner>
{/if}
