<script module lang="ts">
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import { GlobalSearch } from "./index.js";
  import Demo from "./GlobalSearch.demo.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "global-search",
    title: "GlobalSearch",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/global-search/GlobalSearch.svelte",
    importFrom: "@aurora/svelte/global-search",
    importName: "GlobalSearch",
    line: { en: "One search over the whole app: groups of links under a quiet field" },
    keywords: ["global search", "app search", "omnibox", "quick find", "spotlight"],
    tileShape: "tall",
    controls: {
      show: { type: "select", options: ["hits", "recent", "loading", "pending", "none", "error"], default: "hits", label: { en: "what the list shows" } },
      iconOnly: { type: "boolean", default: false, label: { en: "a button that opens it over the screen" } },
    },
    playground,
    tile,
    codeScript: () =>
      `import type { GlobalSearchGroup } from "@aurora/svelte/global-search";\n\nlet value = $state("");\nlet groups = $state<GlobalSearchGroup[]>([]);\nlet request: AbortController | undefined;\n\n// The search waits for the promise.\nasync function search(text: string) {\n  request?.abort();\n  const { signal } = (request = new AbortController());\n  const answer = await fetch(\`/api/search?q=\${encodeURIComponent(text)}\`, { signal });\n  if (!answer.ok) throw new Error("The search failed");\n  groups = await answer.json();\n}`,
    code: (a) =>
      `<GlobalSearch${a["iconOnly"] ? " iconOnly" : ""} bind:value {groups} onSearch={search} placeholder="Search customers, jobs, invoices" />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Each hit is a thing with a page of its own, and its second line tells it apart." },
        badWhy: { en: "These are acts, not places. A link cannot do them." },
      },
    ],
    a11y: {
      role: "search landmark with a combobox and a listbox of links",
      focus: { en: "The cursor stays in the field; the arrow keys choose, Enter follows. ⌘ K or Ctrl K comes back to it." },
    },
    tokens: ["--au-global-search-well", "--au-selected-tint", "--au-ink-2"],
  };
</script>

{#snippet playground(a: Args)}
  {#key `${a.show} ${a.iconOnly}`}
    {#if a.iconOnly}
      <div class="w-[24rem] max-w-full">
        <OverlayFrame height="32rem"><Demo state={a.show as never} iconOnly shortcut={false} /></OverlayFrame>
      </div>
    {:else}
      <div class="h-[32rem] w-[26rem] max-w-full"><Demo state={a.show as never} shortcut={false} /></div>
    {/if}
  {/key}
{/snippet}
{#snippet tile()}
  <!-- The phone's form: the list under a field is never narrower than 20rem. -->
  <div class="w-64"><OverlayFrame height="19rem"><Demo state="recent" iconOnly shortcut={false} /></OverlayFrame></div>
{/snippet}
{#snippet ruleDo()}
  <div class="h-44 w-full"><GlobalSearch value="berg" open shortcut={false} groups={[{ id: "customers", heading: "Customers", items: [{ id: "g1", href: "#berger", title: "Berger Heating", description: "Harbour Road 12" }, { id: "g2", href: "#bergmann", title: "Bergmann & Sons", description: "Mill Street 4" }] }]} /></div>
{/snippet}
{#snippet ruleDont()}
  <div class="h-44 w-full"><GlobalSearch value="berg" open shortcut={false} groups={[{ id: "acts", heading: "Actions", items: [{ id: "b1", href: "#delete", title: "Delete Berger Heating" }, { id: "b2", href: "#export", title: "Export the list" }] }]} /></div>
{/snippet}
