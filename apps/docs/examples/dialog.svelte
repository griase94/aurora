<script lang="ts">
  import * as Dialog from "@aurora/svelte/dialog";
  import { Button } from "@aurora/svelte/button";

  let open = $state(true);
</script>

<Dialog.Root bind:open>
  <Dialog.Content size="sm">
    <Dialog.Header>
      <Dialog.Title>Create customer</Dialog.Title>
      <Dialog.Description>A name is enough for now; the address can follow.</Dialog.Description>
    </Dialog.Header>
    <Dialog.Body>
      <p>Northwind Bakery will appear in the customer list straight away.</p>
    </Dialog.Body>
    <Dialog.Footer>
      <Dialog.Close data-dialog-cancel>
        {#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
      </Dialog.Close>
      <Button size="cta" onclick={() => (open = false)}>Create customer</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
