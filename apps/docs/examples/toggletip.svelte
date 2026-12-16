<script lang="ts">
  import { Toggletip } from "@aurora/svelte/toggletip";
</script>

<span class="inline-flex items-center gap-2 text-sm text-ink-900">
  Hourly rate
  <Toggletip aria-label="About the hourly rate">
    The rate excludes tax and travel.
  </Toggletip>
</span>
