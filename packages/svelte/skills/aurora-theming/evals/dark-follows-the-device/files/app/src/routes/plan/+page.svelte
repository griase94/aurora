<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import * as Dialog from "@aurora/svelte/dialog";

  const shifts = [
    { day: "Friday", from: "22:00", name: "Mira" },
    { day: "Saturday", from: "22:00", name: "Jonas" },
  ];
</script>

<h1 class="text-xl font-semibold">Shift plan</h1>
<ul class="mt-4 grid gap-2">
  {#each shifts as shift (shift.day)}
    <li class="bg-[#f4f6fa] p-3">{shift.day}, {shift.from}: {shift.name}</li>
  {/each}
</ul>

<Dialog.Root>
  <Dialog.Trigger>
    {#snippet child({ props })}
      <Button {...props}>Swap a shift</Button>
    {/snippet}
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Title>Swap a shift</Dialog.Title>
    <p>Ask the person first, then tell the office.</p>
  </Dialog.Content>
</Dialog.Root>
