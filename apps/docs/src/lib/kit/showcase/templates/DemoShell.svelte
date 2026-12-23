<!-- The made-up app around a template that sits inside an app shell: the
     navigation an expense app could have, with the claims as the current page
     unless the screen stands elsewhere, and in the top bar the person who is
     signed in. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { AppShell, type AppShellSlotState } from "../../../../../../../packages/svelte/src/lib/components/ui/app-shell/index.js";
  import { BrandMark } from "../../../../../../../packages/svelte/src/lib/components/ui/brand-mark/index.js";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import type { NavItem } from "../../../../../../../packages/svelte/src/lib/nav/index.js";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import Receipt from "@lucide/svelte/icons/receipt";
  import Settings from "@lucide/svelte/icons/settings";
  import Users from "@lucide/svelte/icons/users";

  let {
    at = "/claims",
    page = false,
    scroll = "document",
    children,
  }: {
    /** The sample app's address the screen stands at: it picks the current page in the navigation. */
    at?: string;
    /** The screen brings its own page frame (`PageShell`), with gutter and width: nothing goes around it. */
    page?: boolean;
    /** What scrolls in the sample app: the document, or main with the bottom bar in the flow under it, which a pinned form footer needs to rest on that bar. */
    scroll?: "document" | "main";
    children: Snippet;
  } = $props();

  const items: NavItem[] = [
    { id: "overview", label: "Overview", href: "/", match: "exact", icon: LayoutDashboard },
    { id: "claims", label: "Claims", href: "/claims", icon: Receipt },
    { id: "ledger", label: "Ledger", href: "/ledger", icon: BookOpen },
    { id: "people", label: "People", href: "/people", icon: Users },
    { id: "settings", label: "Settings", href: "/settings", icon: Settings, placement: "footer" },
  ];
  const url = $derived(new URL(at, "https://app.example"));
  // The sample app's own words, like the navigation's: not the Atlas's chrome.
  const me = { label: "Account: Imani Rookwood", initials: "IR" };

  // What an app writes once in its root stylesheet: a toast stands above a docked selection bar,
  // which the toast region does not do by itself. The dock's height already holds the tab bar it
  // stands on, so the larger of the two insets is the one. The frame's toast region is outside
  // this shell, so the property goes on the document.
  $effect(() => {
    const root = document.documentElement;
    root.style.setProperty("--au-toast-inset", "max(var(--au-app-shell-inset-bottom, 0px), var(--au-selection-bar-dock-h, 0px))");
    return () => root.style.removeProperty("--au-toast-inset");
  });
</script>

<!-- The made-up organisation has no logo, so its mark is a monogram with the name beside it.
     A rail has room for the monogram alone. -->
{#snippet brand(shell: AppShellSlotState)}
  <BrandMark variant={shell.layout === "rail" ? "mark" : "auto"} />
{/snippet}

{#snippet account()}
  <Button size="icon" variant="ghost" aria-label={me.label}>
    <span class="grid size-8 place-items-center rounded-full bg-(--au-primary-tint) text-xs font-semibold text-(--au-primary-on-tint)">{me.initials}</span>
  </Button>
{/snippet}

<!-- The page inside the shell is the app's: its gutter and its width. The two custom properties
     hand the selection dock the shell's tab bar and sidebar, which the shell does not do yet. -->
<AppShell
  {items}
  bottomItems={["overview", "claims", "ledger"]}
  {url}
  {scroll}
  {brand}
  {account}
  class="[--au-app-shell-brand-width:11rem] [--au-selection-bar-dock-inset-start:var(--au-app-shell-inset-start,0px)] [--selection-dock-bottom:var(--tabbar-h,0px)]"
>
  {#if page}
    {@render children()}
  {:else}
    <div class="mx-auto w-full max-w-6xl px-gutter pt-stack-loose pb-section">{@render children()}</div>
  {/if}
</AppShell>
