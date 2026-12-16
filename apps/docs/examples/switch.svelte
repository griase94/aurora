<script lang="ts">
  import { Switch } from "@aurora/svelte/switch";

  let digest = $state(true);
  let saving = $state(false);

  // Stands in for the app's request; false is a refused save.
  const request = (_next: boolean) => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 600));

  // Bind `checked` when a save can fail: writing the old value back reverts the switch.
  async function save(next: boolean) {
    digest = next;
    saving = true;
    if (!(await request(next))) digest = !next;
    saving = false;
  }
</script>

<Switch
  layout="row"
  bind:checked={() => digest, (v) => void save(v)}
  pending={saving}
  description="Sent every Monday morning."
>
  Weekly digest
</Switch>
