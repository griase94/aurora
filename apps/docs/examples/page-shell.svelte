<script lang="ts">
  import { PageShell } from "@aurora/svelte/page-shell";
  import { PageHeader } from "@aurora/svelte/page-header";
</script>

<PageShell width="list">
  <PageHeader title="Open jobs" back={{ href: "/jobs", label: "Jobs" }} />
  <p>The page's content.</p>
</PageShell>
