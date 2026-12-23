<!-- The made-up app around a template that sits inside an app shell: the
     navigation an expense app could have, with the claims as the current page. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { AppShell } from "../../../../../../../packages/svelte/src/lib/components/ui/app-shell/index.js";
  import type { NavItem } from "../../../../../../../packages/svelte/src/lib/nav/index.js";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import Receipt from "@lucide/svelte/icons/receipt";
  import Settings from "@lucide/svelte/icons/settings";
  import Users from "@lucide/svelte/icons/users";

  let { children }: { children: Snippet } = $props();

  const items: NavItem[] = [
    { id: "overview", label: "Overview", href: "/", match: "exact", icon: LayoutDashboard },
    { id: "claims", label: "Claims", href: "/claims", icon: Receipt },
    { id: "ledger", label: "Ledger", href: "/ledger", icon: BookOpen },
    { id: "people", label: "People", href: "/people", icon: Users },
    { id: "settings", label: "Settings", href: "/settings", icon: Settings, placement: "footer" },
  ];
  const url = new URL("https://app.example/claims");
</script>

<!-- The page inside the shell is the app's: its gutter and its width. The two custom properties
     hand the selection dock the shell's tab bar and sidebar, which the shell does not do yet. -->
<AppShell
  {items}
  bottomItems={["overview", "claims", "ledger"]}
  {url}
  class="[--au-selection-bar-dock-inset-start:var(--au-app-shell-inset-start,0px)] [--selection-dock-bottom:var(--tabbar-h,0px)]"
>
  <div class="mx-auto w-full max-w-6xl px-gutter pt-stack-loose pb-section">{@render children()}</div>
</AppShell>
