<script lang="ts">
  import * as Sheet from "@aurora/svelte/sheet";
  import { Button } from "@aurora/svelte/button";
</script>

<Sheet.Root>
  <Sheet.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="secondary">Filter</Button>
    {/snippet}
  </Sheet.Trigger>
  <Sheet.Content side="right">
    <Sheet.Header>
      <Sheet.Title>Filter</Sheet.Title>
      <Sheet.Description>Grenze die Liste ein.</Sheet.Description>
    </Sheet.Header>
    <Sheet.Footer>
      <Button size="cta">Anzeigen</Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
