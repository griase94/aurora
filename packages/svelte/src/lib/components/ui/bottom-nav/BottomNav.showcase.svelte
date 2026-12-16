<script module lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import { BottomNav } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
  import { FIELD_NAV, fieldUrl } from "../../../../../../../apps/docs/src/lib/kit/fixtures/field-service-nav";

  const BOTTOM = ["dashboard", "jobs", "schedule"];

  export const entry: ShowcaseEntry = {
    id: "bottom-nav",
    title: "BottomNav",
    group: "frames",
    // A bar is a row: a wide cell keeps the frames group free of holes beside the tall shells.
    tileShape: "wide",
    source: "packages/svelte/src/lib/components/ui/bottom-nav/BottomNav.svelte",
    importFrom: "@aurora/svelte/bottom-nav",
    importName: "BottomNav",
    line: { en: "A phone's tab bar: three to five equal cells, a centre action, More for the rest" },
    keywords: ["navigation", "tab bar", "bottom bar", "phone", "nav", "more"],
    controls: {
      action: { type: "boolean", default: true },
      page: { type: "select", options: ["/", "/jobs/open", "/invoices", "/reports"], default: "/jobs/open" },
    },
    playground,
    tile,
    codeScript: (a) =>
      `import type { NavItem } from "@aurora/svelte/nav";\n${a["action"] === false ? "" : `import { Button } from "@aurora/svelte/button";\nimport Plus from "@lucide/svelte/icons/plus";\n`}\nconst items: NavItem[] = [\n  { id: "dashboard", label: "Dashboard", href: "/" },\n  { id: "jobs", label: "Jobs", href: "/jobs" },\n  { id: "schedule", label: "Schedule", href: "/schedule" },\n  { id: "invoices", label: "Invoices", href: "/invoices" },\n];`,
    code: (a) =>
      a["action"] === false
        ? `<BottomNav {items} bottomItems={["dashboard", "jobs", "schedule", "invoices"]} />`
        : `<BottomNav {items} bottomItems={["dashboard", "jobs", "schedule"]}>\n  {#snippet action()}<Button size="icon" aria-label="New job"><Plus /></Button>{/snippet}\n</BottomNav>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Four destinations and More: every cell is wide enough for its label." },
        badWhy: { en: "Two cells and an action: a bar this short reads as a toolbar, not navigation." },
      },
    ],
    a11y: {
      role: "navigation: a row of links; More is a button with aria-haspopup=dialog and aria-expanded",
      focus: { en: "Tab moves through the cells in order, the centre action in the middle." },
    },
  };
</script>

{#snippet newJob()}<Button size="icon" variant="ghost" aria-label="New job"><Plus /></Button>{/snippet}

{#snippet playground(a: Args)}
  <div class="w-[390px] max-w-full overflow-hidden {CARD_SURFACE}">
    <div class="h-24"></div>
    <BottomNav items={FIELD_NAV} bottomItems={BOTTOM} url={fieldUrl(String(a.page ?? "/jobs/open"))} action={a.action === false ? undefined : newJob} />
  </div>
{/snippet}
{#snippet tile()}
  <!-- Room above the bar for the raised action; never wider than the cell, so a 320 px wall does not scale it down. -->
  <div class="w-72 max-w-full overflow-hidden {CARD_SURFACE}">
    <div class="h-8"></div>
    <BottomNav items={FIELD_NAV} bottomItems={BOTTOM} url={fieldUrl("/jobs/open")} action={newJob} />
  </div>
{/snippet}
{#snippet ruleDo()}<div class="w-72"><BottomNav aria-label="Main (do)" items={FIELD_NAV} bottomItems={["dashboard", "jobs", "schedule", "invoices"]} url={fieldUrl("/")} /></div>{/snippet}
{#snippet ruleDont()}<div class="w-72"><BottomNav aria-label="Main (don't)" items={FIELD_NAV.slice(0, 2)} bottomItems={["dashboard", "jobs"]} url={fieldUrl("/")} action={newJob} /></div>{/snippet}
