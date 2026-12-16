<script lang="ts">
  import { AppShell } from "@aurora/svelte/app-shell";
  import { Button } from "@aurora/svelte/button";
  import type { NavItem } from "@aurora/svelte/nav";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import BriefcaseBusiness from "@lucide/svelte/icons/briefcase-business";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import Receipt from "@lucide/svelte/icons/receipt";
  import Settings from "@lucide/svelte/icons/settings";
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";

  const items: NavItem[] = [
    { id: "dashboard", label: "Dashboard", href: "/", match: "exact", icon: LayoutDashboard },
    { id: "jobs", label: "Jobs", href: "/jobs", icon: BriefcaseBusiness },
    { id: "schedule", label: "Schedule", href: "/schedule", icon: CalendarDays },
    { id: "invoices", label: "Invoices", href: "/invoices", icon: Receipt, badge: 3, badgeTone: "critical", badgeLabel: "3 overdue" },
    { id: "settings", label: "Settings", href: "/settings", icon: Settings, placement: "footer" },
  ];
  let navOpen = $state(false);
  let collapsed = $state(false);
</script>

<!-- Below 40rem the bottom bar with "New" in the centre; More opens the drawer. 40rem: the rail. 75rem: the sidebar. -->
<AppShell {items} bottomItems={["dashboard", "jobs", "schedule"]} bind:navOpen bind:sidebarCollapsed={collapsed}>
  {#snippet action()}
    <Button size="icon" aria-label="New job"><Plus /></Button>
  {/snippet}
  {#snippet command({ iconOnly })}
    <Button size={iconOnly ? "icon" : "md"} variant="ghost" aria-label="Search"><Search /></Button>
  {/snippet}
  {#snippet navFoot({ layout })}
    <Button variant="ghost" size={layout === "rail" ? "icon" : "md"} aria-label="Preferences"><Settings /></Button>
  {/snippet}
  <h1>Dashboard</h1>
</AppShell>
