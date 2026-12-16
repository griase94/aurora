<script module lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import { AppShell } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
  import { FIELD_NAV, fieldUrl } from "../../../../../../../apps/docs/src/lib/kit/fixtures/field-service-nav";

  const BOTTOM = ["dashboard", "jobs", "schedule"];

  export const entry: ShowcaseEntry = {
    id: "app-shell",
    title: "AppShell",
    group: "frames",
    // A phone frame is a column: a 1×1 cell scaled its text under the wall's floor.
    tileShape: "tall",
    source: "packages/svelte/src/lib/components/ui/app-shell/AppShell.svelte",
    importFrom: "@aurora/svelte/app-shell",
    importName: "AppShell",
    line: { en: "The app frame: a top bar that stays, a navigation that follows the frame's width" },
    keywords: ["shell", "layout", "frame", "sidebar", "rail", "drawer", "bottom bar", "navigation"],
    controls: {
      width: { type: "select", options: ["390", "900", "1280"], default: "390" },
      navigation: { type: "select", options: ["auto", "sidebar", "drawer", "top"], default: "auto" },
    },
    playground,
    tile,
    codeScript: () =>
      `import type { Snippet } from "svelte";\nimport type { NavItem } from "@aurora/svelte/nav";\nimport { Button } from "@aurora/svelte/button";\nimport Plus from "@lucide/svelte/icons/plus";\n\nlet { children }: { children: Snippet } = $props();\n\nconst items: NavItem[] = [\n  { id: "dashboard", label: "Dashboard", href: "/" },\n  { id: "jobs", label: "Jobs", href: "/jobs" },\n  { id: "schedule", label: "Schedule", href: "/schedule" },\n  { id: "invoices", label: "Invoices", href: "/invoices" },\n];`,
    code: (a) =>
      `<AppShell {items} bottomItems={["dashboard", "jobs", "schedule"]}${a["navigation"] && a["navigation"] !== "auto" ? ` navigation="${a["navigation"]}"` : ""}>\n  {#snippet action()}<Button size="icon" aria-label="New job"><Plus /></Button>{/snippet}\n  {@render children()}\n</AppShell>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One shell around the app: the navigation changes its form with the width, the page stays the page." },
        badWhy: { en: "A hand-built frame per width: two navigation trees to keep in step, and no published insets." },
      },
    ],
    a11y: {
      role: "header, nav and main landmarks; the open drawer is a modal dialog",
      focus: { en: "The skip link comes first; the open drawer traps Tab and Escape returns focus to the button that opened it." },
    },
  };
</script>

{#snippet newJob()}<Button size="icon" aria-label="New job"><Plus /></Button>{/snippet}
{#snippet page()}<div class="p-4 text-sm text-(--au-ink-2)">Open jobs</div>{/snippet}

{#snippet frame(width: number, navigation: string, label: string)}
  <div class="h-80 max-w-full overflow-auto {CARD_SURFACE}" style="inline-size: {width}px; transform: translateZ(0)" aria-label={label} role="region">
    <AppShell items={FIELD_NAV} bottomItems={BOTTOM} url={fieldUrl("/jobs/open")} navigation={navigation as never} action={newJob} children={page} />
  </div>
{/snippet}

{#snippet playground(a: Args)}
  {@render frame(Number(a.width ?? 390), String(a.navigation ?? "auto"), "AppShell preview")}
{/snippet}
{#snippet tile()}
  {@render frame(288, "auto", "AppShell tile")}
{/snippet}
{#snippet ruleDo()}{@render frame(288, "auto", "AppShell (do)")}{/snippet}
{#snippet ruleDont()}<div class="h-40 w-72 rounded-xl bg-(--au-surface-sunken) p-3 text-sm text-(--au-ink-3)">Separate phone and desktop frames</div>{/snippet}
