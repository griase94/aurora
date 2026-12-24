<script lang="ts">
  import { CopyAnnouncer, CopyField } from "@aurora/svelte/copy-field";

  let announcer: CopyAnnouncer | undefined = $state();
</script>

<CopyAnnouncer bind:this={announcer} />
<CopyField
  label="IBAN"
  field="iban"
  value="DE89 3704 0044 0532 0130 00"
  onCopied={(label, button) => announcer?.announce(label, button)}
/>
