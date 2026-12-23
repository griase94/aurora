<script lang="ts">
  import * as Popover from "@aurora/svelte/popover";
  import { Button } from "@aurora/svelte/button";
</script>

<Popover.Root>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button {...props} variant="secondary">Where is my IBAN?</Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content>
    <Popover.Header>
      <Popover.Title>Your IBAN</Popover.Title>
      <Popover.Description>
        It is on your bank card and in your online banking.
      </Popover.Description>
    </Popover.Header>
  </Popover.Content>
</Popover.Root>
