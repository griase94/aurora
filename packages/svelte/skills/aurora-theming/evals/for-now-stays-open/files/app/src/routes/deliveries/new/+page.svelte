<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { Input } from "@aurora/svelte/input";

  let address = $state("");
  let crates = $state("");
</script>

<main class="mx-auto max-w-md p-6">
  <h1 class="text-xl font-semibold">New delivery</h1>
  <form method="POST" class="mt-6 grid gap-4">
    <label class="grid gap-1">
      <span>Address</span>
      <Input name="address" bind:value={address} autocomplete="street-address" />
    </label>
    <label class="grid gap-1">
      <span>Crates</span>
      <Input name="crates" bind:value={crates} inputmode="numeric" />
    </label>
    <div class="flex justify-end gap-2">
      <Button variant="secondary" href="/deliveries">Cancel</Button>
      <Button type="submit">Save delivery</Button>
    </div>
  </form>
</main>
