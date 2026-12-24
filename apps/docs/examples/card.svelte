<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { Card } from "@aurora/svelte/card";
  import { Money } from "@aurora/svelte/money-display";
</script>

<div class="grid max-w-md gap-4">
  <Card title="Lease of Studio 4" description="Signed in spring">
    {#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
    {#snippet actions()}
      <Button variant="secondary">Renew the lease</Button>
    {/snippet}
    Ground floor, with a store room and the use of the yard.
  </Card>
  <Card title="Studio 5" href="#studio-5">First floor, north light.</Card>
</div>
