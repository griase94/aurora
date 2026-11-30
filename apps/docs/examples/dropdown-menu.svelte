<script lang="ts">
  import * as DropdownMenu from "@aurora/svelte/dropdown-menu";
  import { Button } from "@aurora/svelte/button";
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="secondary">Aktionen</Button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content>
    <DropdownMenu.Item>Bearbeiten</DropdownMenu.Item>
    <DropdownMenu.Item variant="destructive">Rechnung stornieren</DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
