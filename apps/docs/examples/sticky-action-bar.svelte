<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
  import Check from "@lucide/svelte/icons/check";
</script>

<StickyActionBar desktop="inset">
  <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
    <span class="text-meta whitespace-nowrap text-ink-700">3 ausgewählt</span>
    <Button variant="primary" tone="success"><Check />Als bezahlt markieren</Button>
  </div>
</StickyActionBar>
