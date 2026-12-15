<script lang="ts">
  import Copy from "@lucide/svelte/icons/copy";
  import { Button } from "@aurora/svelte/button";
  import { Tooltip } from "@aurora/svelte/tooltip";
</script>

<Tooltip type="label" label="Copy link" shortcut={["mod", "L"]}>
  {#snippet child({ props })}
    <Button {...props} variant="secondary" size="icon">
      <Copy aria-hidden="true" />
    </Button>
  {/snippet}
</Tooltip>
