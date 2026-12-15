<script module lang="ts">
  import { AuroraRoot } from "@aurora/svelte/aurora-root";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "aurora-root",
    title: "AuroraRoot",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/aurora-root/AuroraRoot.svelte",
    importFrom: "@aurora/svelte/aurora-root",
    importName: "AuroraRoot",
    line: { en: "The app's root: the context and the page's attributes", de: "Die Wurzel der App: der Kontext und die Attribute der Seite" },
    keywords: ["root", "provider", "context", "locale", "density", "mode", "wurzel"],
    controls: {
      density: { type: "select", options: ["compact", "comfortable", "touch", "kiosk"], default: "comfortable" },
    },
    playground,
    tile: tile,
    code: (a) => `<AuroraRoot density="${a["density"] ?? "comfortable"}">…</AuroraRoot>`,
    demos: [],
    matrix: { prop: "density", rows: ["compact", "comfortable", "touch", "kiosk"], states: ["rest"], cell },
    rules: [],
    a11y: { role: "none (sets lang and dir)", focus: { en: "Not interactive.", de: "Nicht interaktiv." } },
  };
</script>

{#snippet playground(a: Args)}<AuroraRoot density={String(a.density ?? "comfortable") as "compact"}><span class="text-body text-ink-700">Inhalt</span></AuroraRoot>{/snippet}
{#snippet tile()}<AuroraRoot><span class="text-body text-ink-700">Inhalt</span></AuroraRoot>{/snippet}
{#snippet cell(v: string)}<AuroraRoot density={v as "compact"}><span class="text-body text-ink-700">{v}</span></AuroraRoot>{/snippet}
