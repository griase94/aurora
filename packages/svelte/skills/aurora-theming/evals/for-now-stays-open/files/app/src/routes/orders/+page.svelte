<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { Input } from "@aurora/svelte/input";

  let search = $state("");
</script>

<main class="mx-auto max-w-3xl p-6">
  <h1 class="text-xl font-semibold">Orders</h1>
  <div class="mt-4 flex gap-2">
    <Input name="q" bind:value={search} placeholder="Search orders" />
    <Button variant="secondary">Filter</Button>
  </div>
</main>
