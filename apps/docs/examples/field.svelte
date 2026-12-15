<script lang="ts">
  import * as Field from "@aurora/svelte/field";
  import { Input } from "@aurora/svelte/input";

  let { error }: { error?: string } = $props();
</script>

<Field.Root name="purpose" required description="Shown on the bank statement." {error}>
  <Field.Label>Purpose</Field.Label>
  <Input placeholder="Membership fee 2026" />
</Field.Root>
