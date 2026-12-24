<script lang="ts">
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { FileField } from "@aurora/svelte/file-field";

  let receipt = $state<File | null>(null);
</script>

<FieldGroup label="Receipt" for="receipt" hint="A photo or a PDF, up to 10 MB.">
  {#snippet children({ describedBy, invalid })}
    <FileField
      id="receipt"
      name="receipt"
      bind:value={receipt}
      accept="image/*,application/pdf"
      maxBytes={10 * 1024 * 1024}
      capture
      aria-describedby={describedBy}
      {invalid}
    />
  {/snippet}
</FieldGroup>
