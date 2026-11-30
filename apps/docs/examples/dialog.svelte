<script lang="ts">
  import * as Dialog from "@aurora/svelte/dialog";
  import { Button } from "@aurora/svelte/button";

  let open = $state(true);
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Kund:in anlegen</Dialog.Title>
      <Dialog.Description>Name und Anschrift reichen fürs Erste.</Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="ghost" size="cta" onclick={() => (open = false)}>Abbrechen</Button>
      <Button size="cta" onclick={() => (open = false)}>Kund:in anlegen</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
