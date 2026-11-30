<script lang="ts">
  import { BottomSheet } from "@aurora/svelte/bottom-sheet";

  let open = $state(true);
</script>

<BottomSheet isOpen={() => open} onclose={() => (open = false)} title="Neu anlegen">
  <p>Name und Anschrift reichen fürs Erste.</p>
</BottomSheet>
