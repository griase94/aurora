<script lang="ts">
  import * as Popover from "@aurora/svelte/popover";
  import { Button } from "@aurora/svelte/button";
</script>

<Popover.Root>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="secondary">Hilfe</Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content>
    <p>Die IBAN steht auf deiner Bankkarte und im Online-Banking.</p>
  </Popover.Content>
</Popover.Root>
