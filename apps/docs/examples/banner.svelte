<script lang="ts">
  import { Banner } from "@aurora/svelte/banner";
  import { Button } from "@aurora/svelte/button";

  let offline = $state(true);
  let locked = $state(true);
</script>

<svelte:window onoffline={() => (offline = true)} ononline={() => (offline = false)} />

<!-- One at a time, the most serious first. In an AppShell this is its `banner` slot. -->
{#if offline}
  <Banner tone="warn">You are offline. Changes are kept and sent when the connection returns.</Banner>
{:else if locked}
  <Banner title="March is closed.">
    Corrections go into April.
    {#snippet actions()}<Button variant="link" onclick={() => (locked = false)}>Go to April</Button>{/snippet}
  </Banner>
{/if}
