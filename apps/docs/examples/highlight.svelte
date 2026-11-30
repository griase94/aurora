<script lang="ts">
  import { Highlight, tokenize } from "@aurora/svelte/list-query";

  // The tokens of what the person typed; every row of the list shares them.
  const tokens = tokenize("somm");
</script>

<Highlight text="Bewirtung Sommerfest" {tokens} />
