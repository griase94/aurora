<script lang="ts">
  import { PageHeader } from "@aurora/svelte/page-header";
  import { Button } from "@aurora/svelte/button";
</script>

<PageHeader
  title="Job 1042"
  description="Annual inspection of the boiler, with the parts to bring."
  breadcrumbs={[
    { label: "Home", href: "/" },
    { label: "Jobs", href: "/jobs" },
    { label: "Job 1042" },
  ]}
>
  {#snippet meta()}Unit 7, North depot · Due Friday{/snippet}
  {#snippet actions()}<Button>New job</Button>{/snippet}
</PageHeader>
