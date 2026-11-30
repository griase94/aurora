<script lang="ts">
  import { Checklist } from "@aurora/svelte/checklist";

  const items = [
    { ok: true, label: "Satzung hochgeladen" },
    { ok: false, label: "Freistellungsbescheid", sub: "Noch nicht hinterlegt.", fixHref: "/einstellungen/dokumente" },
  ];
</script>

<Checklist {items} />
