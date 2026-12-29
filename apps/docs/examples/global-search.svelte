<script lang="ts">
  import { GlobalSearch, type GlobalSearchGroup, type GlobalSearchHit } from "@aurora/svelte/global-search";

  let value = $state("");
  let groups = $state<GlobalSearchGroup[]>([]);
  let recent = $state<GlobalSearchHit[]>([]);
  let loading = $state(false);
  let failed = $state(false);
  let request: AbortController | undefined;

  // The app's own endpoint: it answers with groups of { id, href, title, … }.
  async function search(text: string) {
    request?.abort();
    const mine = (request = new AbortController());
    loading = true;
    failed = false;
    try {
      const answer = await fetch(`/api/search?q=${encodeURIComponent(text)}`, { signal: mine.signal });
      if (!answer.ok) throw new Error("search failed");
      groups = await answer.json();
    } catch {
      if (mine === request) failed = true;
    } finally {
      if (mine === request) loading = false;
    }
  }
</script>

<!-- In an AppShell this is its `command` snippet, which hands in `iconOnly`. -->
<GlobalSearch
  bind:value
  {groups}
  {recent}
  {loading}
  error={failed ? true : undefined}
  onSearch={search}
  onRetry={() => search(value.trim())}
  onFollow={(hit) => (recent = [hit, ...recent.filter((one) => one.href !== hit.href)].slice(0, 5))}
  placeholder="Search customers, jobs, invoices"
/>
