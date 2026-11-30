<script lang="ts">
  import { ListContinuation } from "@aurora/svelte/list-query";

  let shown = $state(50);
</script>

<ListContinuation total={212} {shown} pageSize={50} page={1} hasMore={shown < 212} onMore={() => (shown += 50)} />
