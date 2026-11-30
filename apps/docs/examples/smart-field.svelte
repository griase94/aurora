<script lang="ts">
  import { SmartField } from "@aurora/svelte/smart-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<FieldGroup label="Gutscheincode" for="code" hint="Sechs Ziffern, steht auf der Karte." required>
  {#snippet children({ describedBy, invalid })}
    <SmartField
      id="code"
      name="code"
      required
      numeric
      inputmode="numeric"
      {describedBy}
      {invalid}
      validate={(raw) =>
        !raw
          ? { verdict: "empty", progress: 0 }
          : raw.length < 6
            ? { verdict: "partial", progress: raw.length / 6, problem: `Da fehlen noch ${6 - raw.length} Ziffern.` }
            : { verdict: "valid", progress: 1, canonical: raw }}
      refuse={(char) => (/\d/.test(char) ? null : "Gutscheincodes haben nur Ziffern.")}
    />
  {/snippet}
</FieldGroup>
