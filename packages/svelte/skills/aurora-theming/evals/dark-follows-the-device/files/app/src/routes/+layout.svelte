<script lang="ts">
  import "../app.css";
  import { AuroraRoot } from "@aurora/svelte/aurora-root";
  import { Toaster } from "@aurora/svelte/toast";

  let { children } = $props();
</script>

<AuroraRoot locale="en-GB" timeZone="Europe/London">
  {@render children()}
  <Toaster />
</AuroraRoot>
