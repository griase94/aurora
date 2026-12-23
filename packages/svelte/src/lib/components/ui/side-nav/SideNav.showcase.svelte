<script module lang="ts">
  import { SideNav } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { FIELD_NAV, FIELD_NAV_SECTIONS, fieldUrl } from "./demo-field-service-nav.js";

  export const entry: ShowcaseEntry = {
    id: "side-nav",
    title: "SideNav",
    group: "frames",
    // A sidebar is a column: a 1×1 cell scaled its links under the wall's text floor.
    tileShape: "tall",
    source: "packages/svelte/src/lib/components/ui/side-nav/SideNav.svelte",
    parts: ["rail-tips"],
    importFrom: "@aurora/svelte/side-nav",
    importName: "SideNav",
    line: { en: "An app's main navigation: links, groups and sections, one current page" },
    keywords: ["navigation", "sidebar", "rail", "menu", "drawer", "nav"],
    controls: {
      layout: { type: "select", options: ["expanded", "rail", "drawer"], default: "expanded" },
      railLabels: { type: "select", options: ["always", "never"], default: "always" },
      navMark: { type: "select", options: ["tint", "ink", "bar"], default: "tint" },
      subitemHeight: { type: "select", options: ["compact", "regular", "row", "1.75rem"], default: "compact" },
      page: { type: "select", options: ["/", "/jobs/open", "/invoices", "/reports/month"], default: "/jobs/open" },
    },
    playground,
    tile,
    codeScript: () =>
      `import type { NavItem } from "@aurora/svelte/nav";\n\nconst items: NavItem[] = [\n  { id: "today", label: "Today", href: "/" },\n  { id: "jobs", label: "Jobs", href: "/jobs" },\n  { id: "invoices", label: "Invoices", href: "/invoices" },\n];`,
    code: (a) =>
      `<SideNav {items}${a["layout"] && a["layout"] !== "expanded" ? ` layout="${a["layout"]}"` : ""}${a["layout"] === "rail" && a["railLabels"] === "never" ? ` railLabels="never"` : ""}${a["navMark"] && a["navMark"] !== "tint" ? ` navMark="${a["navMark"]}"` : ""}${a["subitemHeight"] && a["subitemHeight"] !== "compact" ? ` subitemHeight="${a["subitemHeight"]}"` : ""} />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A short top level with a group: the current page is found at a glance." },
        badWhy: { en: "Every page at the top level: nothing reads as a group." },
      },
    ],
    a11y: {
      role: "navigation: a list of links; groups are disclosure buttons with aria-expanded",
      focus: { en: "Tab moves through links and toggles; a rail item opens its flyout with Arrow right." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="flex h-[30rem] max-w-full {CARD_SURFACE} {a.layout === 'rail' ? '' : 'w-64 p-3'}">
    <SideNav items={FIELD_NAV_SECTIONS} layout={a.layout as never} railLabels={a.railLabels as never} navMark={a.navMark as never} subitemHeight={a.subitemHeight as string} url={fieldUrl(String(a.page ?? "/jobs/open"))} />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-56 {CARD_SURFACE} p-2">
    <SideNav items={FIELD_NAV.slice(0, 5)} url={fieldUrl("/jobs/open")} />
  </div>
{/snippet}
{#snippet ruleDo()}<div class="w-56"><SideNav items={FIELD_NAV.slice(0, 3)} url={fieldUrl("/jobs/open")} /></div>{/snippet}
{#snippet ruleDont()}<div class="w-56"><SideNav items={[FIELD_NAV[0], ...(FIELD_NAV[1].children ?? []), FIELD_NAV[2]]} url={fieldUrl("/jobs/open")} /></div>{/snippet}
