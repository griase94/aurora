<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import * as Field from "@aurora/svelte/field";
  import { Input } from "@aurora/svelte/input";

  let name = $state("");
  let bed = $state("");
</script>

<main class="p-4">
  <h1 class="text-title">New plant</h1>
  <form method="POST" class="form-rows flex flex-col">
    <Field.Root name="name" required>
      <Field.Label>Name</Field.Label>
      <Input bind:value={name} />
    </Field.Root>
    <Field.Root name="bed">
      <Field.Label>Bed</Field.Label>
      <Input bind:value={bed} />
    </Field.Root>
    <Button type="submit">Save</Button>
  </form>
</main>
