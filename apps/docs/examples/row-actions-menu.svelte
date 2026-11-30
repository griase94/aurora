<script lang="ts">
  import { DropdownMenuItem } from "@aurora/svelte/dropdown-menu";
  import { RowActionsMenu } from "@aurora/svelte/entity-row";
</script>

<RowActionsMenu label="Aktionen für Anna Huber">
  {#snippet items({ close })}
    <DropdownMenuItem onSelect={() => {}}>Bearbeiten</DropdownMenuItem>
    <DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
  {/snippet}
</RowActionsMenu>
