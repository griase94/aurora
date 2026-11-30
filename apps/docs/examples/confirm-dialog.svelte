<script lang="ts">
  import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";

  let open = $state(true);
</script>

<ConfirmDialog
  bind:open
  title="Beitrag stornieren?"
  consequence="Die Zahlung wird aus der EÜR genommen."
  confirmLabel="Beitrag stornieren"
  onConfirm={() => (open = false)}
/>
