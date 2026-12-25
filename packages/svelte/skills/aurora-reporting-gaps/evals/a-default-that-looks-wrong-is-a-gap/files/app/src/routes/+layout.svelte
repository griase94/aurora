<script lang="ts">
  import "../app.css";
  import { AuroraRoot } from "@aurora/svelte/aurora-root";

  let { children } = $props();
</script>

<AuroraRoot locale="en-GB" timeZone="Europe/London">
  {@render children()}
</AuroraRoot>
