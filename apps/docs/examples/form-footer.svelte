<script lang="ts">
  import { FormFooter } from "@aurora/svelte/form-footer";

  let saving = $state(false);
</script>

<form onsubmit={(event) => { event.preventDefault(); saving = true; }}>
  <FormFooter missing={["Kategorie", "Belegdatum"]} submitting={saving} submitLabel="Ausgabe speichern" />
</form>
