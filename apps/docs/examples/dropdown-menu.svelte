<script lang="ts">
  import * as DropdownMenu from "@aurora/svelte/dropdown-menu";
  import { Button } from "@aurora/svelte/button";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Undo2 from "@lucide/svelte/icons/undo-2";
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="secondary">Aktionen</Button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content>
    <DropdownMenu.Item icon={Pencil} shortcut={["mod", "E"]}>Bearbeiten</DropdownMenu.Item>
    <DropdownMenu.Separator />
    <DropdownMenu.Item icon={Undo2} tone="critical">Rechnung stornieren</DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
