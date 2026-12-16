<script module lang="ts">
  import { Breadcrumbs } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const TRAIL = [
    { label: "Home", href: "/" },
    { label: "Customers", href: "/customers" },
    { label: "North depot", href: "/customers/north" },
    { label: "Sites", href: "/customers/north/sites" },
    { label: "Boiler room", href: "/customers/north/sites/7" },
    { label: "Service history" },
  ];

  export const entry: ShowcaseEntry = {
    id: "breadcrumbs",
    title: "Breadcrumbs",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/breadcrumbs/Breadcrumbs.svelte",
    importFrom: "@aurora/svelte/breadcrumbs",
    importName: "Breadcrumbs",
    line: { en: "The trail to the current page; a long middle folds into a menu" },
    keywords: ["breadcrumbs", "trail", "path", "navigation", "hierarchy", "back"],
    controls: {
      maxVisible: { type: "select", options: ["3", "4", "6"], default: "4" },
    },
    playground,
    tile,
    codeScript: () =>
      `import type { BreadcrumbItem } from "@aurora/svelte/breadcrumbs";\n\nconst items: BreadcrumbItem[] = [\n  { label: "Jobs", href: "/jobs" },\n  { label: "Open", href: "/jobs/open" },\n  { label: "Job 1042" },\n];`,
    code: (a) => `<Breadcrumbs {items}${a["maxVisible"] && a["maxVisible"] !== "4" ? ` maxVisible={${a["maxVisible"]}}` : ""} />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The trail ends at the current page, not linked." },
        badWhy: { en: "One level says nothing a back link would not." },
      },
    ],
    a11y: {
      role: "navigation named Breadcrumb: an ordered list, the current page with aria-current",
      focus: { en: "Tab moves through the links; the collapsed levels open as a menu." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Breadcrumbs items={TRAIL} maxVisible={Number(a.maxVisible ?? 4)} />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-80 {CARD_SURFACE} p-3"><Breadcrumbs items={TRAIL.slice(0, 3).concat({ label: "Sites" })} /></div>
{/snippet}
{#snippet ruleDo()}<div class="w-64"><Breadcrumbs aria-label="Good trail" items={[{ label: "Home", href: "/" }, { label: "Customers", href: "/customers" }, { label: "North depot" }]} /></div>{/snippet}
{#snippet ruleDont()}<div class="w-64"><Breadcrumbs aria-label="Poor trail" items={[{ label: "North depot" }]} /></div>{/snippet}
