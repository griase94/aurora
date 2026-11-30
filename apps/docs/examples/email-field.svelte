<script lang="ts">
  import { EmailField } from "@aurora/svelte/email-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<div lang="de" class="w-80 max-w-full">
  <FieldGroup label="E-Mail-Adresse" for="emailfield-stage" hint="Die Adresse, mit der du im Verein bist.">
    {#snippet children({ describedBy, invalid })}
      <EmailField id="emailfield-stage" name="email" value="julia.berger@gmial.com" {describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
</div>
