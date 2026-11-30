<script lang="ts">
  import { Skeleton } from "@aurora/svelte/skeleton";
</script>

<div class="rounded-surface bg-card shadow-elev-1" style="width: min(36rem, 100%)">
  <Skeleton shape="row" count={3} />
</div>
