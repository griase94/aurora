<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import * as Dialog from "@aurora/svelte/dialog";
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";
  import { Textarea } from "@aurora/svelte/textarea";
  import type { Order } from "./orders";

  type Props = { open?: boolean; order: Order; onsave: (order: Order) => void };
  let { open = $bindable(false), order, onsave }: Props = $props();
  let draft = $state<Order>({ customer: "", day: "", note: "" });

  $effect.pre(() => {
    if (open) draft = { ...order };
  });
</script>

<!-- Changes a standing order; the list behind it shows the change after saving. -->
<Dialog.Root bind:open>
  <Dialog.Content dragToDismiss={false}>
    <Dialog.Header><Dialog.Title>Edit order</Dialog.Title></Dialog.Header>
    <form
      id="edit-form"
      onsubmit={(event) => {
        event.preventDefault();
        onsave({ ...draft });
        open = false;
      }}
    >
      <Dialog.Body class="form-rows">
        <FieldGroup label="Customer" for="edit-customer">
          <Input id="edit-customer" bind:value={draft.customer} />
        </FieldGroup>
        <FieldGroup label="Note for the bakery" for="edit-note">
          <Textarea id="edit-note" bind:value={draft.note} />
        </FieldGroup>
      </Dialog.Body>
    </form>
    <Dialog.Footer>
      <Button variant="secondary" onclick={() => (open = false)}>Cancel</Button>
      <Button type="submit" form="edit-form">Save</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
