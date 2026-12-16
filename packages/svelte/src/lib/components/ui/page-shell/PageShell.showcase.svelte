<script module lang="ts">
  import { PageShell } from "./index.js";
  import { PageHeader } from "../page-header/index.js";
  import { SideNav } from "../side-nav/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
  import { fieldUrl } from "../../../../../../../apps/docs/src/lib/kit/fixtures/field-service-nav";

  const SETTINGS = [
    { id: "profile", label: "Profile", href: "/settings/profile" },
    { id: "team", label: "Team", href: "/settings/team" },
    { id: "billing", label: "Billing", href: "/settings/billing" },
  ];

  export const entry: ShowcaseEntry = {
    id: "page-shell",
    title: "PageShell",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/page-shell/PageShell.svelte",
    importFrom: "@aurora/svelte/page-shell",
    importName: "PageShell",
    line: { en: "A page's column: four widths, the content gutter, a local nav and a side pane" },
    keywords: ["page", "layout", "column", "gutter", "container", "width", "settings"],
    controls: {
      width: { type: "select", options: ["form", "list", "wide", "full"], default: "list" },
      nav: { type: "boolean", default: false },
    },
    playground,
    tile,
    codeScript: () => `import { PageHeader } from "@aurora/svelte/page-header";`,
    code: (a) =>
      `<PageShell${a["width"] && a["width"] !== "list" ? ` width="${a["width"]}"` : ""}>\n  <PageHeader title="Open jobs" />\n</PageShell>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One PageShell: the gutter comes from one place." },
        badWhy: { en: "Extra padding around it doubles the gutter." },
      },
    ],
    a11y: {
      role: "none of its own; the local nav is a disclosure button with aria-expanded below 56rem",
      focus: { en: "Tab reaches the disclosure, then the open navigation, then the content." },
    },
  };
</script>

{#snippet settingsNav()}
  <SideNav items={SETTINGS} aria-label="Settings" url={fieldUrl("/settings/billing")} />
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE}">
    <PageShell width={a.width as never} nav={a.nav ? settingsNav : undefined} navLabel="Settings: Billing">
      <PageHeader title="Billing" headingLevel={2} titleHandoff={false} />
      <p class="text-sm text-(--au-ink-2)">Payment method, invoices and the billing address.</p>
    </PageShell>
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-72 {CARD_SURFACE}">
    <PageShell width="form"><PageHeader title="New job" headingLevel={3} titleHandoff={false} /></PageShell>
  </div>
{/snippet}
{#snippet ruleDo()}<div class="w-56"><PageShell width="form"><p class="text-sm">Content</p></PageShell></div>{/snippet}
{#snippet ruleDont()}<div class="w-56 p-6"><PageShell width="form"><p class="text-sm">Content</p></PageShell></div>{/snippet}
