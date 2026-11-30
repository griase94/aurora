<script module lang="ts">
  import { Pagination } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "pagination",
    title: "Pagination",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/pagination/pagination.svelte",
    importFrom: "@aurora/svelte/pagination",
    importName: "Pagination",
    tileShape: "wide",
    tileWidth: 420,
    line: { en: "Pages through a long list and says where you are", de: "Blättert und sagt, wo man ist" },
    keywords: ["pagination", "pages", "paging", "seiten", "blättern", "list"],
    controls: {
      page: { type: "number", default: 2, min: 1, max: 5 },
      total: { type: "number", default: 118, min: 1, max: 500 },
    },
    strip: false,
    playground,
    code: (a) => `<Pagination page={page} pageSize={25} total={${a["total"] ?? 118}} onPageChange={(p) => (page = p)} />`,
    codeScript: (a) => `let page = $state(${a["page"] ?? 2});`,
    a11y: {
      role: "navigation with two buttons and a polite position line",
      focus: { en: "The ring on each button; the first and last page disable their edge.", de: "Der Ring an jedem Knopf; erste und letzte Seite sperren ihren Rand." },
    },
  };
</script>

{#snippet playground(a: Args)}
  {#key `${a.page}-${a.total}`}
    <Stateful initial={Number(a.page ?? 2)}>
      {#snippet children(p, set)}
        <div class="w-full max-w-md {CARD_SURFACE} px-4 py-2"><Pagination page={p} pageSize={25} total={Number(a.total ?? 118)} onPageChange={(n) => set(n)} /></div>
      {/snippet}
    </Stateful>
  {/key}
{/snippet}
