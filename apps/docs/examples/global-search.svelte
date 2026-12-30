<script lang="ts">
  import { GlobalSearch, type GlobalSearchGroup, type GlobalSearchHit } from "@aurora/svelte/global-search";

  let value = $state("");
  let groups = $state<GlobalSearchGroup[]>([]);
  let recent = $state<GlobalSearchHit[]>([]);
  let request: AbortController | undefined;

  // The app's own endpoint: it answers with groups of { id, href, title, … }.
  // The search waits for the promise, and shows it when it fails.
  async function search(text: string) {
    request?.abort();
    const { signal } = (request = new AbortController());
    const answer = await fetch(`/api/search?q=${encodeURIComponent(text)}`, { signal });
    if (!answer.ok) throw new Error("The search failed");
    groups = await answer.json();
  }
</script>

<!-- In an AppShell this is its `command` snippet, which hands in `iconOnly`. -->
<GlobalSearch
  bind:value
  {groups}
  {recent}
  onSearch={search}
  onFollow={(hit) => (recent = [hit, ...recent.filter((one) => one.href !== hit.href)].slice(0, 5))}
  placeholder="Search customers, jobs, invoices"
/>
