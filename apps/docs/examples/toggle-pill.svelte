<script lang="ts">
  import { TogglePill } from "@aurora/svelte/toggle-pill";

  let pressed = $state(false);
</script>

<TogglePill label="Ideeller Bereich" {pressed} onToggle={() => (pressed = !pressed)} />
