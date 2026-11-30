<script lang="ts">
  import { Checkbox } from "@aurora/svelte/checkbox";

  let checked = $state(true);
</script>

<Checkbox bind:checked>
  <span class="text-sm text-ink-900">Marlene Haberl</span>
</Checkbox>
