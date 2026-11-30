<script lang="ts">
  import { Toaster } from "@aurora/svelte/sonner";
  import { Button } from "@aurora/svelte/button";
  import { toast } from "svelte-sonner";
</script>

<div class="flex items-center gap-2">
  <Toaster />
  <Button size="sm" onclick={() => toast.success("Beitrag gebucht")}>Show a toast</Button>
</div>
