<script lang="ts">
  import { BarList } from "@aurora/svelte/bar-list";

  const areas = [
    { id: "concerts", name: "Concerts", hours: 320 },
    { id: "courses", name: "Courses", hours: 45 },
    { id: "workshops", name: "Workshops", hours: -120 },
  ];
</script>

<BarList
  label="Hours against plan"
  items={areas}
  getKey={(area) => area.id}
  getLabel={(area) => area.name}
  getValue={(area) => area.hours}
  result={{ label: "All areas", value: 245 }}
/>
