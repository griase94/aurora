<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
  import { toast } from "@aurora/svelte/toast";

  const FEEDBACK_MS = 12_000;
  let asking = $state(false);
  let removing = $state(false);

  async function remove() {
    removing = true;
    await fetch("?/remove", { method: "POST", body: new FormData() });
    removing = false;
    asking = false;
    toast.success("Member removed.", { duration: FEEDBACK_MS });
  }
</script>

<main class="mx-auto max-w-3xl p-6" data-field-style="crisp">
  <h1 class="text-title">Members</h1>
  <Button onclick={() => (asking = true)}>Remove</Button>
  <ConfirmDialog
    bind:open={asking}
    title="Remove this member?"
    confirmLabel="Remove"
    loading={removing}
    onConfirm={remove}
  />
</main>
